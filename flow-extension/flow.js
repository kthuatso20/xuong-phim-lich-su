(()=>{
 const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const all=q=>Array.from(document.querySelectorAll(q)).filter(visible);
 const label=b=>[b.getAttribute('aria-label'),b.title,b.innerText].filter(Boolean).join(' ').trim();
 const source=img=>img.currentSrc||img.src;
 const images=()=>all('img').filter(img=>img.complete&&img.naturalWidth>=384&&img.naturalHeight>=384&&source(img));
 let job;
 function ensure(){
   if(!location.pathname.replace(/\/$/,'').endsWith('/project/ef9a5bef-a55c-4305-bfb3-07db0158d23e'))throw Error('Sai dự án.');
   if(all('[role="dialog"],dialog[open]').length)throw Error('Đang có hộp thoại trong Flow. Vui lòng kiểm tra.');
 }
 async function handle(m){
   ensure();
   if(m.action==='submit'){
     if(m.index===0){
       if(job?.pending&&Date.now()-job.start<190000)throw Error('Flow còn đang xử lý một lượt trước.');
       if(!confirm('Kiểm tra Flow trước khi chạy. Chọn Image / Hình ảnh, đúng tỷ lệ '+m.ratio+', x1, miễn phí 0 credit. Dừng các lượt tạo khác. Chỉ bấm OK nếu đã kiểm tra và đồng ý gửi 3 lượt tự động.'))throw Error('Đã hủy.');
       job={id:m.id,next:0,seen:new Set(),pending:false};
     }
     if(!job||job.id!==m.id||job.next!==m.index||job.pending||m.index>2)throw Error('Sai thứ tự cảnh.');
     const controls=all('button,[role="combobox"],[role="tab"][aria-selected="true"]').map(label).join(' ');
     if(!/nano banana|\bimages?\b|hình ảnh|tạo ảnh/i.test(controls)||/\b[1-9]\d*\s*(?:AI )?(?:credits?|tín dụng)\b/i.test(controls))throw Error('Không xác nhận được chế độ ảnh miễn phí. Chưa gửi prompt.');
     const fields=all('textarea,[contenteditable="true"]').filter(el=>!el.disabled&&!el.readOnly);
     if(fields.length!==1)throw Error('Không xác định được ô nhập trong Flow.');
     const field=fields[0], read=()=>(field.value??field.innerText).replace(/\s+/g,' ').trim();
     if(read())throw Error('Ô prompt đang có nội dung. Không ghi đè.');
     field.focus();
     if(field.tagName==='TEXTAREA'){
       Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,m.prompt);
       field.dispatchEvent(new Event('input',{bubbles:true}));
     }else document.execCommand('insertText',false,m.prompt);
     await new Promise(resolve=>setTimeout(resolve,800));
     ensure();
     if(read()!==m.prompt.replace(/\s+/g,' ').trim())throw Error('Flow chưa tiếp nhận đúng prompt.');
     const buttons=all('button').filter(b=>!b.disabled&&b.getAttribute('aria-disabled')!=='true'&&/^(?:(?:arrow_forward|send|generate|create|tạo|tạo ảnh|gửi|generate image|create image)\s*)+$/i.test(label(b)));
     if(buttons.length!==1)throw Error('Không xác định được nút tạo ảnh. Đã dừng trước khi gửi.');
     for(const img of all('img'))job.seen.add(source(img));
     Object.assign(job,{pending:true,start:Date.now(),candidate:''});
     buttons[0].click();
     return {ok:true};
   }
   if(m.action!=='poll'||job?.id!==m.id||!job.pending||m.index!==job.next)throw Error('Không còn lượt tạo đang chờ.');
   const fresh=images().filter(i=>!job.seen.has(source(i)));
   if(!fresh.length)return {wait:true};
   if(fresh.length!==1)throw Error('Có nhiều ảnh mới, không thể xác định đúng cảnh.');
   const img=fresh[0];
   if(job.candidate!==source(img)){job.candidate=source(img);return {wait:true};}
   const canvas=document.createElement('canvas');
   canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
   if(canvas.width*canvas.height>16000000)throw Error('Ảnh quá lớn để chuyển trực tiếp.');
   canvas.getContext('2d').drawImage(img,0,0);
   let image;
   try{image=canvas.toDataURL('image/png');}catch{throw Error('Trình duyệt không cho đọc ảnh này. Hãy tải ảnh thủ công từ Flow.');}
   job.seen.add(source(img));job.pending=false;job.next++;
   return {image};
 }
 chrome.runtime.onMessage.addListener((m,sender,reply)=>{
   if(sender.id!==chrome.runtime.id)return;
   handle(m).then(reply,e=>reply({error:e.message}));return true;
 });
})();
