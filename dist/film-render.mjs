import {createCast} from './cast.mjs';
import {Muxer,StreamTarget} from './vendor/mp4-muxer.mjs';
import {globe,locations} from './direct-scenes.mjs?v=4';
import {createMotion} from './motion.js?v=9';
import {terrain} from './formations.mjs?v=2';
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
function makeSequence(d,pics,battle){
 const pace=d.pace||4,total=d.parts.length*pace;
 const order=[],used=new Set(),stats=d.sides?.cards||[],pictureSlots=new Map(),compareSlots=new Map();
 const imgCount=Math.min(pics.length,Math.ceil(total*.24));
 for(let j=0;j<imgCount;j++)pictureSlots.set(Math.floor((j+.53)*total/imgCount),Math.floor(j*pics.length/imgCount));
 const cards=Math.min(stats.length,Math.max(1,Math.floor(total/5)));
 for(let j=0;j<cards;j++){
  const card=stats[Math.floor(j*stats.length/cards)];
  const day=card.label.match(/JULY (\d)/)?.[1];
  const idx=day?d.parts.findIndex(p=>p.heading.startsWith('July '+day)): -1;
  let at=j===0?1:idx>=0?idx*pace+2:Math.floor((j+.4)*total/cards);
  while((pictureSlots.has(at)||compareSlots.has(at))&&at<total-1)at++;
  compareSlots.set(at,card);
 }
 if(d.sides?.kind==='getty'&&d.parts.length===1&&pace===6){
  compareSlots.clear();compareSlots.set(1,stats[0]);pictureSlots.clear();if(pics.length)pictureSlots.set(2,0);
 }
 const kinds=battle?['wide','track','orbit','split','column','top','hold','fan','withdraw']:['air','lorry','flight','walk','carry','sky'];
 const recent=[],portraits=[];
 function choose(options,idx){
  let list=options.filter(x=>!recent.slice(-Math.min(4,options.length-1)).includes(x));
  if(!list.length)list=options;
  const key=list[Math.floor(((idx*.6180339887)%1)*list.length)];
  recent.push(key);return key;
 }
 for(let idx=0;idx<total;idx++){
  const p=d.parts[Math.floor(idx/pace)],sentence=p.text.split(/(?<=[.!?])\s+/),phrase=sentence[Math.floor((idx%pace)/pace*sentence.length)];
  let type;
  if(compareSlots.has(idx))type='compare';
  else if(pictureSlots.has(idx))type='photo';
  else if(p.number&&!used.has(p.number)&&idx%pace>1&&!['compare','number'].includes(order.at(-1)?.type)){type='number';used.add(p.number);}
  else if(d.map&&(idx===0&&!battle||idx%13===7))type='map';
  else if(!d.model||idx%11===6)type=choose(['quote','timeline',...(d.map?['map']:[])],idx);
  else{
   type=choose(kinds,idx);
   if(battle&&/retreat|withdr/i.test(phrase)&&!recent.slice(-4,-1).includes('withdraw'))type='withdraw';
   if(battle&&/held|defended/i.test(phrase)&&!recent.slice(-4,-1).includes('hold'))type='hold';
   if(type===order.at(-1)?.type)type=choose(kinds.filter(k=>k!==type),idx+1);
  }
  if(battle&&d.model&&d.parts.length===1&&pace===6&&d.sides.kind==='getty'&&![1,2].includes(idx))type=['wide','','','track','fan','withdraw'][idx];
  if(type===order.at(-1)?.type&&!['photo','compare'].includes(type))type=type==='timeline'?'quote':'timeline';
  if(d.model&&d.cast){
   if(d.korean&&!d.sides&&!pics.length&&pace===6)type='cast-'+idx;
   else if(kinds.includes(type)&&((idx+Math.floor(idx/pace))%4===0||idx%11===2)&&!order.at(-1)?.type.startsWith('cast-')){
    const pool=[0,1,4,...(/rail|train|station|transport/i.test(p.text)?[2,5]:[]),...(/winter|snow|cold/i.test(p.text)?[3]:[])];
    const available=pool.filter(x=>!portraits.slice(-2).includes(x));
    const shot=available[(idx+Math.floor(idx/5))%available.length];portraits.push(shot);type='cast-'+shot;
   }
  }
  order.push({type,card:compareSlots.get(idx),photo:pictureSlots.get(idx),phrase});
 }
 return order;
}
function compare(c,d,card,u){
 const s=d.sides,values=card.values;
 write(c,card.label,72,143,34,gold,1110);
 const phase=Math.min(1,u*2.4);const amount=1-(1-phase)**3;
 for(let k=0;k<2;k++){
  const x=72+k*580;const y=196+(1-amount)*40;
  c.fillStyle=k?'#963b37':'#1a5488';c.fillRect(x,y,551,72);
  write(c,s.names[k],x+24,y+47,29,paper,510);
  c.fillStyle='#153a46';c.fillRect(x,y+72,551,211);
  if(values){
   write(c,values[k].toLocaleString('en-US'),x+25,y+145,52);
   c.fillStyle=k?'#f48268':'#70baff';c.fillRect(x+26,y+174,492*amount*values[k]/Math.max(...values),16);
   write(c,card.text[k],x+24,y+240,23,paper,505);
  }else wrap(c,card.text[k],x+24,y+116,498,26,5);
 }
 write(c,s.kind==='getty'?'AMERICAN BATTLEFIELD TRUST    /    GETTYSBURG':s.kind==='berlin'?'U.S. DEPARTMENT OF STATE    /    BERLIN AIRLIFT':'SOURCE    /    '+s.source,72,545,18,gold);
}

