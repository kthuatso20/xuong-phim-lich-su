const studio='https://lich-su-studio-workflow.tinklingpath10.chatgpt.site';
const project='ef9a5bef-a55c-4305-bfb3-07db0158d23e';
const link='https://flow.google.com/project/'+project;
function allowed(url){
  if(!url)return false;
  const u=new URL(url);
  return ['https://flow.google.com','https://labs.google'].includes(u.origin) &&
    u.pathname.replace(/\/$/,'').endsWith('/project/'+project);
}
async function run(m,sender) {
  if(sender.origin!==studio || sender.frameId!==0 || !sender.tab) throw Error('Sai tab Xưởng phim.');
  const key='job-'+sender.tab.id;
  if(m.action==='start'){
    const tabs=(await chrome.tabs.query({url:['https://flow.google.com/*','https://labs.google/*']})).filter(tab=>allowed(tab.url));
    if(!tabs.length){
      const tab=await chrome.tabs.create({url:link});
      for(let i=0;i<45;i++){
        await new Promise(r=>setTimeout(r,1000));
        const state=await chrome.tabs.get(tab.id);
        if(state.status!=='complete'||!allowed(state.url))continue;
        const ready=await chrome.tabs.sendMessage(tab.id,{action:'ready'},{frameId:0}).catch(()=>null);
        if(ready?.ok){tabs.push(state);break;}
      }
      if(!tabs.length)throw Error('Flow chưa sẵn sàng. Kiểm tra đăng nhập và chế độ tạo ảnh.');
    }
    if(tabs.length!==1)throw Error('Chỉ mở một tab của dự án Flow này.');
    await chrome.storage.session.set({[key]:{tab:tabs[0].id,id:m.id}});
    await chrome.tabs.update(tabs[0].id,{active:true});
    return {ok:true};
  }
  const job=(await chrome.storage.session.get(key))[key];
  if(!job || job.id!==m.id)throw Error('Phiên đã đổi. Dừng để tránh gửi trùng.');
  if(m.action==='finish'){
    await chrome.storage.session.remove(key);
    await chrome.tabs.update(sender.tab.id,{active:true});
    return {ok:true};
  }
  if(!allowed((await chrome.tabs.get(job.tab)).url)) throw Error('Flow không còn ở đúng dự án.');
  return chrome.tabs.sendMessage(job.tab,m,{frameId:0});
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  run(message,sender).then(reply,e=>reply({error:e.message}));
  return true;
});
