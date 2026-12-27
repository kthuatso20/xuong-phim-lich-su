const $=id=>document.getElementById(id), v=$('movie'), c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
let edited=false;
let frames=[],cuts=[],length=0,url, busy=false;
const sec=n=>n.toFixed(1)+'s';
function detect(){
 const threshold=+$('sense').value;
 cuts=[0];
 for(const f of frames) if(f.diff>threshold && f.t-cuts.at(-1)>=.7 && length-f.t>=.7) cuts.push(f.t);
 cuts.push(length);
 show()
}
function show(){
 const n=cuts.length-1;
 $('stats').textContent=[v.videoWidth+' × '+v.videoHeight,sec(length),n+' cảnh','TB '+sec(length/n)+'/cảnh'].join(' · ');
 $('intro').textContent='3 giây đầu có '+cuts.slice(1,-1).filter(x=>x<3).length+' lần chuyển cảnh ước tính.';
 $('rail').replaceChildren();$('shots').replaceChildren();$('warn').textContent='';
 cuts.slice(0,-1).forEach((t,i)=>{
  const end=cuts[i+1],f=frames.find(x=>x.t>=(t+end)/2)||frames.at(-1);
  const b=document.createElement('button'),thumb=document.createElement('button'),img=new Image();
  b.style.flex=(end-t)+' 1 0';b.textContent=i+1;b.title='Cảnh '+(i+1)+' · '+sec(t);
  img.src=f.img;img.alt='Cảnh '+(i+1);
  thumb.append(img,document.createTextNode((i+1)+' · '+sec(t)+' – '+sec(end)));
  b.onclick=thumb.onclick=()=>{v.pause();v.currentTime=t};
  $('rail').append(b);$('shots').append(thumb)
 });
 $('info').textContent='Mỗi dòng là một cảnh, tối đa 85 ký tự. Trình dựng nhận 2–10 cảnh. '+(n>10?'Các cảnh liền nhau sẽ được gom nhóm.':n===1?'Cảnh duy nhất sẽ chia đôi.':'');
}
function seek(t){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>finish(false),10000);
  function finish(ok){clearTimeout(timer);v.onseeked=null;ok?resolve():reject(Error('Không đọc được khung hình. Thử MP4 H.264.'))}
  v.onseeked=()=>finish(true);v.currentTime=t
 })
}
async function analyse(file){
 if(busy)return;
 busy=true;
 for(const id of ['pick','sample'])$(id).disabled=true;
 $('result').hidden=$('draft').hidden=true;
 $('progress').hidden=false;$('progress').value=0;
 $('status').textContent='Đang đọc video…';frames=[];
 try{
  if(url) URL.revokeObjectURL(url);
  v.pause();
  const source=file || await (await fetch('lab-demo.mp4')).blob();
  await new Promise((ok,fail)=>{
   v.onloadedmetadata=ok;v.onerror=()=>fail(Error('Không mở được video. Thử MP4 H.264.'));
   v.src=url=URL.createObjectURL(source)
  });
  length=v.duration;
  if(!(length>=1 && length<=180))throw Error('Chọn video từ 1 giây đến 3 phút.');
  c.width=Math.max(1,Math.round(180*v.videoWidth/Math.max(v.videoWidth,v.videoHeight)));
  c.height=Math.max(1,Math.round(180*v.videoHeight/Math.max(v.videoWidth,v.videoHeight)));
  let last;
  const count=Math.ceil(length*3);
  for(let i=0;i<count;i++){
   const t=i*length/count;
   await seek(t);
   ctx.drawImage(v,0,0,c.width,c.height);
   const pixels=ctx.getImageData(0,0,c.width,c.height).data;
   let sum=0;
   if(last) for(let j=0;j<pixels.length;j+=4)for(let k=0;k<3;k++)sum+=Math.abs(pixels[j+k]-last[j+k]);
   frames.push({t,diff:sum*4/(3*pixels.length),img:c.toDataURL('image/jpeg',.72)});
   last=pixels;$('progress').value=(i+1)/count;
   $('status').textContent='Đang so sánh khung hình '+(i+1)+' / '+count
  }
  v.currentTime=0;detect();write();
  $('result').hidden=$('draft').hidden=false;
  $('status').textContent=(file?.name||'Phim mẫu · Đi bộ 10 phút')+' · Chọn một ảnh để xem từ đầu cảnh.'
 }catch(e){$('status').textContent=e.message}
 finally{busy=false;$('progress').hidden=true;for(const id of ['pick','sample'])$(id).disabled=false}
}
$('pick').onclick=()=>$('file').click();
$('file').onchange=e=>{if(e.target.files[0])analyse(e.target.files[0]);e.target.value=''};
$('sample').onclick=()=>analyse();
$('drop').ondragover=e=>e.preventDefault();
$('drop').ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])analyse(e.dataTransfer.files[0])};
$('sense').onchange=()=>{detect();if(!edited)write()};
$('cut').onclick=()=>{
 if(cuts.some(x=>Math.abs(x-v.currentTime)<.25))return $('warn').textContent='Chọn vị trí cách các mốc ít nhất 0,25 giây.';
 cuts.push(v.currentTime);cuts.sort((a,b)=>a-b);show();if(!edited)write()
};
$('join').onclick=()=>{
 const i=cuts.findLastIndex(x=>x<=v.currentTime+.001 && x<length);
 if(i<1)return $('warn').textContent='Chọn cảnh thứ hai trở đi để gộp.';
 cuts.splice(i,1);show();if(!edited)write()
};
const scripts=[
 ['Bạn có 10 phút trước bữa tối?|Tôi thường dành chúng để lướt điện thoại.|Hôm nay tôi thử đi bộ.|Tôi đặt hẹn giờ 5 phút.|Chọn một con đường quen.|Đi với tốc độ đủ để trò chuyện.|Chuông reo, tôi quay lại.|Thêm 5 phút để về nhà.|Vậy là đủ một vòng đi bộ.|Bạn sẽ thử đi đâu hôm nay?',
 '夕食までの10分、何をする？|いつもはスマホを見る時間。|今日は歩いてみた。|タイマーを5分にセット。|いつもの道を選ぶ。|話せるくらいの速さで。|鳴ったら折り返す。|帰りも5分。|これで10分の散歩。|今日はどこを歩く？'],
 ['Vì sao tối nào tôi cũng đi ngủ muộn?|Tôi định xem đúng một video.|Rồi thêm một video nữa.|Tôi thử đổi chỗ sạc điện thoại.|Tối nay đặt nó xa giường.|Tắt thông báo trước khi ngủ.|Thay màn hình bằng một cuốn sách.|Đánh dấu giờ tắt đèn.|Sáng mai xem mình thấy thế nào.|Bạn thường để điện thoại ở đâu?',
 '夜ふかしのきっかけは？|動画を一本だけ見るつもり。|気づけばもう一本。|充電場所を変えてみた。|今夜はベッドから離す。|通知を切る。|スマホの代わりに本を開く。|消灯時間を記録する。|明日の朝の気分を確認。|スマホはどこに置いてる？'],
 ['Ly cà phê cuối ngày của bạn lúc mấy giờ?|Tôi thường uống lúc bốn giờ chiều.|Tối đến vẫn thấy tỉnh táo.|Liệu có liên quan đến caffeine?|Mỗi người phản ứng khác nhau.|Tôi thử chuyển ly cuối lên buổi trưa.|Buổi chiều đổi sang nước lọc.|Ghi giờ uống và giờ ngủ.|Sau một tuần, so lại nhật ký.|Bạn có muốn thử ghi lại không?',
 '最後のコーヒーは何時？|私はいつも午後4時。|夜も目がさえている。|カフェインの影響かな？|感じ方には個人差がある。|最後の一杯を昼にした。|午後は水に切り替える。|飲んだ時刻と寝た時刻を記録。|一週間後に見比べよう。|あなたも記録してみる？']
];
$('script').oninput=()=>{edited=true};
function write(){
 edited=false;
 const jp=$('lang').value==='ja', topic=$('topic').selectedIndex,t=$('custom').value.trim()||(jp?'新しい習慣':'một thói quen mới');
 const pool=topic<3?scripts[topic][+jp].split('|'):jp?
 [t+'、試したことある？','まずは目的を一つ決める。','今の状態を記録。','小さな一歩から。','初日の感想をメモ。','難しかったのはどこ？','一つだけ工夫してみる。','一週間後に振り返る。','最初の記録と比べよう。',t+'、あなたならどうする？']:
 ['Bạn đã từng thử '+t+' chưa?','Tôi chọn một mục tiêu nhỏ.','Ghi lại điểm xuất phát.','Bắt đầu với bước dễ nhất.','Ngày đầu tiên có gì bất ngờ?','Đâu là phần khó nhất?','Thử thay đổi một chi tiết.','Một tuần sau, nhìn lại.','So với ngày đầu có gì khác?','Bạn sẽ bắt đầu '+t+' thế nào?'];
 const n=Math.max(2,Math.min(10,cuts.length-1));
 $('script').value=Array.from({length:n},(_,i)=>pool[Math.round(i*9/(n-1))]).join('\n');
 $('notice').textContent=''
}
$('topic').onchange=()=>{$('custom').hidden=$('topic').selectedIndex!==3;write()};
$('custom').oninput=$('lang').onchange=$('write').onclick=write;
function plan(){
 const lines=$('script').value.split('\n').map(s=>s.trim()).filter(Boolean);
 if(lines.length<2||lines.length>10||lines.some(s=>s.length>85))throw Error('Cần 2 đến 10 dòng, tối đa 85 ký tự mỗi dòng.');
 const n=lines.length,m=cuts.length-1;
 const bounds=Array.from({length:n+1},(_,i)=>n>m?i*length/n:cuts[Math.round(i*m/n)]);
 const ratios=lines.map((_,i)=>(bounds[i+1]-bounds[i])/length);
 return {lines,ratios,bounds,seconds:[15,20,30,45].reduce((a,b)=>Math.abs(length-a)<Math.abs(length-b)?a:b)}
}
$('copy').onclick=async()=>{
 try{const {lines,bounds}=plan();await navigator.clipboard.writeText(lines.map((s,i)=>sec(bounds[i])+' – '+sec(bounds[i+1])+'  '+s).join('\n'));$('notice').textContent='Đã sao chép theo thời gian video mẫu.'}
 catch(e){$('notice').textContent=e.message}
};
$('make').onclick=()=>{
 try{const {lines,ratios,seconds}=plan(); location.href='create.html#lab='+encodeURIComponent(JSON.stringify({lines,ratios,seconds}))}
 catch(e){$('notice').textContent=e.message}
};