export async function design(d){
 const pics=[];
 for(const item of d.photos){
  try{
   const raw=await createImageBitmap(item.blob||await (await fetch(item.url)).blob());
   const scale=Math.min(1,1280/raw.width,900/raw.height);
   const pic=scale===1?raw:await createImageBitmap(raw,{resizeWidth:Math.max(1,Math.round(raw.width*scale)),resizeHeight:Math.max(1,Math.round(raw.height*scale))});
   if(pic!==raw)raw.close();pics.push({pic,credit:item.credit});
  }catch{}
 }
 const battle=!!d.sides&&d.sides.kind!=='berlin';
 const pace=d.pace||4,order=makeSequence(d,pics,battle);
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
 let model,cast;
 if(d.model&&order.some(x=>!x.type.startsWith('cast-')&&!['photo','number','timeline','quote','map','compare'].includes(x.type)))model=battle?await terrain(d):createMotion({scale:d.scale,title:d.title,script:d.parts.map(p=>p.text).join(' '),documentary:true},d.res*16/9,d.res);
 return {order,draw(out,i,t,caption){
  const p=d.parts[i],c=out.getContext('2d'),slot=Math.min(pace-1,Math.floor(t*pace/30)),u=t*pace/30-slot,idx=i*pace+slot;
  const {type,card,photo,phrase}=order[idx];
  c.save();c.scale(out.width/1280,out.height/720);
  c.fillStyle=ink;c.fillRect(0,0,1280,720);
  if(type.startsWith('cast-')){cast??=createCast(d.res);cast.draw(c,type,u,idx,d.korean?0:Math.floor(idx/pace)%4);
  }else if(type==='compare'){compare(c,d,card,u);
  }else if(type==='map'){
   c.drawImage(cards[i],-30*u,-17*u,1280+60*u,720+34*u);
  }else if(type==='photo'&&pics.length){
   const {pic,credit}=pics[photo],scale=Math.min(1060/pic.width,532/pic.height)*(1+.055*u);
   const w=pic.width*scale,h=pic.height*scale;
   c.fillStyle=paper;c.fillRect(636-w/2,335-h/2,w+8,h+8);
   c.drawImage(pic,640-w/2,339-h/2,w,h);
   c.fillStyle=ink;c.fillRect(50,550,525,36);write(c,'ARCHIVE  /  '+credit,65,574,16,gold,490);
  }else if(type==='timeline'){
   const from=Math.max(0,Math.min(i-1,d.parts.length-3)),list=d.parts.slice(from,from+3);
   c.fillStyle='#1a414c';c.fillRect(0,300,1280,5);c.fillStyle=gold;c.fillRect(0,300,1280*u,5);
   list.forEach((part,k)=>{
    const x=72+386*k;
    c.fillStyle=i===from+k?gold:'#7fa5a5';c.beginPath();c.arc(x+15,302,12,0,Math.PI*2);c.fill();
    write(c,part.years[0]||String(from+k+1).padStart(2,'0'),x,250,44,i===from+k?gold:paper,334);
    wrap(c,part.heading,x,368,343,26,4);
   });
  }else if(type==='quote'){
   const year=p.years[slot%(p.years.length||1)]||p.heading;
   c.fillStyle='#164354';c.fillRect(65,128,1150,386);
   write(c,year,97,222,55,gold,1070);
   const excerpt=phrase.split(/\s+/).slice(0,34);
   wrap(c,excerpt.join(' ')+(excerpt.length<phrase.split(/\s+/).length?'…':''),99,300,1060,32,5);
   c.fillStyle=gold;c.fillRect(65,503,1150*u,9);
  }else if(model&&type!=='number'){
   if(battle){
    const phase=d.parts.length===1&&d.sides.kind==='getty'?{...p,heading:'July '+(slot<=2?1:slot<=4?2:3)}:p;
    model.draw(c,type,u,phase,idx);
   }else{
   c.save();c.scale(720/d.res,720/d.res);
   const shot=['air','lorry','flight','walk','carry','sky'].indexOf(type);
   model.draw(c,shot*5+u*4.99,idx,30);c.restore();
   c.fillStyle='#071d28b8';c.fillRect(55,525,220,36);write(c,'3D   /   ILLUSTRATION',72,549,16);
   }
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
  if(i===d.parts.length-1&&t>28&&!d.korean){
   c.fillStyle=ink;c.fillRect(0,70,1280,507);write(c,'SOURCES   /   CREDITS',85,192,34,gold);
   write(c,d.source||'Original script',85,270,22);write(c,d.credit,85,323,20);
   write(c,'Natural Earth  ·  Historical illustrations  ·  '+(pics.length?'Archive credits in description':'Studio 3D'),85,388,20);
  }
  c.restore();
 },close(){cast?.dispose();model?.dispose();pics.forEach(x=>x.pic.close());cards.forEach(c=>c.width=1);}};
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
 const text=d.parts[i].text,original=d.korean&&text===d.korean.join(' ');
 const lines=original?d.korean:Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(text),x=>x.segment.trim()).filter(Boolean);
 let clips;
 const ctx=new OfflineAudioContext(1,1,rate);
 async function decode(bytes){const a=await ctx.decodeAudioData(bytes);return {samples:a.getChannelData(0),rate:a.sampleRate}}
 if(original&&d.voice==='am_michael'&&d.speed===.86){
  clips=await Promise.all(lines.map(async(_,j)=>decode(await (await fetch('documentary/kr'+j+'.mp3')).arrayBuffer())));
 }else if(d.voice==='local'){
  clips=await Promise.all((await studioProduction.speak(lines)).map(bytes=>decode(bytes.buffer)));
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
   if(j%6===0){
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
 const scene=await design({...d,model:false,pace:4}),c=canvas(d.res*16/9,d.res);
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
   await add(i+'.srt',lines.map((v,j)=>(j+1)+'\n'+clock(v.start)+' --> '+clock(lines[j+1]?.start??(d.sub?pcm.length/rate:3))+'\n'+v.text.replace(/[{}<>]/g,'')+'\n').join('\n'));
   for(let j=0;j<4;j++){
    if(d.model&&j%2)continue;
    scene.draw(c,i,j*7.5+2,'');
    await add(i+'-'+j+'.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.9)));
   }
  }
  return await writer.close();
 }finally{scene.close();}
}
