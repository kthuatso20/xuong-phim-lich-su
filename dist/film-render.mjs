import {Muxer,StreamTarget} from './vendor/mp4-muxer.mjs';
import {globe,locations} from './direct-scenes.mjs?v=4';
import {createMotion} from './motion.js?v=4';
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
export async function design(d){
 const pics=[];
 for(const item of d.photos){
  try{pics.push({pic:await createImageBitmap(item.blob||await (await fetch(item.url)).blob()),credit:item.credit});}catch{}
 }
 const countries=d.map?(await (await fetch('topic-scenes/atlas.json')).json()).countries:[];
 const cards=d.parts.map((p,i)=>{
  const focus=locations(countries,d.title+' '+p.text)[0];
  const art=canvas(1280,720),a=art.getContext('2d');
  a.fillStyle=ink;a.fillRect(0,0,1280,720);
  if(d.map)globe(a,countries,932,342,223,focus,i%3);
  const x=d.map?75:160,w=d.map?520:940;
  write(a,p.years[0]||'CHAPTER '+String(i+1).padStart(2,'0'),x,215,64,gold,w);
  wrap(a,p.heading,x,299,w,46);
  if(d.map)write(a,(focus?.name||'World')+'   /   PRESENT-DAY BORDERS',x,521,18,'#a1cfca',w);
  return art;
 });
 let model;
 if(d.model)model=createMotion({title:d.title,script:d.parts.map(p=>p.text).join(' '),documentary:true},d.res*16/9,d.res);
 return {draw(out,i,t,caption){
  const p=d.parts[i],c=out.getContext('2d'),slot=Math.min(3,Math.floor(t/7.5)),u=t/7.5-slot;
  c.save();c.scale(out.width/1280,out.height/720);
  c.fillStyle=ink;c.fillRect(0,0,1280,720);
  if(slot===0){
   c.drawImage(cards[i],-30*u,-17*u,1280+60*u,720+34*u);
  }else if(slot===2&&pics.length){
   const {pic,credit}=pics[i%pics.length],scale=Math.min(1060/pic.width,532/pic.height)*(1+.055*u);
   const w=pic.width*scale,h=pic.height*scale;
   c.fillStyle=paper;c.fillRect(636-w/2,335-h/2,w+8,h+8);
   c.drawImage(pic,640-w/2,339-h/2,w,h);
   write(c,'ARCHIVE  /  '+credit,65,586,16,gold,480);
  }else if(model&&!(slot===2&&p.number)){
   c.save();c.scale(720/d.res,720/d.res);
   const shot=(i*3+(slot===1?0:slot===2?1:4)+Math.floor(i/2))%6;
   model.draw(c,shot*5+u*4.99,i*4+slot,30);c.restore();
   c.fillStyle='#071d28b8';c.fillRect(55,525,220,36);write(c,'3D   /   ILLUSTRATION',72,549,16);
  }else{
   const title=p.number||p.years[slot%p.years.length]||p.heading;
   c.fillStyle='#124451';c.fillRect(80,143,1120,363);
   write(c,title,126,295,78+u*6,gold,1000);
   wrap(c,p.text.split(/(?<=[.!?])\s/)[0],128,376,992,26,3);
   c.fillStyle=gold;c.fillRect(80,500,1120*u,6);
  }
  c.fillStyle='#071d28df';c.fillRect(0,0,1280,66);write(c,d.title.toUpperCase(),52,43,24,paper,640);
  write(c,(p.years[0]||'')+'   /   '+p.heading,739,42,20,gold,480);
  if(d.sub&&caption){
   c.fillStyle='#061822e8';c.fillRect(66,589,1148,97);
   c.textAlign='center';wrap(c,caption,640,630,1090,28,2);c.textAlign='left';
  }
  c.fillStyle=gold;c.fillRect(0,711,1280*(i+t/30)/d.parts.length,9);
  if(i===d.parts.length-1&&t>26){
   c.fillStyle=ink;c.fillRect(0,70,1280,507);write(c,'SOURCES   /   CREDITS',85,192,34,gold);
   write(c,d.source||'Original script',85,270,22);write(c,d.credit,85,323,20);
   write(c,'Natural Earth  ·  Historical illustrations  ·  '+(pics.length?'Archive credits in description':'Studio 3D'),85,388,20);
  }
  c.restore();
 },close(){model?.dispose();pics.forEach(x=>x.pic.close());cards.forEach(c=>c.width=1);}};
}
export async function cover(d){
 const c=canvas(1280,720),ctx=c.getContext('2d'),s=await design(d);
 try{s.draw(c,0,10,'');ctx.fillStyle='#071f30dd';ctx.fillRect(0,0,694,720);
 write(ctx,d.parts[0].years[0]||'HISTORY',72,176,49,gold);wrap(ctx,d.title.toUpperCase(),70,302,572,71,4);
 return await new Promise(ok=>c.toBlob(ok,'image/jpeg',.94));}finally{s.close();}
}
function chunk(chunk,meta){
 const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
 return {data,type:chunk.type,ts:chunk.timestamp,dur:chunk.duration,meta};
}
async function narration(d,i,ui){
 const lines=d.parts[i].text.match(/(?:\S+\s*){1,10}/g).map(v=>v.trim());
 let clips;
 if(d.voice==='kokoro'){
  try{clips=await topicNarration(lines,msg=>ui.stage(9,msg));}
  catch{d.voice='local';d.warning='Kokoro không tải được. Đã chuyển sang eSpeak.';}
 }
 if(!clips){
  const ctx=new OfflineAudioContext(1,1,24000);
  clips=await Promise.all((await studioProduction.speak(lines)).map(async bytes=>{
   const a=await ctx.decodeAudioData(bytes.buffer);return {samples:a.getChannelData(0),rate:a.sampleRate};
  }));
 }
 const total=clips.reduce((n,a)=>n+a.samples.length/a.rate,0),pcm=new Float32Array(rate*30);
 let pos=0;const captions=[];
 for(const [j,a] of clips.entries()){
  const count=Math.floor(rate*(29.7-lines.length*.12)*a.samples.length/a.rate/total);
  captions.push({start:pos/rate,text:lines[j]});
  for(let k=0;k<count;k++)pcm[pos++]=a.samples[Math.floor(k*a.samples.length/count)]*.86;
  pos+=Math.floor(rate*.12);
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
 const video=[],audio=[],w=d.res*16/9,c=canvas(w,d.res);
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
  for(let j=0;j<fps*30;j++){
   ui.check();if(error)throw error;
   const t=j/fps;
   scene.draw(c,i,t,captions.findLast(x=>x.start<=t)?.text);
   const frame=new VideoFrame(c,{timestamp:Math.round(j*1e6/fps),duration:Math.round((j+1)*1e6/fps)-Math.round(j*1e6/fps)});
   v.encode(frame,{keyFrame:j%(fps*2)===0});frame.close();
   if(j%6===0){
    ui.screen.getContext('2d').drawImage(c,0,0,640,360);
    ui.stage(10,'Đoạn '+(i+1)+'/'+d.parts.length+' · Cảnh '+(i*4+Math.floor(t/7.5)+1)+'/'+(d.parts.length*4)+' · '+Math.round(t/30*100)+'%');
    await pause();
   }
   while(v.encodeQueueSize>6&&!error)await pause();
  }
  await v.flush();
  if(error||video.length!==fps*30||!audio.length)throw error||Error('Thiếu khung hình hoặc âm thanh. Hãy thử lại ở 720p.');
  return {audio,video,captions};
 }finally{if(v.state!=='closed')v.close();if(a.state!=='closed')a.close();}
}
async function combine(d,ui){
 let movie=new Blob();
 const target=new StreamTarget({chunked:true,chunkSize:4194304,onData:(data,offset)=>{
  movie=new Blob([movie.slice(0,offset),data,movie.slice(offset+data.length)],{type:'video/mp4'});
 }});
 const mux=new Muxer({target,video:{codec:'avc',width:d.res*16/9,height:d.res},audio:{codec:d.aac?'aac':'opus',numberOfChannels:1,sampleRate:rate},fastStart:false});
 for(let i=0;i<d.parts.length;i++){
  const {audio,video}=await ui.access(d.id+':'+i);
  const start=i*30000000;
  for(const v of video)mux.addVideoChunkRaw(v.data,v.type,start+v.ts,v.dur,v.meta);
  const offset=audio[0].ts;
  for(const a of audio){
   const t=a.ts-offset;if(t>=30000000)break;
   mux.addAudioChunkRaw(a.data,a.type,start+t,Math.min(a.dur,30000000-t),a.meta);
  }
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
    await ui.access(d.id+':'+i,part);d.done++;await ui.commit();
   }
  }finally{scene.close();}
 }
 ui.stage(10,'Đóng gói MP4…');return combine(d,ui);
}
function wav(samples){
 const buf=new ArrayBuffer(44+2*samples.length),v=new DataView(buf);
 const string=(i,s)=>[...s].forEach((c,k)=>v.setUint8(i+k,c.charCodeAt(0)));
 const u=(i,n)=>v.setUint32(i,n,true),short=(i,n)=>v.setInt16(i,n,true);
 string(0,'RIFF');u(4,buf.byteLength-8);string(8,'WAVEfmt ');u(16,16);short(20,1);short(22,1);
 u(24,rate);u(28,rate*2);short(32,2);short(34,16);string(36,'data');u(40,buf.byteLength-44);
 samples.forEach((x,k)=>short(44+k*2,Math.max(-32767,Math.min(32767,x*32767))));
 return new Blob([buf]);
}
function clock(t){return new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');}
export async function bundle(original,report,ui){
 const d={...original};
 const {ZipWriter,BlobReader,BlobWriter}=await import('./vendor/zip-native-2.25.1.mjs');
 const writer=new ZipWriter(new BlobWriter('application/zip'),{useWebWorkers:false,level:0});
 const add=(name,b)=>writer.add(name,new BlobReader(b instanceof Blob?b:new Blob([b])));
 const scene=await design({...d,model:false}),c=canvas(d.res*16/9,d.res);
 try{
  for(const file of ['render.py','animate.py']){
   const r=await fetch('documentary/'+file);if(!r.ok)throw Error('Thiếu tệp '+file);
   await add(file,await r.blob());
  }
  await add('sources.txt',report);await add('plan.json',JSON.stringify({...d,photos:undefined},null,2));
  await add('START.cmd','@echo off\r\ncd /d "%~dp0"\r\npython render.py\r\npause\r\n');
  await add('README.txt','Giải nén vào một thư mục mới. Cài Python 3.9+, FFmpeg có libass và Blender 4.x (khi chọn 3D). Đưa ffmpeg và python vào PATH. Trên Windows mở START.cmd hoặc chạy python render.py trong thư mục này. Mở film.mp4 khi hoàn tất. Nếu dừng, chạy lại trong cùng thư mục để bỏ qua đoạn đã xong. Bản trên máy dùng cảnh Blender vận chuyển hàng, xen thẻ thông tin và ảnh. Khi đăng nhớ ghi nguồn trong sources.txt.');
  for(const [i,p] of d.parts.entries()){
   ui.check();ui.stage(9,'Chuẩn bị gói trên máy · '+(i+1)+'/'+d.parts.length);
   const {pcm,captions}=await narration(d,i,ui);await add(i+'.wav',wav(pcm));
   const lines=d.sub?captions:[{start:0,text:p.heading}];
   await add(i+'.srt',lines.map((v,j)=>(j+1)+'\n'+clock(v.start)+' --> '+clock(lines[j+1]?.start??(d.sub?30:3))+'\n'+v.text.replace(/[{}<>]/g,'')+'\n').join('\n'));
   for(let j=0;j<4;j++){
    if(d.model&&j%2)continue;
    scene.draw(c,i,j*7.5+2,'');
    await add(i+'-'+j+'.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.9)));
   }
  }
  return await writer.close();
 }finally{scene.close();}
}
