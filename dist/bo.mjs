import {paint} from './toon.mjs';
import {make} from './short.mjs';
const $=s=>document.getElementById(s),player=$('player'),preview=$('preview'),skin=$('skin'),cue=$('cue'),caption=$('caption'),note=$('note'),sound=$('sound'),bar=$('bar'),save=$('download');
const orig=await(await fetch('cues.json')).json();
let cues=structuredClone(orig),audio=new Audio('bo.mp3'),pos=0,loop,output,custom,stop;
function pause(){player.pause();audio.pause();cancelAnimationFrame(loop)}
function draw(t){player.hidden=true;preview.hidden=false;paint(preview,cues,t,skin.value)}
function still(){pause();pos=cues[+cue.value][0];draw(pos+.85)}
function select(){caption.value=cues[+cue.value][1];still()}
orig.forEach(([t,line],i)=>cue.add(new Option('00:'+String(Math.floor(t)).padStart(2,'0')+'  ·  '+line,i)));
caption.value=cues[0][1];cue.onchange=select;
skin.oninput=still;caption.oninput=()=>{cues[+cue.value][1]=caption.value;still()};
function watch(t){
 pause();pos=t;audio.currentTime=t;audio.play().catch(()=>note.textContent='Không phát được âm thanh. Kiểm tra bản thu.');
 const begin=performance.now()-1000*t;
 function tick(){
 pos=audio.ended?(performance.now()-begin)/1000:audio.currentTime;
 if(pos>=60){pause();pos=0;return}
 draw(pos);loop=requestAnimationFrame(tick)
 }
 tick()
}
$('watch').onclick=()=>watch(0);preview.onclick=()=>audio.paused&& !audio.ended?watch(pos):pause();
sound.onchange=()=>{pause();if(custom)URL.revokeObjectURL(custom);custom=sound.files.length?URL.createObjectURL(sound.files[0]):null;audio.src=custom||'bo.mp3';still()};
function result(src,title){
 pause();player.src=save.href=src;save.textContent=title;preview.hidden=true;player.hidden=false;
}
$('reset').onclick=()=>{skin.value='#63efbf';cue.value=0;cues=structuredClone(orig);caption.value=cues[0][1];sound.value='';sound.onchange();result('bo-ba-mat.mp4','↓ Tải MP4 mẫu');note.textContent='Đã trở về bản mẫu.'};
$('cancel').onclick=()=>stop=true;
$('build').onclick=async()=>{
 pause();stop=false;bar.value=0;bar.hidden=$('cancel').hidden=false;$('edit').disabled=$('reset').disabled=true;
 try{
  if(!window.VideoEncoder||!window.AudioEncoder)throw Error('Hãy mở bằng Chrome hoặc Edge trên máy tính để dựng.');
  const blob=await make(cues,sound.files[0]||await(await fetch('bo.mp3')).blob(),skin.value,p=>{
   if(stop)throw Error('Đã dừng dựng.');
   draw(p*.6);bar.value=p;note.textContent='Đang dựng '+Math.floor(p)+'%';
  });
  if(output)URL.revokeObjectURL(output);output=URL.createObjectURL(blob);result(output,'↓ Tải MP4 vừa dựng');note.textContent='Đã dựng xong. Bấm phát để xem phim.';
 }catch(e){note.textContent=e.message}
 finally{bar.hidden=$('cancel').hidden=true;$('edit').disabled=$('reset').disabled=false}
};
