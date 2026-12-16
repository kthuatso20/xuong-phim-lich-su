import {createCast} from './cast.mjs';
import {Muxer,StreamTarget} from './vendor/mp4-muxer.mjs';
const gold='#ffcd77',paper='#fbf6e9',ink='#0a2430',fps=12,rate=48000;
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function write(c,text,x,y,size,color=paper,width=1080){
 c.fillStyle=color;c.font='bold '+size+'px Arial,sans-serif';c.fillText(text,x,y,width);
}
function wrap(c,s,x,y,w,size,rows=3){
 c.font='bold '+size+'px Arial,sans-serif';
 let line='',i=0;
 for(const word of s.split(' ')){
  if(line&&c.measureText(line+' '+word).width>w&&i<rows-1){write(c,line,x,y+size*1.17*i,size,paper,w);line='';i++;}
  line+=(line?' ':'')+word;
 }
 write(c,line,x,y+size*1.17*i,size,paper,w);
}
function topicNarration(lines,update,voice='af_heart',speed=.86) {
  return new Promise((resolve,reject) => {
    const worker=new Worker('topic-voice-worker.js?v=2',{type:'module'});
    const stop=(callback,value)=>{
      clearTimeout(timeout);
      worker.terminate();
      window.stopNarration=null;
      callback(value);
    };
    window.stopNarration=()=>stop(reject,Error("Đã dừng dựng."));
    const timeout=setTimeout(()=>stop(reject,new Error('Tạo giọng quá thời gian. Thử lại sau khi tải xong mô hình.')),360000);
    worker.onmessage=({data})=>{
      if (data.progress) update(data.progress);
      else if (data.error) stop(reject,new Error('Không tạo được giọng Kokoro: '+data.error));
      else if (data.clips?.length===lines.length) stop(resolve,data.clips);
      else stop(reject,new Error('Giọng Kokoro trả về thiếu đoạn.'));
    };
    worker.onerror=()=>stop(reject,new Error('Không tải được bộ tạo giọng Kokoro. Kiểm tra kết nối mạng rồi thử lại.'));
    worker.postMessage({lines,voice,speed});
  });
}


