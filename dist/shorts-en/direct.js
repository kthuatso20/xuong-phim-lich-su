// Only the selected account's queue folder is needed. No access to browser profiles.
const rw = { mode: "readwrite" };
const platforms = ["tiktok", "youtube", "instagram"];
export function remember(value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("shorts-local-queue", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("handles");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(
        "handles",
        value === undefined ? "readonly" : "readwrite",
      );
      const s = tx.objectStore("handles");
      const r =
        value === undefined
          ? s.get("account")
          : value
            ? s.put(value, "account")
            : s.delete("account");
      tx.oncomplete = () => resolve(r.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
export async function validate(dir) {
  try {
    for (const p of platforms) {
      const sub = await dir.getDirectoryHandle(p);
      for (const slot of ["pending", "posted", "failed"])
        await sub.getDirectoryHandle(slot);
    }
  } catch (e) {
    if (e.name === "NotAllowedError") throw e;
    throw Error(
      "Chọn thư mục hồ sơ chứa tiktok, youtube và instagram, ví dụ AutoSocial\\queue\\default.",
    );
  }
}
async function read(dir, name) {
  try {
    return await (await dir.getFileHandle(name)).getFile();
  } catch (e) {
    if (e.name === "NotFoundError") return null;
    throw e;
  }
}
async function write(dir, name, data) {
  const file = await dir.getFileHandle(name, { create: true });
  const stream = await file.createWritable();
  try {
    await stream.write(data);
    await stream.close();
  } catch (e) {
    await stream.abort().catch(() => {});
    throw e;
  }
  const result = await file.getFile();
  if (result.size !== data.size) throw Error("Ghi chưa đủ dữ liệu: " + name);
}
export async function transfer(account, video, p) {
  if (
    !platforms.includes(p) ||
    video.state !== "ready" ||
    !video.platforms.includes(p)
  )
    throw Error("Video chưa được duyệt cho nền tảng này.");
  const platform = await account.getDirectoryHandle(p);
  const dir = await platform.getDirectoryHandle("pending");
  const stem =
    video.when.replace(/[-:]/g, "") + "-" + video.mode + "-" + video.id;
  const file = stem + ".mp4",
    desc = stem + ".description";
  for (const slot of ["posted", "failed"]) {
    if (await read(await platform.getDirectoryHandle(slot), file))
      throw Error(
        p +
          ": video đã nằm trong " +
          slot +
          ". Kiểm tra AutoSocial trước khi tiếp tục.",
      );
  }
  const existing = await read(dir, file),
    caption = await read(dir, desc);
  if (caption?.size && (await caption.text()) !== video.caption)
    throw Error(p + ": mô tả đã khác, không ghi đè.");
  if (existing?.size) {
    if (
      existing.size !== video.blob.size ||
      !caption ||
      (await caption.text()) !== video.caption
    )
      throw Error(p + ": tệp trùng tên. Kiểm tra thư mục pending.");
    return;
  }
  await write(dir, desc, new Blob([video.caption]));
  await write(dir, file, video.blob);
}
export async function authorize(dir) {
  if ((await dir.requestPermission(rw)) !== "granted")
    throw Error("Cần quyền ghi thư mục để chuyển video.");
  await validate(dir);
}
