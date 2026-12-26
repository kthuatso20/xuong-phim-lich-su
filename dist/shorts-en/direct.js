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
async function optionalDir(dir, name) {
  try {
    return await dir.getDirectoryHandle(name);
  } catch (e) {
    if (e.name === "NotFoundError") return null;
    throw e;
  }
}
async function platformDir(dir, p) {
  if (dir.name.toLowerCase() === p && (await optionalDir(dir, "pending")))
    return dir;
  return optionalDir(dir, p);
}
export async function validate(dir, required = []) {
  const found = [];
  for (const p of required.length ? new Set(required) : platforms) {
    const sub = await platformDir(dir, p);
    if (sub && (await optionalDir(sub, "pending"))) found.push(p);
    else if (required.length)
      throw Error(
        "Không thấy " +
          p +
          "\\pending trong " +
          dir.name +
          ". Chọn đúng thư mục hồ sơ AutoSocial.",
      );
  }
  if (!found.length)
    throw Error(
      "Đã chọn “" +
        dir.name +
        "”. Hãy chọn AutoSocial\\queue\\default hoặc thư mục tiktok chứa pending. Không chọn chính pending hay thư mục video.",
    );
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
  const platform = await platformDir(account, p);
  const dir = await platform.getDirectoryHandle("pending");
  const stem =
    video.when.replace(/[-:]/g, "") + "-" + video.mode + "-" + video.id;
  const file = stem + ".mp4",
    desc = stem + ".description";
  for (const slot of ["posted", "failed"]) {
    const archive = await optionalDir(platform, slot);
    if (archive && (await read(archive, file)))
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
export async function authorize(dir, required) {
  if ((await dir.requestPermission(rw)) !== "granted")
    throw Error("Cần quyền ghi thư mục để chuyển video.");
  await validate(dir, required);
}

// Never put native scheduling requests into the immediate posting queue.
export async function stage(account,v,caption,when) {
  const platform = await platformDir(account,"tiktok");
  const dir = await platform.getDirectoryHandle("studio",{create:true});
  const active = await read(dir,"active.txt");
  if(!active || Math.abs(Date.now()-active.lastModified)>30000) throw Error("Mở Xưởng phim bằng ứng dụng kết nối AutoSocial và chọn đúng hồ sơ đang chạy.");
  const ticket = v.id+".json";
  if ((await read(dir,ticket))?.size) throw Error("Yêu cầu đã tồn tại. Kiểm tra TikTok Studio.");
  await write(dir,v.id+".mp4",v.blob);
  await write(dir,ticket,new Blob([JSON.stringify({
    caption,at:new Date(when).toISOString(),size:v.blob.size,ai:true
  })]));
}
