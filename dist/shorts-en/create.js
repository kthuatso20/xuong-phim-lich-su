import { saveVideo } from "./store.js";
import { Muxer, ArrayBufferTarget } from "../vendor/mp4-muxer.mjs";
const $ = (id) => document.getElementById(id);
const canvas = $("screen"),
  c = canvas.getContext("2d", { alpha: false });
const rand = (n) => Math.floor(Math.random() * n);
const themes = [
  ["#08152d", "#104c58", "#58f3ca", "#ffbb63"],
  ["#2d1327", "#862e38", "#ffd780", "#ff9481"],
  ["#170d37", "#462685", "#b4fbff", "#ff91da"],
];
const fps = 25;
let reference;
if(location.hash.startsWith("#lab=")){
  try{
    const data=JSON.parse(decodeURIComponent(location.hash.slice(5)));
    if(Array.isArray(data.lines) && data.lines.length>=2 && data.lines.length<=10 &&
       data.lines.every(t=>typeof t==="string" && t.length<=85 && !/[\r\n]/.test(t)) &&
       Array.isArray(data.ratios) && data.ratios.length===data.lines.length &&
       data.ratios.every(n=>Number.isFinite(n)&&n>0) &&
       Math.abs(data.ratios.reduce((a,b)=>a+b)-1)<.0001 && [15,20,30,45].includes(data.seconds)){
      reference=data.ratios;
      document.getElementById("mode").value="story";
      document.getElementById("script").value=data.lines.join("\n");
      document.getElementById("seconds").value=data.seconds;
      history.replaceState(null,"",location.pathname);
    }
  }catch{}
}
let draft,
  anim,
  stop = false,
  worker,
  photos = [],
  loading = false;
