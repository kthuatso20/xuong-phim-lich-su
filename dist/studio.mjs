import {render} from './film-render.mjs?v=11';
 const korean=['In June nineteen fifty, war broke out on the Korean peninsula.','Families left home with whatever they could carry.','Some walked for days. Others waited for a train.','Three winters passed.','In July nineteen fifty three, an armistice stopped the fighting.','For many families, the separation lasted a lifetime.'];
const el=id=>document.getElementById(id),movie=el('movie'),sample=el('sample'),save=el('save'),screen=el('screen'),editor=el('editor'),status=el('status');
el('script').defaultValue=korean.join(' ');
let stopped=false,url='',points=[0,5,10,15,20,25];
function showFilm(src,name,title){
 if(url)URL.revokeObjectURL(url);
 url=src.startsWith('blob:')?src:'';
 movie.src=save.href=src;save.download=name;el('heading').textContent=title;
 if(url)movie.removeAttribute('poster');else movie.poster='scene-1.jpg';
}
let sampleFilm;
async function seek(t){
 sample.pause();
 if(!url&&(!movie.seekable.length||movie.seekable.end(0)<t)){
  sampleFilm??=fetch('korea-demo.mp4').then(r=>r.blob()).then(b=>URL.createObjectURL(b));
  const src=await sampleFilm;
  if(url||movie.hidden)return;
  if(movie.src!==src)movie.src=src;
 }
 if(!movie.readyState)await new Promise(ok=>movie.addEventListener('loadedmetadata',ok,{once:true}));
 movie.currentTime=t;await movie.play();
}
const buttons=['Chân dung','Hành lý','Sân ga','Mùa đông','Lá thư','Chia tay'].map((name,i)=>{
 const b=document.createElement('button');b.innerHTML='<img alt="" src="scene-'+(i+1)+'.jpg">'+name;
 b.onclick=()=>seek(points[i]).catch(()=>status.textContent='Bấm phát để xem cảnh đã chọn.');
 el('shots').append(b);return b;
});
movie.ontimeupdate=()=>buttons.forEach((b,i)=>b.classList.toggle('on',i===points.findLastIndex(n=>movie.currentTime>=n)));
movie.onplay=()=>sample.pause();
function mute(){sample.pause();sample.hidden=true}
el('voice').onchange=el('speed').onchange=mute;
editor.onreset=()=>{mute();points=[0,5,10,15,20,25];showFilm('korea-demo.mp4','korea-demo.mp4','Xem trước phim mẫu');status.textContent='Đã chọn mẫu Triều Tiên.'};
el('listen').onclick=()=>{movie.pause();sample.src='documentary/'+el('voice').value+Math.round(+el('speed').value*100)+'.mp3';sample.hidden=false;sample.play().catch(()=>status.textContent='Không phát được mẫu giọng.')};
el('stop').onclick=()=>{stopped=true;status.textContent='Đang dừng…';window.stopNarration?.()};
function busy(on){
 el('fields').disabled=movie.hidden=save.hidden=on;
 screen.hidden=el('stop').hidden=!on;
 buttons.forEach(b=>b.disabled=on);
}
editor.onsubmit=async e=>{
 e.preventDefault();
 const parts=el('script').value.trim().split(/\n\s*\n/).filter(Boolean).map(text=>({text:text.replace(/\s+/g,' ').trim()}));
 if(!parts.length||!el('title').value.trim()){status.textContent='Hãy nhập tên phim và lời dẫn.';return}
 mute();movie.pause();busy(true);stopped=false;
 const temp=new Map(),d={parts,korean,title:el('title').value,info:el('info').value,res:+el('res').value,voice:el('voice').value,speed:+el('speed').value,sub:el('sub').checked,music:el('music').checked,pace:6,done:0,id:'film'};
 try{
  const blob=await render(d,{screen,stage:(_,s)=>status.textContent=s,access:(k,v)=>v?temp.set(k,v):temp.get(k),commit:()=>{},check(){if(stopped)throw Error('Đã dừng dựng.')}});
  if(stopped)throw Error('Đã dừng dựng.');
  points=buttons.map((_,i)=>i*parts[0].seconds/6);
  showFilm(URL.createObjectURL(blob),'film-3d.mp4','Phim vừa dựng');
  status.textContent='Đã dựng xong. Hãy tải MP4 trước khi đóng trang hoặc dựng phim khác.';
 }catch(err){status.textContent=err.message}finally{temp.clear();busy(false)}
};
