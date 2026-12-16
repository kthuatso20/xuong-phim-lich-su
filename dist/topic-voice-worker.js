import {KokoroTTS} from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';

self.onmessage = async ({data}) => {
  const {lines,voice,speed}=Array.isArray(data)?{lines:data,voice:'af_heart',speed:.86}:data;
  try {
    self.postMessage({progress:'Đang tải giọng Kokoro. Lần đầu có thể mất vài phút…'});
    const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{device:'wasm',dtype:'q8'});
    const clips = [];
    for (const [index,line] of lines.entries()) {
      self.postMessage({progress:'Đang tạo giọng '+(index+1)+'/'+lines.length+'…'});
      const audio = await model.generate(line,{voice,speed});
      const samples = Float32Array.from(audio.audio);
      if (!samples.length || !audio.sampling_rate) throw new Error('Kokoro không trả về âm thanh.');
      clips.push({samples,rate:audio.sampling_rate});
    }
    self.postMessage({clips},clips.map(clip=>clip.samples.buffer));
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
