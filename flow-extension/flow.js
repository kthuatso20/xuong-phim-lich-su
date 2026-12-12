(()=>{
 const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const all=q=>Array.from(document.querySelectorAll(q)).filter(visible);
 const label=b=>[b.getAttribute('aria-label'),b.title,b.innerText].filter(Boolean).join(' ').trim();
 const source=img=>img.currentSrc||img.src;
 const images=()=>all('img').filter(img=>img.complete&&img.naturalWidth>=384&&img.naturalHeight>=384&&source(img));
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
 let job;
 function ensure(){
   if(!location.pathname.replace(/\/$/,'').endsWith('/project/ef9a5bef-a55c-4305-bfb3-07db0158d23e'))throw Error('Sai dự án.');
   if(all('[role="dialog"],dialog[open]').length)throw Error('Đang có hộp thoại trong Flow. Vui lòng kiểm tra.');
 }
 async function handle(m){
   ensure();
   if(m.action==='ready')return {ok:all('textarea,[contenteditable="true"]').length>0};
   if(m.action==='submit'){
     if(m.index===0){
       if(job?.pending&&Date.now()-job.start<310000)throw Error('Flow còn đang xử lý một lượt trước.');
       if(!Number.isInteger(m.total)||m.total<3||m.total>12)throw Error('Số cảnh không hợp lệ.');
       job={total:m.total,id:m.id,next:0,seen:new Set(),pending:false};
     }
     if(!job||job.id!==m.id||job.next!==m.index||job.pending||m.index>=job.total)throw Error('Sai thứ tự cảnh.');
     const controls=all('button,[role="combobox"],[role="tab"][aria-selected="true"]').map(label).join(' ');
     if(!/nano banana|\bimages?\b|hình ảnh|tạo ảnh/i.test(controls)||/\b[1-9]\d*\s*(?:AI )?(?:credits?|tín dụng)\b/i.test(controls))throw Error('Không xác nhận được chế độ ảnh miễn phí. Chưa gửi prompt.');
     const fields=all('textarea,[contenteditable="true"]').filter(el=>!el.disabled&&!el.readOnly&&!el.parentElement?.closest?.('[contenteditable="true"]'));
     if(fields.length!==1)throw Error('Không xác định được ô nhập trong Flow.');
     const field=fields[0], read=()=>clean(field.value??field.innerText);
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
     for(let n=0;n<18;n++){
       await new Promise(resolve=>setTimeout(resolve,250));
       ensure();
       if(field.isConnected===false)throw Error('Ô nhập đã thay đổi. Kiểm tra Flow trước khi chạy lại.');
       if(read()===prompt && (button=sendButton(field)))break;
     }
     if(read()!==prompt)throw Error('Flow chưa tiếp nhận đúng prompt.');
     for(const img of all('img'))job.seen.add(source(img));
     Object.assign(job,{pending:true,previous:prompt,start:Date.now(),candidate:''});
     if(button){
       button.click();
       await new Promise(resolve=>setTimeout(resolve,2200));
     }
     if(!button || (read()===prompt && field.isConnected && !button.disabled && button.getAttribute('aria-disabled')!=='true' && !images().some(i=>!job.seen.has(source(i))))) {
       hint('Cảnh '+(m.index+1)+'/'+job.total+' · Nếu Flow chưa bắt đầu tạo, bấm mũi tên trắng bên phải ô nhập một lần. Tiện ích đang chờ ảnh, không bấm chạy lại.');
     }
     return {ok:true};
   }
   if(m.action!=='poll'||job?.id!==m.id||!job.pending||m.index!==job.next)throw Error('Không còn lượt tạo đang chờ.');
   const fresh=[...new Map(images().filter(i=>!job.seen.has(source(i))).map(i=>[source(i),i])).values()];
   if(!fresh.length)return {wait:true};
   if(fresh.length>1){
     const set=fresh.map(source).sort().join('\n');
     if(job.candidate!==set){job.candidate=set;return {wait:true};}
     fresh.forEach(img=>job.seen.add(source(img)));
     job.pending=false;job.next++;
     return {missing:true};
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
   job.seen.add(url);job.pending=false;job.next++;
   return image?{image}:{missing:true};
 }
 chrome.runtime.onMessage.addListener((m,sender,reply)=>{
   if(sender.id!==chrome.runtime.id)return;
   handle(m).then(reply,e=>reply({error:e.message}));return true;
 });
})();