function design(d){
 let cast=createCast(d.res);
 return {draw(out,i,t,caption){
  const c=out.getContext('2d'),idx=Math.min(5,Math.floor(t/5));
  const shot=(idx+(i%3)*2)%6;
  c.save();c.scale(out.width/1280,out.height/720);
  cast.draw(c,'cast-'+shot,t/5-idx,shot,i%4);
  c.fillStyle='#071d28df';c.fillRect(0,0,1280,66);
  write(c,d.title.toUpperCase(),52,43,24,paper,790);
  c.textAlign='right';write(c,d.info,1220,43,20,gold,360);c.textAlign='left';
  if(d.sub&&caption){
   c.fillStyle='#061822e8';c.fillRect(66,589,1148,97);
   c.textAlign='center';wrap(c,caption,640,630,1090,28,2);c.textAlign='left';
  }
  c.fillStyle=gold;c.fillRect(0,711,1280*(i+t/30)/d.parts.length,9);

  c.restore();
 }, close(){cast.dispose()}};
}
function chunk(chunk,meta){
 const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
 return {data,type:chunk.type,ts:chunk.timestamp,dur:chunk.duration,meta};
}
async function narration(d,i,ui){
 const text=d.parts[i].text,original=d.korean&&text===d.korean.join(' ');
 const lines=original?d.korean:Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(text),x=>x.segment.trim()).filter(Boolean);
 let clips;
 const ctx=new OfflineAudioContext(1,1,rate);
 async function decode(bytes){const a=await ctx.decodeAudioData(bytes);return {samples:a.getChannelData(0),rate:a.sampleRate}}
 if(original&&d.voice==='am_michael'&&d.speed===.86){
  clips=await Promise.all(lines.map(async(_,j)=>decode(await (await fetch('documentary/kr'+j+'.mp3')).arrayBuffer())));
 }else{
  clips=await topicNarration(lines,msg=>ui.stage(9,msg),d.voice==='kokoro'?'af_heart':d.voice,d.speed||.86);
 }
 const total=clips.reduce((n,a)=>n+a.samples.length/a.rate,0),seconds=Math.max(30,Math.ceil(total+.26*clips.length+1));
 const pcm=new Float32Array(rate*seconds),gap=(seconds-total-1)/clips.length;
 let pos=Math.round(.22*rate);const captions=[];
 for(const [j,a] of clips.entries()){
  const count=Math.floor(rate*a.samples.length/a.rate),words=lines[j].split(/\s+/);
  const n=Math.ceil(words.length/9);
  for(let h=0;h<n;h++){
   const from=Math.round(words.length*h/n),to=Math.round(words.length*(h+1)/n);
   captions.push({start:(pos+count*from/words.length)/rate,text:words.slice(from,to).join(' ')});
  }
  for(let k=0;k<count;k++)pcm[pos++]=a.samples[Math.floor(k*a.rate/rate)]*.93;
  if(gap>.8)captions.push({start:pos/rate+.3,text:''});
  pos+=Math.floor(rate*gap);
 }
 if(d.music)for(let k=0;k<pcm.length;k++){
  const t=k/rate,phase=t%2.5,hz=[146.83,174.61,130.81,164.81][Math.floor(t/2.5)%4];
  pcm[k]+=.026*Math.sin(Math.PI*phase/2.5)*(Math.sin(6.283*phase*hz)+.53*Math.sin(6.283*phase*hz*1.5));
 }
 return {pcm,captions};
}
const pause=()=>new Promise(r=>setTimeout(r,0));
async function encode(d,i,scene,ui){
 const {pcm,captions}=await narration(d,i,ui);ui.check();
 const seconds=pcm.length/rate,video=[],audio=[],w=d.res*16/9,c=canvas(w,d.res);
 let error;
 const fail=e=>{error=e;};
 const a=new AudioEncoder({output:(v,m)=>audio.push(chunk(v,m)),error:fail});
 const v=new VideoEncoder({output:(v,m)=>video.push(chunk(v,m)),error:fail});
 try{
  a.configure({codec:d.aac?'mp4a.40.2':'opus',numberOfChannels:1,sampleRate:rate,bitrate:96000});
  for(let k=0;k<pcm.length;k+=4800){
   const data=new AudioData({format:'f32',sampleRate:rate,numberOfChannels:1,numberOfFrames:4800,timestamp:k*1e6/rate,data:pcm.subarray(k,k+4800)});
   a.encode(data);data.close();
  }
  await a.flush();
  v.configure({codec:'avc1.420028',width:w,height:d.res,framerate:fps,bitrate:d.res===1080?2800000:1500000,latencyMode:'realtime',avc:{format:'avc'}});
  for(let j=0;j<fps*seconds;j++){
   ui.check();if(error)throw error;
   const t=j/fps*30/seconds;
   scene.draw(c,i,t,captions.findLast(x=>x.start<=j/fps)?.text);
   const frame=new VideoFrame(c,{timestamp:Math.round(j*1e6/fps),duration:Math.round((j+1)*1e6/fps)-Math.round(j*1e6/fps)});
   v.encode(frame,{keyFrame:j%(fps*2)===0});frame.close();
   if(j%3===0){
    ui.screen.getContext('2d').drawImage(c,0,0,640,360);
    ui.stage(10,'Đoạn '+(i+1)+'/'+d.parts.length+' · Cảnh '+(i*(d.pace||4)+Math.floor(t*(d.pace||4)/30)+1)+'/'+(d.parts.length*(d.pace||4))+' · '+Math.round(t/30*100)+'%');
    await pause();
   }
   while(v.encodeQueueSize>6&&!error)await pause();
  }
  await v.flush();
  if(error||video.length!==fps*seconds||!audio.length)throw error||Error('Thiếu khung hình hoặc âm thanh. Hãy thử lại ở 720p.');
  return {audio,video,captions,seconds};
 }finally{if(v.state!=='closed')v.close();if(a.state!=='closed')a.close();}
}
async function combine(d,ui){
 let start=0,movie=new Blob();
 const target=new StreamTarget({chunked:true,chunkSize:4194304,onData:(data,offset)=>{
  movie=new Blob([movie.slice(0,offset),data,movie.slice(offset+data.length)],{type:'video/mp4'});
 }});
 const mux=new Muxer({target,video:{codec:'avc',width:d.res*16/9,height:d.res},audio:{codec:d.aac?'aac':'opus',numberOfChannels:1,sampleRate:rate},fastStart:false});
 for(let i=0;i<d.parts.length;i++){
  const {audio,video,seconds=30}=await ui.access(d.id+':'+i);
  const span=seconds*1e6;
  for(const v of video)mux.addVideoChunkRaw(v.data,v.type,start+v.ts,v.dur,v.meta);
  const offset=audio[0].ts;
  for(const a of audio){
   const t=a.ts-offset;if(t>=span)break;
   mux.addAudioChunkRaw(a.data,a.type,start+t,Math.min(a.dur,span-t),a.meta);
  }
  start+=span;
 }
 mux.finalize();return movie;
}
export async function render(d,ui){
 if(!window.VideoEncoder||!window.AudioEncoder)throw Error('Cần Chrome hoặc Edge có WebCodecs.');
 if(d.aac===undefined)d.aac=(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:1,bitrate:96000})).supported;
 const storage=await navigator.storage.estimate();
 if(storage.quota-storage.usage<(2*d.parts.length-d.done)*30*360000)throw Error('Thiếu dung lượng trình duyệt. Giải phóng dung lượng và tiếp tục.');
 if(d.done<d.parts.length){
  ui.stage(6,'Nạp cảnh 3D…');const scene=await design(d);
  try{
   while(d.done<d.parts.length){
    ui.check();const i=d.done;
    ui.stage(7,'Đặt góc máy cho đoạn '+(i+1));
    scene.draw(ui.screen,i,7.6,'');ui.stage(8,'Dựng dòng thời gian…');
    ui.stage(9,'Tạo lời dẫn đoạn '+(i+1)+'…');
    const part=await encode(d,i,scene,ui);
    d.parts[i].time=d.parts.slice(0,i).reduce((n,p)=>n+(p.seconds||30),0);d.parts[i].seconds=part.seconds;await ui.access(d.id+':'+i,part);d.done++;await ui.commit();
   }
  }finally{scene.close();}
 }
 ui.stage(10,'Đóng gói MP4…');return combine(d,ui);
}
