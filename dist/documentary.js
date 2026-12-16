'use strict';
const films=(()=>{
 const f=x=>$('film-'+x),say=s=>f('state').textContent=s;
 const stages=['Tìm nguồn','Kiểm tra dữ liệu','Lời dẫn','Chia cảnh','Mô hình và bản đồ','Ảnh tư liệu','Chuyển động','Góc máy','Đồ họa thời gian','Giọng và nhạc','Dựng MP4','QA và bàn giao'];
 const words=s=>s.trim().split(/\s+/).filter(Boolean),stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 const db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('studio-long-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('parts');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 async function access(key,data){
  const d=await db;
  return new Promise((resolve,reject)=>{
   const tx=d.transaction('parts',data===undefined?'readonly':'readwrite'),s=tx.objectStore('parts');
   const r=data===undefined?s.get(key):data===null?s.delete(IDBKeyRange.bound(key,key+'\uffff')):s.put(data,key);
   tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error||Error('Không lưu được dữ liệu.'));
  });
 }
 const current=id=>projects.find(p=>p.id===id);
 let stop=false,active;
 function stage(n,msg){
  Array.from(f('stages').children).forEach((e,i)=>e.className=i<n?'done':i===n?'active':'');
  say(msg);
 }
 function lock(id){
  productionJob=id;topicRun.disabled=!!id;f('stop').hidden=!id;
  $('topic-format').disabled=!!id;
  if(id){stop=false;f('actions').replaceChildren();f('work').hidden=false;topicOutput.hidden=topicState.hidden=true;}
 }
 function check(){if(stop)throw Error('Đã tạm dừng. Các đoạn đã ghi xong vẫn được lưu.');}
 function action(label,fn,primary=false){
  const b=el('button',primary?'primary':'secondary',label);b.type='button';
  b.onclick=async()=>{try{await fn();}catch(e){say(e.message);}};f('actions').append(b);
 }
 function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 const berlinFiles=['Germans-airlift-1948.jpg','C-74_Globemaster_unloading_flour_at_Berlin_Gatow_during_Operation_Vittles.jpg','Wiesbaden_Air_Base_during_Berlin_Airlift_1949.jpg','C-54_dropping_candy_during_Berlin_Airlift_c1949.jpg'];
 const wikiCredit='Text selected and abridged from English Wikipedia by Wikipedia contributors · CC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/';
 async function research(title){
  const custom=f('text').value.trim();
  if(custom&&f('source').value&&!/^https?:\/\//i.test(f('source').value))throw Error('Liên kết nguồn phải bắt đầu bằng https hoặc http.');
  if(!custom&&+f('min').value===.5&&/^(the korean war|korean war|chien tranh trieu tien)$/.test(basicTopic(title)))return {title:'The Korean War',korea:true,source:'https://www.britannica.com/event/Korean-War',credit:'Original narration · Illustrative reconstruction'};
  if(custom)return {title,source:f('source').value,credit:'User script',sections:custom.split(/\n+/).map((text,i)=>({title:'Part '+(i+1),text}))};
  if(/^(the |tran |battle of )?gettysburg( 1863)?$/.test(basicTopic(title))){
   const data=await (await fetch('documentary/gettysburg.json')).json();
   return {...data,getty:true,title:'Battle of Gettysburg',source:'https://en.wikipedia.org/w/index.php?oldid=1390513252',credit:wikiCredit};
  }
  if(/^(the )?(berlin airlift|berlin blockade|cau khong van berlin)( 1948.*)?$/.test(basicTopic(title))){
   return {title:'The Berlin Airlift',berlin:true,credit:wikiCredit,source:'https://en.wikipedia.org/w/index.php?oldid=1388667202',sections:await (await fetch('documentary/berlin.json')).json()};
  }
  const record=await researchTopic(title);
  const search={prop:'extracts|info|images',explaintext:1,inprop:'url',imlimit:100,redirects:1};
  let pages=await wiki('en',{...search,titles:record.source.includes('/wiki/')?decodeURIComponent(record.source.split('/wiki/')[1]):record.title});
  let page=pages.find(p=>p.extract);
  if(!page){
   pages=await wiki('en',{...search,generator:'search',gsrsearch:title,gsrlimit:4,exlimit:'max'});
   page=pages.find(x=>x.extract&&pageMatches(title,x.title));
  }
  if(!page)throw Error('Không tìm thấy bài đủ dài. Dùng tên tiếng Anh hoặc nhập kịch bản riêng.');
  const sections=[{title:page.title,text:''}];
  for(const line of page.extract.split('\n')){
   const h=line.match(/^=+\s*(.*?)\s*=+$/);
   if(h){if(/^(references|see also|notes|further reading|external links|bibliography)$/i.test(h[1]))break;sections.push({title:h[1],text:''});}
   else sections.at(-1).text+=' '+line;
  }
  return {title:page.title,sections,source:page.fullurl,credit:wikiCredit,images:page.images?.map(x=>x.title).filter(x=>/\.jpe?g$/i.test(x))};
 }
 function plan(record,n){
  const seen=new Set(),sentences=[];
  const seg=new Intl.Segmenter('en',{granularity:'sentence'});
  for(const section of record.sections){
   for(const {segment} of seg.segment(section.text)){
    const text=segment.replace(/\[[^\]]{1,50}\]/g,'').trim(),len=words(text).length;
    if(!text||seen.has(text)||len<3||len>90)continue;
    seen.add(text);sentences.push({heading:section.title,text,len});
   }
  }
  const total=sentences.reduce((a,b)=>a+b.len,0),target=n*Math.round(57*Number(f('speed').value));
  if(total<n*43)throw Error('Nguồn chỉ có '+total+' từ phù hợp. Cần tối thiểu '+n*43+' từ. Chọn thời lượng ngắn hơn hoặc bổ sung kịch bản.');
  if(record.credit==='User script'&&total>n*85)throw Error('Kịch bản quá dài. Hãy rút xuống '+n*85+' từ hoặc chọn thời lượng dài hơn.');
  const chosen=[];
  if(total<=target||record.credit==='User script')chosen.push(...sentences);
  else{
   const groups=Math.min(n,Math.floor(sentences.length/3));
   for(let i=0;i<groups;i++){
    const group=sentences.slice(Math.floor(sentences.length*i/groups),Math.floor(sentences.length*(i+1)/groups));
    let used=0;
    for(const s of group){
     if(used&&Math.abs(used+s.len-target/groups)>Math.abs(used-target/groups))break;
     chosen.push(s);used+=s.len;
    }
   }
  }
  const tokens=chosen.flatMap(s=>words(s.text).map(word=>({word,h:s.heading})));
  if(tokens.length<n*38)throw Error('Nội dung sau khi lọc quá ngắn. Hãy dùng một nguồn dài hơn.');
  let pos=0;
  return Array.from({length:n},(_,i)=>{
   const ideal=Math.round(tokens.length*(i+1)/n);
   let cut=ideal;
   for(let j=0;j<=6;j++){
    const at=[ideal-j,ideal+j].find(k=>/[.!?]$/.test(tokens[k-1]?.word||''));
    if(at&&i<n-1){cut=at;break;}
   }
   const part=tokens.slice(pos,cut);pos=cut;
   const text=part.map(t=>t.word).join(' '),years=[...new Set(text.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)||[])];
   const heading=part[0].h;
   return {text,heading,years,time:i*30,number:text.match(/\b[\d,]+(?:\.\d+)?\s+(?:tons?|tonnes?|days?|hours?|flights?|people|aircraft|planes?|months?|percent|million|thousand|years?)\b/i)?.[0]};
  });
 }
 async function photos(record){
  if(!f('photo').checked)return [];
  const uploads=[...f('files').files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  if(uploads.length>60||uploads.some(b=>b.size>10000000))throw Error('Tối đa 60 ảnh, mỗi ảnh dưới 10 MB.');
  if(uploads.length)return uploads.map(blob=>({blob,credit:blob.name,source:'User archive'}));
  if(record.getty)return record.photos;
  if(record.berlin)return berlinFiles.map((name,i)=>({url:'documentary/'+i+'.jpg',credit:'U.S. Government · Public domain',source:'https://commons.wikimedia.org/wiki/File:'+name}));
  if(!record.images?.length)return [];
  try{
   const q=new URLSearchParams({action:'query',origin:'*',format:'json',formatversion:2,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:1080,titles:record.images.slice(0,40).join('|')});
   const r=await fetch('https://commons.wikimedia.org/w/api.php?'+q,{signal:AbortSignal.timeout(16000)});
   const infos=(await r.json()).query.pages.map(p=>p.imageinfo?.[0]).filter(i=>i?.thumburl&&/^(public domain|cc0)$/i.test(i.extmetadata?.LicenseShortName?.value));
   return (await Promise.all(infos.map(async i=>{
    try{const r=await fetch(i.thumburl,{signal:AbortSignal.timeout(12000)});if(r.ok&&r.headers.get('content-type')?.startsWith('image/'))return {blob:await r.blob(),credit:'Wikimedia Commons · '+i.extmetadata.LicenseShortName.value,source:i.descriptionurl};}catch{}
   }))).filter(Boolean);
  }catch{return [];}
 }
 function duration(d,end=d.parts.length){
  return d.parts.slice(0,end).reduce((sum,p)=>sum+(p.seconds||30),0);
 }
 function comparison(record){
  const type=f('compare').value,count=+f('scale').value;
  if(type==='off')return null;
  if(type==='custom'){
   const names=[f('blue').value.trim(),f('red').value.trim()],text=[f('blueinfo').value.trim(),f('redinfo').value.trim()],source=f('cite').value.trim();
   if([...names,...text].some(x=>!x)||!/^https?:\/\//i.test(source))throw Error('Nhập tên, nhận định của hai bên và liên kết nguồn trong phần so sánh.');
   return {kind:'custom',count,names,source,cards:[{label:f('place').value||'Opposing sides',text}]};
  }
  if(record.getty)return {kind:'getty',count,names:['UNION','CONFEDERACY'],source:'https://www.battlefields.org/learn/civil-war/battles/gettysburg',cards:[
    {label:'ESTIMATED FORCES ENGAGED',text:['Army of the Potomac','Army of Northern Virginia'],values:[93921,71699]},
    {label:'CAMPAIGN OBJECTIVES',text:['Protect Washington and Baltimore while confronting the invasion.','Carry the campaign into Pennsylvania and relieve pressure on Virginia.']},
    {label:'JULY 1   /   GETTYSBURG',text:['Union units fell back through town and regrouped on Cemetery Hill.','Confederate forces held the town by the end of the first day.']},
    {label:'JULY 2   /   THE HEIGHTS',text:['Union forces retained Little Round Top and the main ridge.','Confederate gains at the Peach Orchard came at a high cost.']},
    {label:'JULY 3   /   CEMETERY RIDGE',text:['The Union center held despite a brief breach.','The advance known as Pickett’s Charge ended in retreat.']},
    {label:'ESTIMATED CASUALTIES   /   NOT DEATHS',text:['Killed, wounded or missing','Killed, wounded or missing'],values:[23049,28063]},
    {label:'OUTCOME',text:['The Union victory ended the immediate threat to Pennsylvania.','The Army of Northern Virginia withdrew. The war continued for nearly two more years.']}
   ]};
  if(record.berlin)return {kind:'berlin',count,names:['WESTERN ALLIES','SOVIET UNION'],source:'https://history.state.gov/milestones/1945-1952/berlin-airlift',cards:[
   {label:'BERLIN   /   1948',text:['The Western Allies maintained a presence in their sectors of Berlin.','The Soviet Union controlled the surrounding occupation zone.']},
   {label:'JUNE 1948   /   ACCESS',text:['The United States and Britain began flying supplies to West Berlin.','Soviet authorities blocked surface access to West Berlin.']},
   {label:'WINTER   /   1948–49',text:['Weather and the demand for coal strained the airlift.','The blockade failed to force the Western Allies out of the city.']},
   {label:'MAY 1949   /   OUTCOME',text:['The airlift continued into September to build up reserves.','The Soviet Union lifted the blockade on May 12.']}
  ]};
  return null;
 }
 function sideReport(d){
  const s=d.sides;if(!s)return '';
  return [s.source,...(s.kind==='getty'?['Elevation • AWS Terrain Tiles · USGS · https://registry.opendata.aws/terrain-tiles/','Figures and positions are illustrative. Counts are estimates from American Battlefield Trust.']:[]),...s.cards.map(card=>card.label+'\n'+s.names.map((name,k)=>name+' — '+(card.values?card.values[k]+' · ':'')+card.text[k]).join('\n'))].join('\n');
 }
 function report(d){
  return [d.title,d.source,d.credit,sideReport(d),'Map · Natural Earth, current borders',...d.photos.map(x=>x.credit+' · '+x.source),'',...d.parts.map(p=>stamp(p.time)+'  '+p.heading+'\n'+p.text+'\n')].join('\n');
 }
 function summary(d){
  f('title').textContent=d.title;f('list').textContent=report(d);
  f('progress').value=d.done/d.parts.length*100;
  f('summary').textContent=[stamp(duration(d))+'  ·  '+d.res+'p  ·  '+d.parts.length*(d.pace||4)+' cảnh',d.done+' / '+d.parts.length+' đoạn đã lưu  ·  '+d.photos.length+' ảnh tư liệu',...(d.sides?[d.sides.names.join(' / ')+' · '+d.sides.cards.length+' đối chiếu']:[]),words(d.parts.map(p=>p.text).join(' ')).length+' từ  ·  '+d.voice+(d.voice==='local'?'':' · '+Math.round((d.speed||.86)*100)+'%'),...(d.warning?[d.warning]:[]),'Đã lọc trùng và trích mốc năm. Cần đối chiếu sự kiện, ảnh và bản quyền trước khi đăng.',d.source||'Kịch bản riêng'].join('\n');
 }
 function projectStage(d,step,err=false){
  const next=projects.map(p=>p.id!==d.id?p:{...p,steps:p.steps.map((v,i)=>i>=6?v:{...v,status:i<step?'done':i===step?(err?'review':'active'):'pending',progress:i<step?100:i===step?Math.floor(d.done*99/d.parts.length):0})});
  if(!save(next))throw Error('Không lưu được dự án.');
 }
 const korean=['In June nineteen fifty, war broke out on the Korean peninsula.','Families left home with whatever they could carry.','Some walked for days. Others waited for a train.','Three winters passed.','In July nineteen fifty three, an armistice stopped the fighting.','For many families, the separation lasted a lifetime.'];
 async function start(title){
  if(productionJob)return;
  stopSample();lock('doc');active=null;f('list').textContent=f('summary').textContent='';f('title').textContent=title;f('progress').value=0;
  f('canvas').getContext('2d').clearRect(0,0,640,360);
  const channelId=activeChannel,n=Number(f('min').value)*2;
  try{
   stage(0,'Đang tìm tài liệu…');const record=await research(title);check();
   stage(1,'Kiểm tra nguồn và trích năm…');const sides=comparison(record);
   const parts=record.korea?[{text:korean.join(' '),heading:'Families divided',years:['1950–1953'],time:0}]:record.getty&&n===1?[{text:'In July 1863, two armies met at Gettysburg. The Union brought about ninety four thousand men. The Confederacy brought about seventy two thousand. On the first day, Union forces fell back through town. On the second, they held Little Round Top. On the third, the Confederate advance at Cemetery Ridge failed. The invasion of Pennsylvania was over.',heading:'July 1–3 · Pennsylvania',years:['1863'],time:0}]:plan(record,n);
   stage(2,'Chuẩn bị lời dẫn…');
   const p=emptyProject(crypto.randomUUID(),record.title.slice(0,120),Math.ceil(n/2),'Tiếng Anh','');
   p.documentary=true;p.channelId=channelId;
   Object.assign(p.steps[0],{script:parts.map(x=>x.text).join('\n'),link:record.source,notes:record.credit,status:'done',progress:100});
   stage(3,'Đang chia cảnh…');
   const d={id:p.id,title:p.title,parts,pace:+f('pace').value,sides,scale:+f('scale').value,source:record.source,credit:record.credit,done:0,res:+f('res').value,korean:record.korea?korean:null,cast:f('cast').checked,speed:+f('speed').value,voice:f('voice').value,model:f('3d').checked,map:f('map').checked,sub:f('sub').checked,music:f('music').checked,yt:f('yt').checked};
   stage(4,'Chuẩn bị cảnh…');stage(5,'Đang tìm ảnh tư liệu có giấy phép…');d.photos=record.korea?[]:await photos(record);check();
   if(!record.korea&&!d.photos.length&&f('photo').checked)d.warning='Không tìm được ảnh đủ điều kiện. Dùng cảnh minh họa.';
   await access(p.id,d);
   if(!save([p,...projects])){await remove(p.id);throw Error('Không lưu được hồ sơ phim.');}
   active=d;summary(d);stage(6,'Đã soạn kịch bản. Xem các mốc và nguồn bên dưới.');
   if(f('mode').value==='auto')await run(d);
   else await preview(d);
  }catch(e){say(e.message);}finally{lock();buttons();}
 }
 async function preview(d){
  const m=await import('./film-render.mjs?v=10');const scene=await m.design(d);
  try{scene.draw(f('canvas'),0,1.5,'');}finally{scene.close();}
 }
 async function run(d){
  lock(d.id);
  try{
   const m=await import('./film-render.mjs?v=10');projectStage(d,2);
   const blob=await m.render(d,{stage,access,check,screen:f('canvas'),commit:async()=>{
    await access(d.id,d);summary(d);projectStage(d,4);
   }});
   check();stage(11,'Kiểm tra khả năng phát và thời lượng…');
   const v=document.createElement('video'),url=URL.createObjectURL(blob);
   try{
    await new Promise((ok,fail)=>{v.onloadedmetadata=ok;v.onerror=()=>fail(Error('Chrome không đọc được MP4.'));v.src=url;});
    if(v.videoHeight!==d.res||!Number.isFinite(v.duration)||Math.abs(v.duration-duration(d))>1)throw Error('QA không đạt về kích thước hoặc thời lượng.');
   }finally{URL.revokeObjectURL(url);}
   await studioProduction.save(d.id,blob);d.ready=true;await access(d.id,d);projectStage(d,6);
   stage(12,'Đã lưu MP4. Kiểm tra nội dung trước khi đăng.');if(d.yt)publish(d);
  }catch(e){projectStage(d,Math.min(5,d.done?4:2),true);say(e.message);}
  finally{lock();buttons();}
 }
 function publish(d){openStep(current(d.id),6);$('youtube-open').click();}
 function buttons(){
  f('actions').replaceChildren();const d=active;if(!d)return;
  if(!d.done)action('Áp dụng giọng và tốc độ đang chọn',async()=>{
   d.voice=f('voice').value;d.speed=Number(f('speed').value);
   await access(d.id,d);summary(d);say('Đã lưu giọng cho phim này. Bấm Dựng MP4 để bắt đầu.');
  });
  if(!d.done)action('Sửa lời dẫn từng đoạn',()=>{
   const panel=f('list');panel.parentElement.open=true;panel.replaceChildren();
   const fields=d.parts.map((p,i)=>{
    const label=el('label','',stamp(p.time)+' · '+p.heading),field=el('textarea');
    field.value=p.text;field.rows=4;label.append(field);panel.append(label);return field;
   });
   const btn=el('button','primary','Lưu lời dẫn');btn.type='button';panel.prepend(btn);
   f('actions').replaceChildren();action('Hủy sửa',()=>{summary(d);buttons();});
   btn.onclick=async()=>{
    try{
     const parts=fields.map((field,i)=>{
      const text=field.value.trim(),n=words(text).length;
      if(n<30||n>95){field.focus();throw Error('Đoạn '+(i+1)+' cần 30–95 từ cho mỗi đoạn.');}
      return {...d.parts[i],text,years:[...new Set(text.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)||[])],number:text.match(/\b[\d,]+(?:\.\d+)?\s+(?:tons?|tonnes?|days?|hours?|flights?|people|aircraft|planes?|months?|percent|million|thousand|years?)\b/i)?.[0]};
     });
     const script=parts.map(p=>p.text).join('\n');
     if(!save(projects.map(v=>v.id!==d.id?v:{...v,steps:v.steps.map((x,i)=>i?x:{...x,script})})))throw Error('Chưa lưu được kịch bản.');
     parts.forEach(p=>delete p.seconds);d.parts=parts;await access(d.id,d);summary(d);buttons();say('Đã lưu kịch bản.');
    }catch(e){say(e.message);}
   };
  });
  if(!d.ready)action(d.done?'Tiếp tục dựng':'Dựng MP4',()=>run(d),true);
  else{
   action('Xem bản dựng',()=>showRowPreview(current(d.id)),true);
   action('Tải MP4',async()=>download(await studioProduction.read(d.id),'film.mp4'));
   action('Phụ đề SRT',async()=>{
    const time=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');
    const rows=[];
    for(let i=0;i<d.parts.length;i++){
     const part=await access(d.id+':'+i);
     part.captions.forEach(({start,text},j)=>text&&rows.push((rows.length+1)+'\n'+time(duration(d,i)+start)+' --> '+time(duration(d,i)+(part.captions[j+1]?.start??part.seconds??30))+'\n'+text+'\n'));
    }
    download(new Blob([rows.join('\n')],{type:'text/plain'}),'film.srt');
   });
   action('Lên lịch YouTube',()=>publish(d));
  }
  action('Xem các cảnh',async()=>{
   const m=await import('./film-render.mjs?v=10');
   const scene=await m.design({...d,res:720});
   try{
    if(active!==d||productionJob)return;
    const panel=f('list');panel.parentElement.open=true;panel.replaceChildren();
    const grid=el('div','film-board');panel.append(grid);
    const names={...Object.fromEntries(['Chân dung','Hành lý','Sân ga','Mùa đông','Lá thư','Chia tay'].map((s,i)=>['cast-'+i,s])),wide:'Toàn cảnh',orbit:'Máy quay vòng',track:'Bám theo đoàn',top:'Từ trên cao',column:'Đội hình cột',hold:'Góc thấp',split:'Hai nhóm',withdraw:'Lùi xa',fan:'Góc chéo',photo:'Tư liệu',compare:'Hai phía',quote:'Lời dẫn',timeline:'Mốc thời gian',number:'Số liệu',map:'Bản đồ',air:'Trên không',flight:'Bay qua',walk:'Đi bộ',carry:'Chuyển hàng',lorry:'Xe tải',sky:'Góc rộng'};
    const pace=d.pace||4;
    for(const [j,shot] of scene.order.entries()){
     const button=el('button','quiet',stamp(Math.floor(duration(d,Math.floor(j/pace))+(j%pace)*(d.parts[Math.floor(j/pace)].seconds||30)/pace))+' · '+names[shot.type]);
     if(shot.card)button.title=shot.card.label;
     button.type='button';button.onclick=async()=>{
      if(productionJob||active!==d)return;
      const view=await m.design({...d,res:720});
      try{if(active===d&&!productionJob)view.draw(f('canvas'),Math.floor(j/pace),(j%pace+.5)*30/pace,'');}
      finally{view.close();}
     };
     grid.append(button);
    }
    panel.append(el('p','',report(d)));
   }finally{scene.close();}
  });
  action('Kịch bản và nguồn',()=>download(new Blob([report(d)],{type:'text/plain'}),'sources.txt'));
  action('Ảnh bìa',async()=>{const m=await import('./film-render.mjs?v=10');download(await m.cover(d),'thumbnail.jpg');});
  if(d.sides&&d.sides.kind!=='berlin'){
   if(d.ready)action('Gói phim và nguồn',async()=>{
    const {ZipWriter,BlobReader,BlobWriter}=await import('./vendor/zip-native-2.25.1.mjs');
    const writer=new ZipWriter(new BlobWriter('application/zip'),{level:0,useWebWorkers:false});
    await writer.add('film.mp4',new BlobReader(await studioProduction.read(d.id)));
    await writer.add('sources.txt',new BlobReader(new Blob([report(d)])));
    download(await writer.close(),'film.zip');
   });
  }else action('Gói dựng trên máy',async()=>{lock(d.id);
   try{
    const m=await import('./film-render.mjs?v=10');
    download(await m.bundle(d,report(d),{stage,check}),'studio.zip');
    say('Đã xuất gói. Giải nén và xem README.txt để chạy Blender và FFmpeg.');
   }finally{lock();buttons();}});
 }
 async function open(id){
  if(productionJob)return notify('Đợi lượt dựng hiện tại hoặc tạm dừng.');
  const d=await access(id);if(!d)return notify('Không có dữ liệu phim dài trên trình duyệt này.');
  active=d;$('topic-format').value='film';topicWorkflowControls();$('topic-input').value=d.title;
  f('work').hidden=false;f('stop').hidden=true;summary(d);buttons();f('work').scrollIntoView();
  stage(d.ready?12:d.done?10:6,d.ready?'Đã dựng xong.':'Có thể tiếp tục từ đoạn đã lưu.');
  try{await preview(d);}catch(e){say(e.message);}
 }
 const remove=id=>access(id,null);
 f('stages').replaceChildren(...stages.map(x=>el('li','',x)));
 f('compare').onchange=()=>{f('factions').hidden=f('compare').value!=='custom';};
 f('getty').onclick=()=>{f('demo').click();$('topic-input').value='Battle of Gettysburg';f('3d').checked=true;};
 f('demo').onclick=()=>{f('compare').value='auto';f('compare').onchange();$('topic-input').value='The Berlin Airlift';f('text').value='';f('source').value='';f('files').value='';};
  f('min').querySelectorAll('option').forEach(o=>{if(o.value!=='0.5'){const n=o.value;o.value=n;o.textContent=n+' phút';}});
 f('stop').onclick=()=>{stop=true;say('Đang dừng…');};
 const sample=f('sample');
 function stopSample(){
  sample.pause();sample.hidden=true;
  const local=f('voice').value==='local';f('speed').disabled=local;f('listen').disabled=local;
  f('listen-note').textContent=local?'eSpeak dùng tốc độ riêng. Chọn giọng Kokoro để nghe thử.':'Lời dẫn dài sẽ tự tăng thời lượng phim để giữ nhịp đọc.';
 }
 f('voice').onchange=f('speed').onchange=stopSample;
 f('listen').onclick=async()=>{
  const voice=f('voice').value==='kokoro'?'af_heart':f('voice').value;
  sample.src='documentary/'+voice+Math.round(100*Number(f('speed').value))+'.mp3';
  sample.hidden=false;
  try{await sample.play()}catch{f('listen-note').textContent='Chưa phát được mẫu giọng. Hãy thử lại.'}
 };
 f('korea').onclick=()=>{f('demo').click();$('topic-input').value='The Korean War';f('min').value='0.5';f('res').value='720';f('pace').value='6';f('3d').checked=f('cast').checked=true;f('voice').value='am_michael';f('speed').value='0.86';f('mode').value='auto';stopSample();};
 if(location.hash==='#trieu-tien'){$('topic-format').value='film';topicWorkflowControls();f('korea').click();f('options').scrollIntoView();}
 if(location.hash==='#hai-phia'){$('topic-format').value='film';topicWorkflowControls();f('getty').click();f('min').value='0.5';f('res').value='720';f('options').scrollIntoView();}
 if(location.hash==='#phim-dai'){$('topic-format').value='film';topicWorkflowControls();f('demo').click();f('options').scrollIntoView();}
 async function description(id){
  const d=await access(id);if(!d)return '';
  return [d.title,'Illustrated history · 3D scenes are reconstructions.',...d.parts.filter((p,i)=>!i||p.heading!==d.parts[i-1].heading).map(p=>stamp(p.time)+' '+p.heading),'','Sources and credits',d.source,d.credit,d.sides?.source||'',d.sides?.kind==='getty'?'AWS Terrain Tiles / USGS · positions illustrative':'','Natural Earth · present-day borders',...d.photos.filter(p=>p.source.startsWith('https:')).map(p=>p.credit+' · '+p.source)].join('\n').slice(0,5000);
 }
 return {start,open,remove,description};
})();
