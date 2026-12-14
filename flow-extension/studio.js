(()=>{
 const get=id=>document.getElementById(id);
 const row=get('inbox-receive')?.querySelector('.inbox-actions');
 if(!row)return;
 const btn=document.createElement('button'),note=document.createElement('p');
 btn.type='button';btn.className='primary';btn.textContent='Tạo ảnh trong Flow · 0.4';
 note.setAttribute('role','status');row.prepend(btn);row.after(note);
 const prompts=()=>Array.from(get('inbox-scenes').querySelectorAll('textarea'),t=>t.value);
 let busy=false;
 const resume=document.createElement('button'),pickFirst=document.createElement('input');
 resume.type='button';resume.className='secondary';resume.textContent='Dùng ảnh 01 và chạy từ cảnh 2';
 pickFirst.type='file';pickFirst.accept='.jpg,.jpeg,.png,.webp';pickFirst.hidden=true;
 row.append(resume,pickFirst);
 resume.onclick=e=>{if(e.isTrusted&&!busy){pickFirst.value='';pickFirst.click();}};
 pickFirst.onchange=()=>{const f=pickFirst.files[0];if(f&&f.size&&f.size<=24*1024*1024&&/\.(png|jpe?g|webp)$/i.test(f.name))void batch(f);};
 const run=get('topic-run');
 const label=()=>{btn.textContent='Tạo '+prompts().length+' ảnh trong Flow · 0.4';};
 new MutationObserver(label).observe(get('inbox-scenes'),{childList:true});label();
 run.dataset.flowAuto='yes';
 document.dispatchEvent(new Event('flow-extension-ready'));
 let request;
 run.addEventListener('click',e=>{
   request=null;
   if(e.isTrusted&&!busy&&!run.disabled&&get('topic-format').value==='flow'&&get('topic-input').value.trim())
     request={count:Number(get('inbox-count').value),old:get('inbox-scenes').firstElementChild};
 });
 document.addEventListener('flow-prepared',()=>{
   const r=request;request=null;
   if(r&&r.count===prompts().length&&r.old!==get('inbox-scenes').firstElementChild&&!get('inbox').hidden&&!get('inbox-receive').hidden)void batch();
 });
 btn.onclick=e=>e.isTrusted&&batch();
 async function batch(saved){
   if(busy)return;
   const cards=prompts(),root=get('inbox-scenes').firstElementChild,total=cards.length;
   if(total<3||total>12||cards.some(x=>!x.trim()))return;
   const missing=[];
   note.replaceChildren();
   const id=crypto.randomUUID(),dt=new DataTransfer();
   const first=saved?1:0;
   if(saved)dt.items.add(new File([saved],'01.'+saved.name.split('.').pop(),{type:saved.type}));
   const check=()=>{
     if(get('inbox').hidden||get('inbox-receive').hidden||get('inbox-scenes').firstElementChild!==root||JSON.stringify(cards)!==JSON.stringify(prompts()))throw Error('Tập đã thay đổi. Đã dừng.');
   };
   const send=async(action,data={})=>{
     const r=await chrome.runtime.sendMessage({action,id,...data});
     if(!r||r.error)throw Error(r?.error||'Flow chưa trả lời. Hãy tải lại hai tab.');
     return r;
   };
   busy=resume.disabled=btn.disabled=true;
   let started=false;
   try {
     await send('start');started=true;
     for(let index=first;index<total;index++){
       check();
       note.textContent='Đang tạo ảnh '+(index+1)+'/'+total+' trong Flow…';
       await send('submit',{index,total,first,prompt:cards[index],ratio:get('inbox-aspect').value==='portrait'?'9:16':'16:9'});
       const until=Date.now()+300000;
       let image;
       while(Date.now()<until){

         check();
         const result=await send('poll',{index});
         if(result.missing){missing.push(index+1);break;}
         image=result.image;
         if(image)break;
       }
       if(missing.includes(index+1))continue;
       if(!image)throw Error('Hết thời gian chờ ảnh cảnh '+(index+1)+'. Kiểm tra kết quả trong Flow trước khi chạy lại.');
       const raw=atob(image.split(',')[1]);
       dt.items.add(new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],String(index+1).padStart(2,'0')+'.png',{type:'image/png'}));
     }
     check();
     if(missing.length){
       note.textContent='Flow đã hiện '+total+' ảnh. Chrome không đọc được cảnh '+missing.join(', ')+'. Tải các cảnh thiếu theo thứ tự rồi chọn tại đây để ghép với '+dt.files.length+' ảnh đã nhận. ';
       const pick=document.createElement('input');pick.type='file';pick.multiple=true;pick.accept='.png,.jpg,.jpeg,.webp';
       pick.onchange=()=>{
         if(pick.files.length!==missing.length){pick.value='';pick.title='Chọn đủ '+missing.length+' ảnh';return;}
         check();
         Array.from(pick.files).forEach((file,i)=>dt.items.add(new File([file],String(missing[i]).padStart(2,'0')+'.'+file.name.split('.').pop(),{type:file.type})));
         get('inbox-input').files=dt.files;
         get('inbox-input').dispatchEvent(new Event('change',{bubbles:true}));
         note.replaceChildren();
       };
       note.append(pick);return;
     }
     get('inbox-input').files=dt.files;
     get('inbox-input').dispatchEvent(new Event('change',{bubbles:true}));
     note.textContent='Đã chuyển đủ '+total+' ảnh.';
   } catch(err) {
     note.textContent=err.message+' Nếu đã có ảnh trong Flow, hãy kiểm tra trước khi chạy lại.';
   } finally {
     if(started)await send('finish').catch(()=>{});
     busy=resume.disabled=btn.disabled=false;
   }
 };
})();
