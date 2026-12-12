(()=>{
 const get=id=>document.getElementById(id);
 const row=get('inbox-receive')?.querySelector('.inbox-actions');
 if(!row)return;
 const btn=document.createElement('button'),note=document.createElement('p');
 btn.type='button';btn.className='primary';btn.textContent='Chạy 3 ảnh trong Flow · 0.2';
 note.setAttribute('role','status');row.prepend(btn);row.after(note);
 const prompts=()=>Array.from(get('inbox-scenes').querySelectorAll('textarea'),t=>t.value);
 let busy=false;
 btn.onclick=async e=>{
   if(!e.isTrusted||busy)return;
   const cards=prompts(),root=get('inbox-scenes').firstElementChild;
   if(cards.length!==3||cards.some(x=>!x.trim()))return;
   if(!confirm('Gửi 3 mô tả của tập “'+get('inbox-title').textContent+'” sang Google Flow? Chỉ tiếp tục nếu không theo dõi thư mục và không chạy tác vụ khác.'))return;
   const id=crypto.randomUUID(),dt=new DataTransfer();
   const check=()=>{
     if(get('inbox').hidden||get('inbox-receive').hidden||get('inbox-scenes').firstElementChild!==root||JSON.stringify(cards)!==JSON.stringify(prompts()))throw Error('Tập đã thay đổi. Đã dừng.');
   };
   const send=async(action,data={})=>{
     const r=await chrome.runtime.sendMessage({action,id,...data});
     if(!r||r.error)throw Error(r?.error||'Flow chưa trả lời. Hãy tải lại hai tab.');
     return r;
   };
   busy=btn.disabled=true;
   let started=false;
   try {
     await send('start');started=true;
     for(let index=0;index<3;index++){
       check();
       note.textContent='Đang tạo ảnh '+(index+1)+'/3 trong Flow…';
       await send('submit',{index,prompt:cards[index],ratio:get('inbox-aspect').value==='portrait'?'9:16':'16:9'});
       const until=Date.now()+180000;
       let image;
       while(Date.now()<until){
         await new Promise(r=>setTimeout(r,2500));
         check();
         image=(await send('poll',{index})).image;
         if(image)break;
       }
       if(!image)throw Error('Hết thời gian chờ ảnh. Kiểm tra kết quả trong Flow trước khi chạy lại.');
       const raw=atob(image.split(',')[1]);
       dt.items.add(new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],'0'+(index+1)+'.png',{type:'image/png'}));
     }
     check();
     get('inbox-input').files=dt.files;
     get('inbox-input').dispatchEvent(new Event('change',{bubbles:true}));
     note.textContent='Đã chuyển đủ 3 ảnh.';
   } catch(err) {
     note.textContent=err.message+' Nếu đã có ảnh trong Flow, hãy kiểm tra trước khi chạy lại.';
   } finally {
     if(started)await send('finish').catch(()=>{});
     busy=btn.disabled=false;
   }
 };
})();
