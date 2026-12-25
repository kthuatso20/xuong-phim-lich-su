import { Muxer, ArrayBufferTarget } from "../dist/vendor/mp4-muxer.mjs";
export async function make(draw, sound, frames, width, progress) {
  const rate = 48000,
    fps = 24,
    c = document.createElement("canvas");
  c.width = width;
  c.height = (width * 16) / 9;
  const ctx = new OfflineAudioContext(1, 1, rate);
  const buf = sound
    ? await ctx.decodeAudioData(await sound.arrayBuffer())
    : null;
  const aac = (
    await AudioEncoder.isConfigSupported({
      codec: "mp4a.40.2",
      numberOfChannels: 1,
      sampleRate: rate,
      bitrate: 128000,
    })
  ).supported;
  const target = new ArrayBufferTarget(),
    mux = new Muxer({
      target,
      fastStart: "in-memory",
      firstTimestampBehavior: "offset",
      video: { codec: "avc", width: c.width, height: c.height },
      audio: {
        codec: aac ? "aac" : "opus",
        sampleRate: rate,
        numberOfChannels: 1,
      },
    });
  let err;
  const error = (e) => (err = e);
  const a = new AudioEncoder({
      output: (x, m) => mux.addAudioChunk(x, m),
      error,
    }),
    v = new VideoEncoder({ output: (x, m) => mux.addVideoChunk(x, m), error });
  try {
    a.configure({
      codec: aac ? "mp4a.40.2" : "opus",
      sampleRate: rate,
      numberOfChannels: 1,
      bitrate: 128000,
    });
    const pcm = new Float32Array((rate * frames) / fps);
    if (buf) pcm.set(buf.getChannelData(0).subarray(0, pcm.length));
    for (let j = 0; j * 4800 < pcm.length; j++) {
      const frame = new AudioData({
        format: "f32",
        numberOfFrames: Math.min(4800, pcm.length - j * 4800),
        numberOfChannels: 1,
        sampleRate: rate,
        data: pcm.subarray(j * 4800, j * 4800 + 4800),
        timestamp: j * 100000,
      });
      a.encode(frame);
      frame.close();
    }
    await a.flush();
    v.configure({
      codec: "avc1.420028",
      width: c.width,
      height: c.height,
      framerate: fps,
      bitrate: 5000000,
      latencyMode: "realtime",
      avc: { format: "avc" },
    });
    for (let j = 0; j < frames; j++) {
      if (err) throw err;
      draw(c, j / fps);
      const f = new VideoFrame(c, {
        timestamp: Math.round((j * 1e6) / fps),
        duration:
          Math.round(((j + 1) * 1e6) / fps) - Math.round((j * 1e6) / fps),
      });
      v.encode(f, { keyFrame: j % 48 === 0 });
      f.close();
      if (j % 12 === 0) progress((100 * j) / frames);
      while (v.encodeQueueSize > 5 && !err)
        await new Promise((r) => setTimeout(r, 4));
    }
    await v.flush();
    if (err) throw err;
    mux.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (a.state !== "closed") a.close();
    if (v.state !== "closed") v.close();
  }
}
