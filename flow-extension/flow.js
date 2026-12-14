(()=>{
 const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const all=q=>Array.from(document.querySelectorAll(q)).filter(visible);
 const label=b=>[b.getAttribute('aria-label'),b.title,b.innerText].filter(Boolean).join(' ').trim();
 const source=img=>img.currentSrc||img.src;
 const images=()=>all('img').filter(img=>img.complete&&Math.min(img.naturalWidth,img.naturalHeight)>=110&&Math.max(img.naturalWidth,img.naturalHeight)>=220&&source(img));
 const clean=s=>(s||'').replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\s+/g,' ').trim();
 function sendButton(field){
   // Only consider actions in the nearest composer, never a gallery or top-bar button.
   let box=field.parentElement;
   for(let level=0;box&&level<9&&box!==document.body;level++,box=box.parentElement){
     const bounds=box.getBoundingClientRect(),input=field.getBoundingClientRect();
     if(bounds.width>Math.max(input.width+175,input.width*1.6)||bounds.height>input.height+255)break;
     const buttons=[...box.querySelectorAll('button,[role="button"]')].filter(b=>{
       if(!visible(b)||b.disabled||b.getAttribute('aria-disabled')==='true'||b.contains(field))return false;
       const r=b.getBoundingClientRect();
       return r.left+r.width/2>=input.left+input.width*.55 && r.top+r.height/2>=input.top && r.right<=bounds.right+2;
     });
     const known=buttons.filter(b=>{
       const name=clean([label(b),b.getAttribute('data-testid'),b.querySelector('svg title')?.textContent,
         b.querySelector('i, .material-symbols-outlined')?.textContent].filter(Boolean).join(' '));
       return !/video|purchase|upgrade|buy|mua|download|close|cancel|delete|remove/i.test(name)
         && (/(?:^|\s)(?:send(?: message| prompt)?|submit|generate(?: image)?|create(?: image)?|gửi(?: tin nhắn| yêu cầu)?|tạo(?: ảnh| hình ảnh)?|arrow_forward(?:_ios)?|arrow_upward|→|↑)(?:$|\s|\()/i.test(name)
         || /^(send|submit|generate)[-_]button$/i.test(name) || b.getAttribute('type')==='submit');
     });
     if(known.length)return known.length===1?known[0]:null;
     const icons=buttons.filter(b=>{
       const r=b.getBoundingClientRect();
       return !clean(label(b))&&b.querySelector('svg')&&r.width>=24&&r.width<=64&&
         Math.abs(r.width-r.height)<6&&bounds.right-r.right<32&&bounds.bottom-r.bottom<32&&
         r.top>=input.bottom-12&&/rgb\(2[45]\d, 2[45]\d, 2[45]\d\)/.test(getComputedStyle(b).backgroundColor);
     });
     if(icons.length)return icons.length===1?icons[0]:null;
   }
   return null;
 }
 function hint(text){
   const tip=document.createElement('div');
   tip.textContent=text;
   tip.style.cssText='position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#07584e;color:white;font:15px system-ui;padding:14px;border-radius:10px;pointer-events:none;max-width:520px';
   document.body.append(tip);setTimeout(()=>tip.remove(),12000);
 }
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const editors=()=>all('textarea,[contenteditable="true"]').filter(el=>!el.disabled&&!el.readOnly&&!el.parentElement?.closest?.('[contenteditable="true"]'));
 const progress=()=>all('[role="progressbar"],[aria-busy="true"],progress').filter(el=>el.getAttribute('aria-valuenow')!=='100'&&el.getAttribute('aria-valuenow')!=='0');
 const stopping=()=>all('button').some(b=>/^(stop generating|stop generation|dừng tạo|dừng tạo ảnh|cancel generation)$/i.test(clean(label(b))));
 const surfaces=()=>all('canvas,[style*="background-image"]').filter(el=>{
   const r=el.getBoundingClientRect();
   return r.width>=110&&r.height>=110&&Math.max(r.width,r.height)>=220;
 });
 const surfaceKey=el=>el.style?.backgroundImage||el;
 let job,banner;
 function status(msg){
   if(!document.body)return;
   if(!banner){
     banner=document.createElement('div');
     banner.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#07584e;color:white;font:14px system-ui;padding:10px 16px;border-radius:10px;pointer-events:none;max-width:540px';
     document.body.append(banner);
   }
   banner.textContent='Xưởng phim 0.4 · '+msg;
 }
 const counter=()=> 'Cảnh '+(job.next+1)+'/'+job.total+' · ';
 function complete(image){
   status(counter()+(image?'Đã nhận ảnh':'Đã kết thúc lượt, cần bổ sung ảnh khi dựng'));
   job.pending=false;job.next++;
   if(job.next===job.total){const last=banner;setTimeout(()=>{if(last&&last===banner&&!job?.pending){last.remove();banner=null;}},7000);}
   return image?{image}:{missing:true};
 }
 function busy(){
   const active=stopping()||progress().some(el=>!job.oldProgress.has(el));
   if(active){job.wasBusy=true;job.idle=0;}
   else if(job.wasBusy)job.idle++;
   return active;
 }
 function ensure(){
   if(!location.pathname.replace(/\/$/,'').endsWith('/project/ef9a5bef-a55c-4305-bfb3-07db0158d23e'))throw Error('Sai dự án.');
   if(all('[role="dialog"],dialog[open]').length)throw Error('Đang có hộp thoại trong Flow. Vui lòng kiểm tra.');
 }
 async function handle(m){
   ensure();
   if(m.action==='ready')return {ok:all('textarea,[contenteditable="true"]').length>0};
   if(m.action==='submit'){
     if(m.index===(m.first||0)){
       if(job?.id===m.id&&job.previous)throw Error('Đã bắt đầu lượt này.');
       if(job?.pending&&Date.now()-job.start<310000)throw Error('Flow còn đang xử lý một lượt trước.');
       if(!Number.isInteger(m.index)||m.index<0||m.index>=m.total||!Number.isInteger(m.total)||m.total<3||m.total>12)throw Error('Số cảnh không hợp lệ.');
       job={total:m.total,id:m.id,next:m.index,seen:new Set(),pending:false};
     }
     if(!job||job.id!==m.id||job.next!==m.index||job.pending||m.index>=job.total)throw Error('Sai thứ tự cảnh.');
     status(counter()+'Đang đợi ô nhập sẵn sàng');
     let field;
     for(let t=0;t<60;t++){
       ensure();
       const fields=editors(),preferred=fields.filter(el=>el===job.field||el.getAttribute('role')==='textbox'||el.getAttribute('data-slate-editor')==='true');
       field=fields.includes(job.field)?job.field:fields.length===1?fields[0]:preferred.length===1?preferred[0]:null;
       if(field&&!stopping())break;
       field=null;
       await sleep(300);
     }
     if(!field)throw Error('Flow chưa mở lại được ô nhập. Kiểm tra hộp thoại hoặc ô prompt.');
     const controls=all('button,[role="combobox"],[role="tab"][aria-selected="true"]').map(label).join(' ');
     if(/\b[1-9]\d*\s*(?:AI )?(?:credits?|tín dụng)\b/i.test(controls)||(!/nano banana|\bimages?\b|hình ảnh|tạo ảnh/i.test(controls)&&!job.imageMode))throw Error('Kiểm tra chế độ ảnh và chi phí trong Flow.');
     if(all('[aria-selected="true"],[aria-pressed="true"]').some(b=>/^(video|tạo video)$/i.test(clean(label(b)))))throw Error('Flow đang chọn video.');
     job.imageMode=true;job.field=field;
     const read=()=>clean(field.value??field.innerText);
     const prompt=clean(m.prompt);
     if(job.previous && read()===job.previous && read()!==prompt){
       field.focus();
       if(field.tagName==='TEXTAREA'){
         Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'');
         field.dispatchEvent(new Event('input',{bubbles:true}));
       }else {document.execCommand('selectAll');document.execCommand('delete');}
     }
     if(read() && read()!==prompt)throw Error('Ô prompt đang có nội dung khác. Không ghi đè.');
     if(!read()){
       field.focus();
       if(field.tagName==='TEXTAREA'){
         Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,m.prompt);
         field.dispatchEvent(new Event('input',{bubbles:true}));
       }else document.execCommand('insertText',false,m.prompt);
     }
     let button;
     for(let n=0;n<60;n++){
       await new Promise(resolve=>setTimeout(resolve,250));
       ensure();
       if(field.isConnected===false)throw Error('Ô nhập đã thay đổi. Kiểm tra Flow trước khi chạy lại.');
       if(read()===prompt && (button=sendButton(field)))break;
     }
     if(read()!==prompt)throw Error('Flow chưa tiếp nhận đúng prompt.');
     if(!button)throw Error('Chưa thấy nút gửi khả dụng trong Flow.');
     for(const img of images())job.seen.add(source(img));
     Object.assign(job,{wasBusy:false,idle:0,oldProgress:new Set(progress()),surfaces:new Set(surfaces().map(surfaceKey))});
     status(counter()+'Đã gửi, chờ Flow tạo ảnh');
     Object.assign(job,{pending:true,previous:prompt,start:Date.now(),candidate:''});
     if(button){
       button.click();
       for(let n=0;n<5;n++){await sleep(400);busy();}
     }
     if(!button || (read()===prompt && field.isConnected && !button.disabled && button.getAttribute('aria-disabled')!=='true' && !images().some(i=>!job.seen.has(source(i))))) {
       hint('Cảnh '+(m.index+1)+'/'+job.total+' · Nếu Flow chưa bắt đầu tạo, bấm mũi tên trắng bên phải ô nhập một lần. Tiện ích đang chờ ảnh, không bấm chạy lại.');
     }
     return {ok:true};
   }
   if(m.action!=='poll'||job?.id!==m.id||!job.pending||m.index!==job.next)throw Error('Không còn lượt tạo đang chờ.');
   await sleep(1750);
   ensure();
   const elapsed=Math.floor((Date.now()-job.start)/1000);
   const failure=all('[role="alert"]').find(el=>/failed|error|quota|try again|thất bại|đã xảy ra lỗi|hết lượt|không thể tạo/i.test(el.innerText));
   if(failure)throw Error('Flow báo lỗi. '+clean(failure.innerText).slice(0,150));
   if(busy()){status(counter()+'Flow đang xử lý · '+elapsed+' giây');return {wait:true};}
   const fresh=[...new Map(images().filter(i=>!job.seen.has(source(i))).map(i=>[source(i),i])).values()];
   if(!fresh.length){
     const surface=surfaces().find(el=>!job.surfaces.has(surfaceKey(el)));
     if(surface&&job.candidate===surfaceKey(surface)){
       try{if(surface.tagName==='CANVAS'&&surface.width&&surface.height)return complete(surface.toDataURL('image/png'));}catch{}
       return complete();
     }
     if(surface)job.candidate=surfaceKey(surface);
     if(job.wasBusy&&job.idle>=6&&elapsed>=12&&editors().length&&!clean(job.field.value??job.field.innerText))return complete();
     status(counter()+'Chờ kết quả · '+elapsed+' giây · '+images().length+' ảnh hiển thị');
     return {wait:true};
   }
   if(fresh.length>1){
     const set=fresh.map(source).sort().join('\n');
     if(job.candidate!==set){job.candidate=set;return {wait:true};}
     fresh.forEach(img=>job.seen.add(source(img)));
     return complete();
   }
   const img=fresh[0];
   if(job.candidate!==source(img)){job.candidate=source(img);return {wait:true};}
   const url=source(img);
   const encode=picture=>{
     if(picture.naturalWidth*picture.naturalHeight>16000000)return null;
     const canvas=document.createElement('canvas');
     canvas.width=picture.naturalWidth;canvas.height=picture.naturalHeight;
     canvas.getContext('2d').drawImage(picture,0,0);
     return canvas.toDataURL('image/png');
   };
   let image;
   try{image=encode(img);}catch{
     try{
       const copy=new Image();copy.crossOrigin='anonymous';copy.src=url;
       await Promise.race([copy.decode(),new Promise((_,reject)=>setTimeout(reject,10000))]);
       image=encode(copy);
     }catch{}
   }
   job.seen.add(url);return complete(image);
 }
 chrome.runtime.onMessage.addListener((m,sender,reply)=>{
   if(sender.id!==chrome.runtime.id)return;
   handle(m).then(reply,e=>{const msg=(job?counter():'')+e.message;status(msg);reply({error:msg});});return true;
 });
})();
