import { run } from "./store.js";
import { zipSync, strToU8 } from "../vendor/fflate.mjs";
const $ = (id) => document.getElementById(id);
const names = {
  all: "Tất cả",
  review: "Chờ duyệt",
  ready: "Đã xếp lịch",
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
  $("zip").textContent =
    filter === "sent" ? "Tải lại ZIP đã xuất" : "Xuất ZIP đã duyệt";
  $("zip").disabled = !all.some(
    (x) => x.state === (filter === "sent" ? "sent" : "ready"),
  );
  $("list").replaceChildren();
  if (!rows.length)
    $("list").textContent =
      "Chưa có video trong mục này. Chọn ＋ Tạo Shorts để bắt đầu.";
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
    find("strong").textContent = v.brand + " · " + names[v.state];
    find("small").textContent =
      v.seconds.toFixed(1) +
      " giây · " +
      new Date(v.created).toLocaleString("vi-VN");
    const caption = find("textarea");
    caption.value = v.caption;
    caption.disabled = v.state === "sent";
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
    find(".undo").hidden = v.state === "review";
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
    .filter((v) => v.state === (filter === "sent" ? "sent" : "ready"))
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
      files["subtitles/" + stem + ".srt"] = strToU8(v.subs);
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
$("refresh").onclick = () => load().catch(e=>msg(e.message));