const status = (s) => ($("status").textContent = s);
function question() {
  const mode = $("mode").value,
    n = +$("level").value;
  if (mode === "story") {
    const lines = $("script")
      .value.split(/\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (
      lines.length < 2 ||
      lines.length > 10 ||
      lines.some((x) => x.length > 85)
    )
      throw Error("Nhập 2–10 dòng, mỗi dòng tối đa 85 ký tự.");
    return { mode, lines };
  }
  const pos = rand(n * n);
  if (mode === "grid") {
    const pair = ["OQ", "EF", "PB", "NM", "86", "CG", "VW", "35", "PR", "HK"][
      rand(10)
    ];
    return {
      mode,
      n,
      pos,
      pair,
      lines: [
        "Find the odd one out.",
        "One symbol is different.",
        "Can you spot it in time?",
        "Here it is! Row " +
          (1 + Math.floor(pos / n)) +
          ", column " +
          (1 + (pos % n)) +
          ".",
      ],
    };
  }
  if (mode === "memory") {
    const pick = new Set([pos]);
    while (pick.size < n) pick.add(rand(n * n));
    return {
      mode,
      n,
      pick: [...pick],
      lines: [
        "Remember the glowing tiles.",
        "Keep that pattern in mind.",
        "Which tiles were glowing?",
        "Here is the original pattern. Did you get them all?",
      ],
    };
  }
  const a = rand(30) + 5,
    b = rand(5 * n) + 2,
    d = rand(n) + 2;
  const result = n === 4 ? a + b : a + b * d;
  const opts = [result + 1 + rand(6), result - 1 - rand(5)];
  const answer = rand(3);
  opts.splice(answer, 0, result);
  return {
    mode,
    n,
    opts,
    answer,
    eq: a + " + " + b + (n === 4 ? "" : " × " + d),
    lines: [
      "Can you solve this?",
      a + " plus " + b + (n === 4 ? "" : " times " + d) + ".",
      "Pick your answer.",
      (n === 4 ? "Add the numbers." : "Multiply first, then add. ") +
        "The answer is " +
        result +
        ".",
    ],
  };
}
function timing(q, clips) {
  const ratios =
    q.mode === "story"
      ? (reference?.length===q.lines.length ? reference : q.lines.map(() => 1 / q.lines.length))
      : [0.17, 0.21, 0.4, 0.22];
  let fraction = 0,
    previous = 0;
  const frames = ratios.map((r, i) => {
    fraction += r;
    const end = Math.round(fraction * fps * Number($("seconds").value));
    const duration = end - previous;
    previous = end;
    return Math.max(
      Math.max(1,duration),
      clips
        ? Math.ceil((clips[i].samples.length / clips[i].rate + 0.18) * fps)
        : 0,
    );
  });
  const total = frames.reduce((a, b) => a + b);
  if (total > 59 * fps)
    throw Error(
      "Lời đọc vượt 59 giây. Hãy rút ngắn câu hoặc giảm thời lượng chọn.",
    );
  let start = 0;
  q.scenes = frames.map((len) => {
    const scene = { start, len };
    start += len;
    return scene;
  });
  q.total = total;
  return q;
}
function box(x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function text(s, x, y, size, color = "white", width = 585) {
  c.font = "bold " + size + "px Arial";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(s, x, y, width);
}
function wrap(s, size) {
  c.font = "bold " + size + "px Arial";
  const lines = [""];
  for (const word of s.split(/\s+/)) {
    if (c.measureText(lines.at(-1) + " " + word).width > 560 && lines.at(-1))
      lines.push("");
    lines[lines.length - 1] = (lines.at(-1) + " " + word).trim();
  }
  return lines;
}
function draw(q, f) {
  const [bg, mid, accent, gold] = themes[$("theme").selectedIndex];
  const i = q.scenes.findLastIndex((s) => s.start <= f),
    sc = q.scenes[i],
    u = (f - sc.start) / sc.len,
    t = f / fps;
  const story = q.mode === "story",
    reveal = i === 3;
  const g = c.createRadialGradient(
    310 + 80 * Math.sin(t),
    550,
    0,
    355,
    630,
    870,
  );
  g.addColorStop(0, mid);
  g.addColorStop(1, bg);
  c.fillStyle = g;
  c.fillRect(0, 0, 720, 1280);
  for (let k = 0; k < 65; k++)
    box(
      (k * 257 + 20 * Math.sin(k + t)) % 720,
      1280 - ((k * 89 + t * 25) % 1280),
      4,
      4,
      2,
      "#ffffff30",
    );
  if (story) {
    const pic = photos[i];
    if (pic) {
      const scale =
        Math.max(720 / pic.width, 1280 / pic.height) * (1 + 0.09 * u);
      c.drawImage(
        pic,
        (720 - pic.width * scale) / 2,
        (1280 - pic.height * scale) / 2,
        pic.width * scale,
        pic.height * scale,
      );
      c.fillStyle = "#05132266";
      c.fillRect(0, 0, 720, 1280);
    } else {
      const x = 190 + 340 * (i % 2) + 25 * u;
      box(x - 78, 250, 156, 156, 78, gold);
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.moveTo(0, 1280);
        for (let p = 0; p <= 720; p += 2)
          c.lineTo(
            p,
            540 +
              135 * j +
              84 * Math.sin(p / 136 + t * 0.24 + j + i) +
              44 * Math.cos(p / 56 + j),
          );
        c.lineTo(720, 1280);
        c.fillStyle = [mid, bg, mid, bg][j];
        c.fill();
      }
    }
    const rows = wrap(q.lines[i], 45),
      y = 735 + 16 * Math.exp(-8 * u),
      h = rows.length * 57 + 64;
    box(40, y - h / 2, 612, h, 24, "#051326da");
    rows.forEach((line, j) =>
      text(line, 346, y + (j - (rows.length - 1) / 2) * 57, 45),
    );
    text(
      String(i + 1).padStart(2, "0") + "   /   " + q.lines.length,
      346,
      1010,
      26,
      accent,
    );
  } else {
    text(
      { math: "QUICK MATH", grid: "ODD ONE OUT", memory: "MEMORY TEST" }[
        q.mode
      ],
      345,
      226,
      60,
    );
    const n = q.n;
    if (q.mode === "math") {
      text(q.eq + " = ?", 345, 460, 78, gold);
      q.opts.forEach((v, j) => {
        const hit = reveal && j === q.answer;
        box(78 + 181 * j, 585, 166, 150, 24, hit ? accent : "#ffffff22");
        text(String(v), 161 + 181 * j, 660, 51, hit ? bg : "white", 148);
      });
    } else {
      const step = 564 / n;
      for (let k = 0; k < n * n; k++) {
        const x = 63 + (k % n) * step,
          y = 331 + Math.floor(k / n) * step;
        const hit =
          q.mode === "grid"
            ? reveal && k === q.pos
            : i !== 2 && q.pick.includes(k);
        box(x + 4, y + 4, step - 8, step - 8, 16, hit ? accent : "#ffffff19");
        if (q.mode === "grid")
          text(
            q.pair[+(k === q.pos)],
            x + step / 2,
            y + step / 2 + 3,
            step * 0.58,
            hit ? bg : "white",
          );
        else if (hit)
          box(
            x + step * 0.37,
            y + step * 0.37,
            step * 0.26,
            step * 0.26,
            step * 0.13,
            bg,
          );
      }
    }
    if (i === 2) {
      const left = Math.ceil((sc.len - (f - sc.start)) / fps);
      text(String(left), 345, 944, 46 + 6 * Math.sin(t * 6.28), gold);
    }
    const rows = wrap(q.lines[i], 37);
    rows.forEach((s, j) =>
      text(
        s,
        345,
        1024 + (j - (rows.length - 1) / 2) * 44,
        37,
        reveal ? accent : "white",
      ),
    );
  }
  box(110, 93, 470, 56, 28, "#061524bb");
  text($("brand").value, 345, 122, 25, accent, 434);
  box(65, 1120, 560, 10, 5, "#ffffff30");
  box(65, 1120, (560 * (f + 1)) / q.total, 10, 5, accent);
}
function pause() {
  cancelAnimationFrame(anim);
  $("play").textContent = "▶ Xem thử";
  anim = null;
}
function preview() {
  if (draft)
    draw(draft, Math.floor((+$("seek").value / 1000) * (draft.total - 1)));
}
function reset(regen = true) {
  pause();
  const story = $("mode").value === "story";
  $("custom").hidden = !story;
  $("auto").hidden = story;
  $("hint").textContent =
    {
      story: reference ? "Nhịp từ video mẫu. Đổi số dòng sẽ chia đều thời gian." : "",
      grid: "Tạo lưới ký tự, đếm ngược và tô sáng đáp án.",
      math: "Tạo phép tính với ba lựa chọn và tự tính đáp án.",
      memory: "Tạo mẫu ô sáng, che đi rồi hiện lại để đối chiếu.",
    }[$("mode").value] || "";
  $("go").textContent = "Tạo " + (story ? 1 : $("qty").value) + " video MP4";
  try {
    draft = timing(regen || !draft ? question() : draft);
    $("seek").value = 0;
    preview();
    status("Xem thử phần hình. Giọng đọc được tạo khi xuất MP4.");
  } catch (e) {
    draft = null;
    status(e.message);
  }
}
$("form").oninput = (e) => {
  if (e.target.id !== "pics")
    reset(["mode", "level", "script"].includes(e.target.id));
};
$("shuffle").onclick = () => reset();
$("pics").onchange = async () => {
  loading = true;
  $("go").disabled = true;
  $("pics").disabled = true;
  photos.forEach((p) => p.close());
  photos = [];
  try {
    for (const f of [...$("pics").files].slice(0, 10))
      photos.push(await createImageBitmap(f, { resizeWidth: 900 }));
    reset();
  } catch {
    status("Có ảnh không đọc được. Hãy chọn lại ảnh JPG hoặc PNG.");
  } finally {
    loading = false;
    $("go").disabled = false;
    $("pics").disabled = false;
  }
};
$("seek").oninput = () => {
  pause();
  preview();
};
$("play").onclick = () => {
  if (anim) return pause();
  if (!draft) return;
  const start = performance.now();
  function tick(now) {
    const ratio = Math.min(1, ((now - start) * fps) / 1000 / draft.total);
    $("seek").value = ratio * 1000;
    preview();
    if (ratio < 1) anim = requestAnimationFrame(tick);
    else pause();
  }
  $("play").textContent = "Tạm dừng";
  anim = requestAnimationFrame(tick);
};
reset();
function speak(lines) {
  return new Promise((resolve, reject) => {
    worker = new Worker("../topic-voice-worker.js", { type: "module" });
    const timer = setTimeout(
      () =>
        reject(Error("Hết thời gian tải giọng. Thử lại hoặc chọn Không lời.")),
      240000,
    );
    worker.onerror = () =>
      reject(
        Error("Không tải được giọng AI. Kiểm tra mạng hoặc chọn Không lời."),
      );
    worker.onmessage = ({ data }) => {
      if (data.progress) status(data.progress);
      if (data.error) reject(Error(data.error + " · Có thể chọn Không lời."));
      if (data.clips) resolve(data.clips);
    };
    worker.abort = () => {
      clearTimeout(timer);
      reject(Error("Đã dừng."));
    };
    worker.postMessage({ lines, voice: $("voice").value, speed: 1 });
  }).finally(() => {
    worker.abort();
    worker.terminate();
    worker = null;
  });
}
async function render(q, index, count) {
  const clips = $("voice").value ? await speak(q.lines) : null;
  timing(q, clips);
  const rate = 48000;
  const video = {
    codec: "avc1.42001f",
    width: 720,
    height: 1280,
    framerate: fps,
    bitrate: 3500000,
    hardwareAcceleration: "prefer-software",
  };
  const audio = {
    codec: "mp4a.40.2",
    sampleRate: rate,
    numberOfChannels: 1,
    bitrate: 96000,
  };
  if (
    !window.VideoEncoder ||
    !(await VideoEncoder.isConfigSupported(video)).supported
  )
    throw Error(
      "Cần trình duyệt có bộ mã hóa H.264. Dùng Chrome hoặc Edge trên máy tính.",
    );
  if (clips) {
    if (!window.AudioEncoder)
      throw Error("Cần Chrome hoặc Edge để mã hoá âm thanh.");
    if (!(await AudioEncoder.isConfigSupported(audio)).supported)
      audio.codec = "opus";
    if (!(await AudioEncoder.isConfigSupported(audio)).supported)
      throw Error("Máy thiếu bộ mã hoá âm thanh. Hãy dùng Không lời.");
    q.sound = audio.codec === "opus" ? "Opus" : "AAC";
  } else q.sound = "Không lời";
  const target = new ArrayBufferTarget();
  const mux = new Muxer({
    target,
    video: { codec: "avc", width: 720, height: 1280 },
    ...(clips
      ? {
          audio: {
            codec: audio.codec === "opus" ? "opus" : "aac",
            sampleRate: rate,
            numberOfChannels: 1,
          },
        }
      : {}),
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });
  let failure, ae;
  const error = (e) => (failure = e);
  const ve = new VideoEncoder({
    output: (chunk, m) => mux.addVideoChunk(chunk, m),
    error,
  });
  try {
    ve.configure(video);
    if (clips) {
      ae = new AudioEncoder({
        output: (chunk, m) => mux.addAudioChunk(chunk, m),
        error,
      });
      ae.configure(audio);
      const pcm = new Float32Array((q.total * rate) / fps);
      clips.forEach(({ samples, rate: sr }, i) => {
        const offset = (q.scenes[i].start * rate) / fps;
        for (let k = 0; k < (samples.length * rate) / sr; k++)
          pcm[offset + k] = samples[Math.floor((k * sr) / rate)];
      });
      for (let k = 0; k < pcm.length; k += 4800) {
        const data = pcm.subarray(k, k + 4800);
        const a = new AudioData({
          format: "f32",
          sampleRate: rate,
          numberOfFrames: data.length,
          numberOfChannels: 1,
          timestamp: Math.round((k * 1e6) / rate),
          data,
        });
        ae.encode(a);
        a.close();
      }
      await ae.flush();
    }
    for (let f = 0; f < q.total; f++) {
      if (stop) throw Error("Đã dừng.");
      if (failure) throw failure;
      draw(q, f);
      const frame = new VideoFrame(canvas, {
        timestamp: f * 40000,
        duration: 40000,
      });
      ve.encode(frame, { keyFrame: f % 50 === 0 });
      frame.close();
      if (f % 8 === 0 || ve.encodeQueueSize > 10) {
        $("progress").value = (index + f / q.total) / count;
        status(
          "Đang dựng " +
            (index + 1) +
            "/" +
            count +
            " · " +
            Math.floor((100 * f) / q.total) +
            "%",
        );
        do {
          await new Promise((r) => setTimeout(r, 5));
        } while (ve.encodeQueueSize > 10 && !failure && !stop);
      }
    }
    await ve.flush();
    if (failure) throw failure;
    if (stop) throw Error("Đã dừng.");
    mux.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (ve.state !== "closed") ve.close();
    if (ae && ae.state !== "closed") ae.close();
  }
}
async function result(q, blob) {
  const time = (f) =>
    new Date(f * 40).toISOString().slice(11, 23).replace(".", ",");
  const subs = q.scenes
    .map(({ start, len }, i) =>
      [i + 1, time(start) + " --> " + time(start + len), q.lines[i], ""].join(
        "\n",
      ),
    )
    .join("\n");
  const row = document.createElement("article");
  row.innerHTML =
    '<video controls playsinline></video><div><strong></strong><p></p><a class="btn">Tải MP4</a><a>Tải SRT</a><button>Ẩn</button></div>';
  const url = URL.createObjectURL(blob),
    srt = URL.createObjectURL(new Blob([subs], { type: "text/plain" }));
  const name = q.mode + "-" + Date.now();
  row.querySelector("video").src = url;
  row.querySelector("strong").textContent =
    q.mode === "math" ? q.eq : q.lines[0];
  row.querySelector("p").textContent =
    (q.total / fps).toFixed(1) +
    " giây · " +
    (blob.size / 1e6).toFixed(1) +
    " MB · " +
    q.sound;
  row.querySelectorAll("a").forEach((a, k) => {
    a.href = k ? srt : url;
    a.download = name + (k ? ".srt" : ".mp4");
  });
  row.querySelector("button").onclick = () => {
    row.remove();
    URL.revokeObjectURL(url);
    URL.revokeObjectURL(srt);
  };
  $("results").prepend(row);
  try {
    await saveVideo(q, blob, subs, $("brand").value);
  } catch {
    row.querySelector("p").textContent += " · Không lưu được, hãy tải ngay.";
    return false;
  }
  return true;
}
$("cancel").onclick = () => {
  stop = true;
  worker?.abort();
};
$("go").onclick = async () => {
  if (!draft || loading) return;
  pause();
  stop = false;
  const count = draft.mode === "story" ? 1 : Number($("qty").value);
  const batch = [draft];
  while (batch.length < count) {
    const q = question();
    if (
      batch.some(
        (x) =>
          (x.mode === "grid" && x.pair === q.pair && x.pos === q.pos) ||
          (x.mode === "memory" &&
            x.pick.slice().sort().join() === q.pick.slice().sort().join()) ||
          (x.mode === "math" && x.eq === q.eq),
      )
    )
      continue;
    batch.push(q);
  }
  for (const id of ["form", "seek", "play"]) $(id).disabled = true;
  $("progress").value = 0;
  $("cancel").hidden = $("progress").hidden = false;
  try {
    let saved = 0;
    for (const [i, q] of batch.entries()) {
      const blob = await render(q, i, count);
      if (await result(q, blob)) saved++;
    }
    status(
      "Đã lưu " +
        saved +
        "/" +
        count +
        " video vào hàng đợi. " +
        (saved === count
          ? "Mở Hàng đợi để duyệt."
          : "Tải ngay các video chưa lưu."),
    );
  } catch (e) {
    status(e.message);
  } finally {
    for (const id of ["form", "seek", "play"]) $(id).disabled = false;
    $("cancel").hidden = $("progress").hidden = true;
    timing(draft);
    preview();
  }
};
