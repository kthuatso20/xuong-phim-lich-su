import React, { useState, useRef, useLayoutEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Player } from "@remotion/player";
import { useCurrentFrame, Audio } from "remotion";
import { paint } from "./draw";
import { make } from "./encode";
const sample =
  "Vì sao Nhật Bản vẫn xảy ra nội chiến sau khi Tướng quân trả lại quyền lực?\nNăm 1867, Tokugawa Yoshinobu trao lại quyền cai trị cho triều đình.\nNhưng ai sẽ nắm quyền trong chính phủ mới?\nTháng 1 năm 1868, hai phe giao chiến tại Toba và Fushimi, gần Kyoto.\nCuộc chiến Boshin bắt đầu.";
function Film(props) {
  const ref = useRef(),
    frame = useCurrentFrame();
  useLayoutEffect(() => paint(ref.current, frame / 24, props), [frame, props]);
  return (
    <>
      <canvas ref={ref} width="720" height="1280" />
      {props.src && <Audio src={props.src} />}
    </>
  );
}
function parse(script, duration) {
  if (script.includes("-->")) {
    const seconds = (x) =>
      x
        .replace(",", ".")
        .split(":")
        .reduce((a, b) => a * 60 + Number(b), 0);
    let last = 0;
    return script
      .trim()
      .split(/\n\s*\n/)
      .map((block) => {
        let m = block.match(
          /^(?:\d+\s+)?([\d:.,]+)\s*-->\s*([\d:.,]+)\s+([\s\S]+)$/,
        );
        if (!m) throw Error("Kiểm tra lại định dạng SRT.");
        let start = seconds(m[1]),
          end = seconds(m[2]);
        if (!(start >= last && end > start))
          throw Error("Mốc phụ đề không hợp lệ hoặc chồng nhau.");
        last = end;
        return { start, end, text: m[3].trim() };
      });
  }
  let chunks = script
    .trim()
    .split(/\n+|(?<=[.!?])\s+/)
    .filter(Boolean);
  let lengths = chunks.map((x) => Math.max(6, x.trim().split(/\s+/).length)),
    sum = lengths.reduce((a, b) => a + b, 0),
    now = 0;
  return chunks.map((text, i) => {
    let start = now;
    now += (lengths[i] * (duration || sum / 3)) / sum;
    return { start, end: now, text };
  });
}
function App() {
  const [title, T] = useState("Nhật Bản • Chiến tranh Boshin"),
    [script, S] = useState(sample),
    [voice, V] = useState({}),
    [images, I] = useState({}),
    [width, W] = useState(720),
    [busy, B] = useState(false),
    [msg, M] = useState(""),
    player = useRef();
  let error = "",
    scenes = [];
  try {
    scenes = parse(script, voice.duration);
  } catch (e) {
    error = e.message;
  }
  const frames = Math.ceil(
    24 * Math.max(voice.duration || 0, scenes.at(-1)?.end || 0),
  );
  const props = useMemo(
    () => ({ title, scenes, images, src: voice.src }),
    [title, script, images, voice],
  );
  function change(text) {
    S(text);
    M("");
  }
  async function file(e, kind) {
    const f = e.target.files[0];
    if (!f) return;
    M("");
    B(true);
    try {
      if (kind === "srt") change((await f.text()).replace(/\r/g, ""));
      else if (kind === "voice") {
        const data = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(
          await f.arrayBuffer(),
        );
        if (voice.src) URL.revokeObjectURL(voice.src);
        V({ file: f, duration: data.duration, src: URL.createObjectURL(f) });
      } else {
        let im = await createImageBitmap(f);
        I({ ...images, [kind]: im });
      }
    } catch {
      M("Không đọc được tệp. Hãy chọn lại.");
    } finally {
      B(false);
    }
  }
  async function save() {
    player.current.pause();
    B(true);
    M("Đang chuẩn bị…");
    try {
      const blob = await make(
        (c, t) => paint(c, t, props),
        voice.file,
        frames,
        width,
        (n) => M("Đang xuất " + Math.floor(n) + "%"),
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (title || "lich-su") + ".mp4";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      M("Đã tạo MP4 • " + (blob.size / 1e6).toFixed(1) + " MB");
    } catch (e) {
      M("Xuất thất bại. Dùng Chrome qua HTTPS hoặc localhost. " + e.message);
    } finally {
      B(false);
    }
  }
  return (
    <>
      <aside>
        {!!scenes.length && (
          <Player
            ref={player}
            component={Film}
            inputProps={props}
            compositionWidth={720}
            compositionHeight={1280}
            durationInFrames={frames}
            fps={24}
            controls
            style={{ width: "100%" }}
          />
        )}
      </aside>
      <section>
        <small>PHIM DỌC　/　9:16　•　24 FPS</small>
        <h1>Lịch sử hoạt họa 2D</h1>
        <fieldset disabled={busy}>
          <label>
            Tiêu đề phim
            <input
              maxLength={92}
              value={title}
              onChange={(e) => T(e.target.value)}
            />
          </label>
          <label>
            Lời kể · mỗi câu một cảnh
            <textarea value={script} onChange={(e) => change(e.target.value)} />
          </label>
          <p>
            {error ||
              scenes.length +
                " cảnh · " +
                (frames / 24).toFixed(1) +
                " giây"}{" "}
            · {voice.src ? "Đã có giọng đọc" : "Phim chưa có tiếng"}
          </p>
          <label>
            Nhập phụ đề SRT để thay lời kể
            <input type="file" accept=".srt" onChange={(e) => file(e, "srt")} />
          </label>
          <label>
            Giọng đọc thu sẵn
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => file(e, "voice")}
            />
          </label>
          {voice.src && (
            <button
              onClick={() => {
                URL.revokeObjectURL(voice.src);
                V({});
                document.querySelector('input[accept="audio/*"]').value = "";
              }}
            >
              Bỏ giọng đọc
            </button>
          )}
          <p>
            SRT giữ nguyên mốc thời gian. Với văn bản thường, thời lượng chia
            theo số từ. Ảnh gắn theo thứ tự cảnh. Hãy xuất phim trước khi đóng
            trang.
          </p>
          <details>
            <summary>Ảnh minh họa từng cảnh · mặc định Nhật Bản</summary>
            {scenes.map((s, i) => (
              <article key={i}>
                <b>{i + 1} · </b>
                {s.text}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => file(e, i)}
                />
                {images[i] && (
                  <button
                    onClick={(e) => {
                      e.target.previousSibling.value = "";
                      I({ ...images, [i]: null });
                    }}
                  >
                    Dùng cảnh mẫu
                  </button>
                )}
              </article>
            ))}
          </details>
          <footer>
            <select value={width} onChange={(e) => W(+e.target.value)}>
              <option value="720">720 × 1280</option>
              <option value="1080">1080 × 1920</option>
            </select>
            <button disabled={!scenes.length} onClick={save}>
              ↓ Xuất MP4
            </button>
          </footer>
        </fieldset>
        <output>{msg}</output>
      </section>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
