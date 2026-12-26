import { suggest } from "./captions.js";
import { run } from "./store.js";
import { zipSync, strToU8 } from "../vendor/fflate.mjs";
const $ = (id) => document.getElementById(id);
const names = {
  all: "Tất cả",
  review: "Chờ duyệt",
  ready: "Đã xếp lịch",
  direct: "Đã chuyển",
  sent: "Đã xuất gói",
};
const channels = {
  youtube: "YouTube",
  tiktok: "TikTok",
  instagram: "Instagram",
};
const format = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
const msg = (s) => ($("msg").textContent = s);
let videos = [],
  filter = "all",
  urls = [];
const subset = () =>
  videos.filter((v) => !$("brand").value || v.brand === $("brand").value);
function checks(parent, selected) {
  for (const [id, name] of Object.entries(channels)) {
    const label = document.createElement("label"),
      input = document.createElement("input");
    input.type = "checkbox";
    input.value = id;
    input.checked = selected.includes(id);
    label.append(input, " " + name);
    parent.append(label);
  }
}
$("start").value = format(new Date(Date.now() + 3600000));
checks($("channels"), ["youtube", "tiktok"]);
const selected = (parent) =>
  Array.from(parent.querySelectorAll("input:checked"), (el) => el.value);
function slot(v) {
  const start = new Date($("start").value);
  if (!Number.isFinite(+start) || start < Date.now())
    throw Error("Chọn thời điểm bắt đầu trong tương lai.");
  const gap = Number($("gap").value) * 3600000;
  let t = +start;
  const occupied = videos.filter(
    (x) =>
      x.id !== v.id &&
      x.brand === v.brand &&
      x.when &&
      x.platforms.some((p) => v.platforms.includes(p)),
  );
  while (occupied.some((x) => Math.abs(+new Date(x.when) - t) < gap)) t += gap;
  return format(new Date(t));
}
function totals() {
  const data = subset().flatMap((v) =>
    v.platforms.map((p) => v.stats[p] || {}),
  );
  const sum = (k) => data.reduce((s, r) => s + Number(r[k] || 0), 0);
  $("money").textContent =
    "Số liệu nhập tay · " +
    sum("views").toLocaleString("vi-VN") +
    " lượt xem · Thu trừ chi " +
    (sum("income") - sum("cost")).toLocaleString("vi-VN") +
    " đ";
}
function render() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  const all = subset(),
    rows = all.filter((v) => filter === "all" || v.state === filter);
  $("summary").replaceChildren();
  for (const [k, title] of Object.entries(names)) {
    const b = document.createElement("button");
    b.textContent = title;
    const n = document.createElement("b");
    n.textContent =
      k === "all" ? all.length : all.filter((x) => x.state === k).length;
    b.append(n);
    b.className = filter === k ? "active" : "";
    b.onclick = () => {
      filter = k;
      render();
    };
    $("summary").append(b);
  }
  updateDirect();
  $("zip").textContent =
    filter === "sent" ? "Tải lại ZIP đã xuất" : "Xuất ZIP đã duyệt";
  $("zip").disabled = !all.some(
    (x) =>
      !x.delivered?.length &&
      x.state === (filter === "sent" ? "sent" : "ready"),
  );
  $("list").replaceChildren();
  if (!rows.length)
    $("list").textContent =
      "Chưa có video trong mục này. Chọn Nhập MP4 từ máy hoặc Tạo Shorts để bắt đầu.";
  for (const v of rows.sort(
    (a, b) => a.when.localeCompare(b.when) || b.created - a.created,
  )) {
    const el = document
      .querySelector("template")
      .content.firstElementChild.cloneNode(true);
    const find = (s) => el.querySelector(s);
    const u = URL.createObjectURL(v.blob);
    urls.push(u);
    find("video").src = u;
    find("a").href = u;
    find("a").download = v.id + ".mp4";
    find("strong").textContent =
      v.brand +
      " · " +
      names[v.state] +
      (v.mode === "import" ? " · " + v.title : "");
    find("small").textContent =
      v.seconds.toFixed(1) +
      " giây · " +
      new Date(v.created).toLocaleString("vi-VN");
    const caption = find("textarea");
    caption.value = v.caption;
    const native = find(".native"), time = native.querySelector("input"),
      send = native.querySelector("button"), note = native.querySelector("output");
    native.hidden = !["ready","review"].includes(v.state) || !!v.delivered?.length;
    if(v.native) find("small").append(" · Đã gửi bản hẹn, kiểm tra TikTok Studio");
    const min = Math.ceil((Date.now()+1200000)/300000)*300000;
    let at = Math.ceil((Date.parse(v.when)||min)/300000)*300000;
    while(videos.some(x=>x.native && Date.parse(x.when)===at)) at+=21600000;
    time.value = format(new Date(at));
    send.onclick = async () => {
      send.disabled = true;
      try {
        if(!account) await $("connect").onclick();
        if(!account) throw Error("Chọn thư mục hồ sơ AutoSocial phía trên trước.");
        const when = time.value, text = caption.value.trim(), dest = account;
        if(!text || text.length>1500) throw Error("Kiểm tra mô tả.");
        if(!time.validity.valid || !(Date.parse(when)>Date.now()+600000))
          throw Error("Chọn giờ cách hiện tại trên 10 phút, phút chia hết cho 5.");
        if(v.state==="ready" && v.platforms.some(p=>p!=="tiktok"))
          throw Error("Đưa về chờ duyệt trước khi chuyển riêng TikTok.");
        await authorize(dest,["tiktok"]);
        note.textContent="Đang chuyển…";
        await navigator.locks.request("shorts-transfer", async()=>{
          const all=await run("getAll");
          const current=all.find(x=>x.id===v.id);
          if(!current || current.state!==v.state || current.delivered?.length ||
            all.some(x=>x.native && x.when===when)) throw Error("Đã gửi hoặc trùng giờ. Làm mới và kiểm tra.");
          await stage(dest,v,text,when);
          Object.assign(v,{native:true,when,caption:text,platforms:["tiktok"],delivered:["tiktok"],destination:dest.name,state:"direct"});
          await run("put",v);
        });
        render();
        receipt("Đã chuyển yêu cầu. Xác nhận lịch trong TikTok Studio trước khi tắt máy.");
      } catch(e) { note.textContent=e.message; } finally { send.disabled=false; }
    };
    caption.disabled =
      ["sent", "direct"].includes(v.state) || !!v.delivered?.length;
    const persist = () =>
      run("put", v).catch(() =>
        msg("Không lưu được thay đổi. Kiểm tra dung lượng trình duyệt."),
      );
    caption.onchange = () => {
      v.caption = caption.value;
      persist();
    };
    const slots = find(".slots");
    if (v.when) {
      slots.textContent =
        new Date(v.when).toLocaleString("vi-VN") +
        " · " +
        v.platforms.map((p) => channels[p]).join(" + ");
    }
    find(".approve").hidden = v.state !== "review";
    if (v.destination)
      find(".slots").append(
        " · AutoSocial / " + v.destination + " · " + v.delivered.join(", "),
      );
    find(".undo").hidden = v.state === "review" || !!v.delivered?.length;
    find(".approve").onclick = async () => {
      try {
        const platforms = selected($("channels"));
        if (!platforms.length) throw Error("Chọn ít nhất một nền tảng.");
        const when = slot({ ...v, platforms });
        Object.assign(v, {
          platforms,
          when,
          state: "ready",
          caption: caption.value,
        });
        await run("put", v);
        msg("Đã xếp lịch " + when.replace("T", " "));
        render();
      } catch (e) {
        msg(e.message);
      }
    };
    find(".undo").onclick = async () => {
      if (
        v.state === "sent" &&
        !confirm("Video đã xuất. Xếp lại có thể tạo bản trùng. Tiếp tục?")
      )
        return;
      v.state = "review";
      v.when = "";
      await persist();
      render();
    };
    find(".remove").onclick = async () => {
      if (!confirm("Xoá video và số liệu khỏi trình duyệt?")) return;
      await run("delete", v.id);
      videos = videos.filter((x) => x !== v);
      render();
    };
    const metrics = find(".metrics");
    metrics.hidden = !v.platforms.length;
    for (const platform of v.platforms) {
      const div = document.createElement("div");
      div.textContent = channels[platform] + " · ";
      const stats = (v.stats[platform] ??= {});
      for (const [k, title] of Object.entries({
        views: "Lượt xem",
        income: "Thu (đ)",
        cost: "Chi phân bổ (đ)",
      })) {
        const l = document.createElement("label"),
          input = document.createElement("input");
        l.textContent = title;
        input.type = "number";
        input.min = 0;
        input.value = stats[k] ?? "";
        input.onchange = () => {
          if (!input.checkValidity()) {
            input.reportValidity();
            return;
          }
          stats[k] = input.value;
          persist();
          totals();
        };
        l.append(input);
        div.append(l);
      }
      metrics.append(div);
    }
    $("list").append(el);
  }
  totals();
}
function slug(s) {
  return (
    s
      .normalize("NFD")
      .toLowerCase()
      .replace(/đ/g, "d")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "studio"
  );
}
function filename(v) {
  return v.when.replace(/[-:]/g, "") + "-" + v.mode + "-" + v.id.slice(0, 10);
}
function csv(rows) {
  const table = [
    [
      "Mã",
      "Kênh",
      "Nền tảng",
      "Lịch giờ máy",
      "Trạng thái",
      "Tên tệp",
      "Mô tả",
      "Lượt xem",
      "Thu VND",
      "Chi VND",
    ],
  ];
  for (const v of rows)
    for (const p of v.platforms.length ? v.platforms : [""]) {
      const s = v.stats[p] || {};
      table.push([
        v.id,
        v.brand,
        p,
        v.when,
        names[v.state],
        filename(v) + ".mp4",
        v.caption,
        s.views,
        s.income,
        s.cost,
      ]);
    }
  return (
    "\ufeff" +
    table
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$("csv").onclick = () =>
  download(new Blob([csv(subset())], { type: "text/csv" }), "bao-cao.csv");
$("zip").onclick = async () => {
  const rows = subset()
    .filter(
      (v) =>
        !v.delivered?.length &&
        v.state === (filter === "sent" ? "sent" : "ready"),
    )
    .sort((a, b) => a.when.localeCompare(b.when));
  if (!rows.length) return;
  $("zip").disabled = true;
  $("list").inert = true;
  try {
    if (rows.reduce((n, x) => n + x.blob.size * x.platforms.length, 0) > 350e6)
      throw Error("Gói trên 350 MB. Hãy lọc theo kênh hoặc chia nhỏ lô.");
    if (
      new Set(rows.map((v) => slug(v.brand))).size !==
      new Set(rows.map((v) => v.brand)).size
    )
      throw Error("Tên thư mục kênh trùng nhau. Hãy lọc theo từng kênh.");
    const files = { "lich.csv": strToU8(csv(rows)) };
    for (const v of rows) {
      const data = new Uint8Array(await v.blob.arrayBuffer());
      const stem = filename(v);
      if (v.subs) files["subtitles/" + stem + ".srt"] = strToU8(v.subs);
      for (const p of v.platforms) {
        const base = "queue/" + slug(v.brand) + "/" + p + "/pending/" + stem;
        files[base + ".mp4"] = data;
        files[base + ".description"] = strToU8(v.caption);
      }
    }
    download(
      new Blob([zipSync(files, { level: 0 })], { type: "application/zip" }),
      "Shorts-" + Date.now() + ".zip",
    );
    for (const v of rows) {
      v.state = "sent";
      await run("put", v);
    }
    msg(
      "Đã tạo ZIP cho " +
        rows.length +
        " video. Chưa đăng bài. Có thể tải lại ở mục Đã xuất gói.",
    );
  } catch (e) {
    msg(e.message);
  } finally {
    $("list").inert = false;
    render();
  }
};
$("brand").onchange = () => {
  filter = "all";
  render();
};
async function load() {
  const old = $("brand").value;
  videos = await run("getAll");
  $("brand").replaceChildren(new Option("Tất cả kênh", ""));
  for (const brand of new Set(videos.map((v) => v.brand)))
    $("brand").add(new Option(brand, brand));
  $("brand").value = old;
  render();
}
load().catch(() =>
  msg("Không mở được kho video. Kiểm tra quyền lưu trữ trình duyệt."),
);
$("refresh").onclick = () => load().catch((e) => msg(e.message));
import { remember, authorize, validate, transfer, stage } from "./direct.js?v=3";
let account = null;
const receipt = (s) => ($("receipt").textContent = s);
const eligible = () => subset().filter((v) => v.state === "ready");
function updateDirect() {
  const rows = eligible();
  $("send").disabled =
    !account || !rows.length || new Set(rows.map((v) => v.brand)).size > 1;
  $("forget").hidden = !account;
  $("connect").disabled = !window.showDirectoryPicker;
  $("connection").textContent = !window.showDirectoryPicker
    ? "Trình duyệt chưa hỗ trợ ghi thư mục. Bạn có thể dùng ZIP."
    : account
      ? "Hồ sơ: " +
        account.name +
        " · " +
        rows.length +
        " video đã duyệt" +
        (new Set(rows.map((v) => v.brand)).size > 1
          ? " · Lọc một kênh bên dưới để chuyển."
          : "")
      : "Chưa chọn hồ sơ";
}
$("connect").onclick = async () => {
  try {
    const dir = await window.showDirectoryPicker({
      mode: "readwrite",
      id: "autosocial-queue",
    });
    await validate(
      dir,
      eligible().flatMap((v) => v.platforms),
    );
    account = dir;
    updateDirect();
    receipt("Đã nhận diện thư mục " + dir.name + ". Chưa chuyển tệp nào.");
    await remember(dir).catch(() =>
      receipt("Đã kết nối cho phiên này. Lần sau cần chọn lại thư mục."),
    );
  } catch (e) {
    if (e.name !== "AbortError") receipt(e.message);
  }
};
$("forget").onclick = async () => {
  account = null;
  updateDirect();
  await remember(null);
  receipt(
    "Đã quên thư mục. Bạn có thể thu hồi quyền tại cài đặt trang của trình duyệt.",
  );
};
$("send").onclick = async () => {
  const dir = account;
  const rows = eligible().sort((a, b) => a.when.localeCompare(b.when));
  if (!dir || !rows.length || new Set(rows.map((v) => v.brand)).size !== 1)
    return;
  const targets = [...new Set(rows.flatMap((v) => v.platforms))].map(
    (p) => channels[p],
  );
  const count = rows.reduce(
    (n, v) => n + v.platforms.length - (v.delivered?.length || 0),
    0,
  );
  document.body.inert = true;
  let done = 0;
  try {
    await authorize(
      dir,
      rows.flatMap((v) => v.platforms),
    );
    if (
      !confirm(
        "Chuyển " +
          rows.length +
          " video của " +
          rows[0].brand +
          " đến hồ sơ " +
          dir.name +
          " (" +
          targets.join(", ") +
          ")?\nHãy chắc chắn bộ hẹn giờ đang Stopped. Lịch dự kiến không được chuyển.",
      )
    )
      return;
    await navigator.locks.request("shorts-transfer", async () => {
      const current = await run("getAll");
      for (const item of rows) {
        const v = current.find((x) => x.id === item.id);
        if (
          !v ||
          v.state !== "ready" ||
          v.when !== item.when ||
          v.platforms.join() !== item.platforms.join() ||
          v.brand !== item.brand
        )
          throw Error("Hàng đợi đã thay đổi. Hãy làm mới.");
        if (v.destination && v.destination !== dir.name)
          throw Error(
            "Chọn lại hồ sơ " + v.destination + " để hoàn tất lô đang chuyển.",
          );
        v.delivered ??= [];
        for (const p of v.platforms) {
          if (v.delivered.includes(p)) continue;
          receipt(
            "Đang chuyển " + (done + 1) + "/" + count + " · " + channels[p],
          );
          await transfer(dir, v, p);
          v.destination = dir.name;
          v.delivered.push(p);
          if (v.delivered.length === v.platforms.length) v.state = "direct";
          await run("put", v);
          done++;
        }
      }
    });
    receipt(
      "Đã chuyển " +
        done +
        " bản MP4 kèm mô tả vào pending. Kiểm tra Pending trong AutoSocial. Chưa xác nhận đăng bài.",
    );
  } catch (e) {
    receipt("Đã chuyển " + done + "/" + count + ". " + e.message);
  } finally {
    document.body.inert = false;
    await load();
  }
};
remember()
  .then((dir) => {
    account = dir || null;
    updateDirect();
  })
  .catch(() => updateDirect());

async function duration(file) {
  if (
    !file.size ||
    !/\.mp4$/i.test(file.name) ||
    (await file.slice(4, 8).text()) !== "ftyp"
  )
    throw Error("Tệp MP4 không hợp lệ");
  const player = document.createElement("video"),
    url = URL.createObjectURL(file);
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(Error("Không đọc được hình hoặc thời lượng"));
      timer = setTimeout(fail, 15000);
      player.onerror = fail;
      player.onloadeddata = () =>
        player.videoWidth &&
        Number.isFinite(player.duration) &&
        player.duration > 0
          ? resolve(player.duration)
          : fail();
      player.muted = true;
      player.preload = "auto";
      player.src = url;
    });
  } finally {
    clearTimeout(timer);
    player.removeAttribute("src");
    player.load();
    URL.revokeObjectURL(url);
  }
}
$("pick").onclick = () => $("files").click();
$("files").onchange = async () => {
  const files = Array.from($("files").files),
    brand = $("importBrand").value.trim() || "Default";
  $("files").value = "";
  if (!files.length) return;
  $("pick").disabled = true;
  const errors = [];
  let added = 0;
  try {
    const seen = new Set(
      videos.filter((v) => v.brand === brand).map((v) => v.fileKey),
    );
    for (const file of files) {
      $("report").textContent = "Đang nhập " + file.name;
      try {
        const fileKey = JSON.stringify([
          file.name,
          file.size,
          file.lastModified,
        ]);
        if (seen.has(fileKey)) throw Error("Đã có trong kênh");
        const seconds = await duration(file);
        await run("add", {
          id: crypto.randomUUID(),
          created: Date.now(),
          brand,
          mode: "import",
          title: file.name,
          caption: suggest(file.name),
          fileKey,
          seconds,
          blob: file.slice(0, file.size, "video/mp4"),
          subs: "",
          state: "review",
          platforms: [],
          when: "",
          stats: {},
        });
        seen.add(fileKey);
        added++;
      } catch (e) {
        errors.push(
          file.name +
            " — " +
            (e.name === "QuotaExceededError"
              ? "Hết dung lượng lưu trữ"
              : e.message),
        );
      }
    }
    if (added) {
      await load();
      $("brand").value = brand;
      filter = "review";
      render();
    }
    $("report").textContent =
      "Đã nhập " +
      added +
      "/" +
      files.length +
      " video. " +
      (added ? "Cuộn xuống để thêm mô tả và duyệt. " : "") +
      errors.join(" · ");
  } catch (e) {
    $("report").textContent = e.message;
  } finally {
    $("pick").disabled = false;
  }
};
