'use strict';

const flowInbox=(()=>{
  const tools=()=>import('./flow-pack.mjs?v=3');
  const panel=$('inbox'), status=$('inbox-status'), picker=$('inbox-input');
  const ready=$('inbox-saved'), intake=$('inbox-receive'), stop=$('inbox-stop');
  const folder=$('inbox-folder'), choose=$('inbox-files'), pair=$('inbox-pair');
  const current=s=>projects.find(p=>p.id===s.id);
  let session;
  const supported=typeof window.showDirectoryPicker==='function' && window.top===window;
  const labels=['','','Đang tạo giọng đọc…','Đang mở bộ ảnh trong ZIP…','Đang ghép ảnh, giọng và phụ đề…','Đang kiểm tra video…','Đã dựng xong.'];
  function note(s,text) { if (session===s) status.textContent=text; }
  function lock(s,mode) {
    if (session!==s) return;
    s.mode=mode;
    const busy=['loading','saving','rendering'].includes(mode);
    const waiting=mode==='waiting';
    const locked=busy || waiting;
    productionJob=locked ? s.id : undefined;
    topicRun.disabled=locked;
    for (const key of ['topic-format','inbox-count','inbox-aspect','inbox-style','topic-input','direct-pair']) $(key).disabled=locked;
    if (currentStep===0) $('production-run').disabled=locked;
    stop.disabled=busy;
    stop.textContent=waiting ? 'Dừng chờ' : 'Đóng';
    intake.hidden=!waiting;
    ready.hidden=!s.archive;
    for (const button of ready.querySelectorAll('button')) button.disabled=busy;
    $('inbox-replace').hidden=waiting;
    $('inbox-again').hidden=$('inbox-other').hidden=waiting;
    folder.disabled=choose.disabled=false;
    folder.hidden=!supported;
    if (!supported) $('inbox-tip').textContent='Để theo dõi thư mục, mở trực tiếp trang bằng Chrome hoặc Edge trên máy tính. Tại đây bạn có thể chọn bộ ảnh hoặc tệp ZIP để tự dựng.';
  }
  function endWatch(s) {
    clearTimeout(s.timer);
    s.watch=undefined;
  }
  function clearImages(s) {
    for (const url of s.urls) URL.revokeObjectURL(url);
    s.urls=[];
    for (const item of $('inbox-scenes').querySelectorAll('img')) {item.hidden=true; item.removeAttribute('src');}
  }
  function dismiss(id) {
    const s=session;
    if (!s || (id && id!==s.id)) return;
    if (productionJob && (productionJob!==s.id || s.mode!=='waiting')) return;
    endWatch(s);
    clearImages(s);
    lock(s,'closed');
    session=undefined;
    panel.hidden=true;
    if (id && topicResultId===id) topicOutput.hidden=true;
    topicState.hidden=true;
  }
  stop.addEventListener('click',()=>{
    if (!session) return;
    const waiting=session.mode==='waiting';
    dismiss();
    if (waiting && !session) notify('Đã dừng chờ. Bạn có thể mở lại bộ ảnh ở dòng video.');
  });

  function showCards(s,project) {
    const channel=channelProfiles().find(item=>item.id===project.channelId)?.name || 'Chưa phân kênh';
    $('inbox-title').textContent=project.title;
    $('inbox-details').textContent=[channel,project.short?'9:16 · 30 giây':'16:9 · Theo lời dẫn',
      project.flowStyle==='brick'?'Lắp ghép 3D':project.direct?'Đồ họa bản đồ':'Tài liệu điện ảnh'].join(' · ');
    $('inbox-other').textContent=project.short?'Dựng thêm bản ngang 16:9':'Dựng thêm Shorts 30 giây';
    $('inbox-scenes').replaceChildren(...s.cards.map(({text,prompt},i)=>{
      const card=el('li'), title=el('strong','','Cảnh '+String(i+1).padStart(2,'0')),img=el('img');
      img.alt=title.textContent;
      img.hidden=true;
      const details=el('details'), field=el('textarea');
      field.readOnly=true;
      field.value=prompt;
      field.rows=5;
      field.setAttribute('aria-label','Prompt '+img.alt);
      details.append(el('summary','','Xem prompt'),field);
      const copy=el('button','secondary','Sao chép prompt');
      copy.type='button';
      copy.addEventListener('click',async()=>{
        try {
          await navigator.clipboard.writeText(prompt);
          copy.textContent='Đã sao chép';
          setTimeout(()=>{copy.textContent='Sao chép prompt';},1800);
        } catch {
          details.open=true;
          field.focus();
          field.select();
          notify('Đã chọn prompt. Nhấn Ctrl+C để sao chép.');
        }
      });
      card.append(title,img,el('p','',text),details,copy);
      copy.hidden=!!project.direct;
      return card;
    }));
  }
  async function display(s,files) {
    if (session!==s) return;
    clearImages(s);
    const images=$('inbox-scenes').querySelectorAll('img');
    for (const [i,file] of files.entries()) {
      if (session!==s) return;
      const url=URL.createObjectURL(file);
      s.urls.push(url);
      const image=images[i];
      image.src=url;
      try {await image.decode();}
      catch {throw new Error('Không đọc được ảnh cảnh 0'+(i+1)+'. Hãy thay ảnh rồi thử lại.');}
      if (image.naturalWidth*image.naturalHeight>32000000) throw new Error('Ảnh quá lớn. Hãy dùng ảnh dưới 32 megapixel.');
      image.hidden=false;
    }
  }
  function setStage(s,index,error) {
    s.stage=index;
    const saved=save(projects.map(p=>p.id!==s.id ? p : {...p,steps:p.steps.map((step,i)=>{
      if (i>5) return step;
      const status=i<index ? 'done' : i===index ? (error ? 'review' : 'active') : 'pending';
      return {...step,status,progress:i<index ? 100 : 0};
    })}));
    if (!saved && !error) throw new Error('Không lưu được tiến độ vào trình duyệt.');
    note(s,error || labels[index]);
  }
  function result(project) {
    topicResultId=project.id;
    topicOutput.hidden=false;
    $('topic-source').hidden=!project.steps[0].link;
    $('topic-source').href=project.steps[0].link || '#';
    $('topic-youtube').hidden=false;
  }
  function renderOptions(project,files,progress) {
    if (files?.length!==(project.flowCount||3)) throw new Error('Mở bộ ảnh ở dòng tập để tạo hoặc nhập đủ ảnh.');
    const voice=profileWorkflow(project.channelId).voice==='mespeak'?'mespeak':'kokoro';
    return {
      narrate:workflowNarrator({voice},progress),
      fallbackVoice:()=>progress('Đang dùng giọng dự phòng…'),
      media:files,requireMedia:'Thiếu bộ ảnh.',
      portrait:!!project.short,duration:project.short ? 30 : undefined,
      fitMedia:true
    };
  }
  async function renderPack(s,files) {
    const project=current(s);
    if (s!==session || !project || (productionJob && productionJob!==s.id)) return;
    const script=project.steps[0].script;
    lock(s,'rendering');
    topicOutput.hidden=true;
    try {
      if (project.short && script.trim().split(/\s+/).length>74) throw new Error('Rút gọn lời dẫn xuống 74 từ cho Shorts.');
      if (!script.trim() || looksLikeScriptPrompt(script)) throw new Error('Hãy nhập lời dẫn tiếng Anh trong bước Kịch bản.');
      setStage(s,2);
      const options=renderOptions(project,files || await studioProduction.readScenes(s.id),text=>note(s,text));
      options.sceneParts=s.cards.map(card=>card.text);
      const blob=await studioProduction.render(script,index=>setStage(s,index),options);
      await studioProduction.save(s.id,blob);
      setStage(s,6);
      note(s,'Đã dựng video từ '+s.cards.length+' ảnh. Tệp ZIP và bản dựng được lưu trong trình duyệt.');
      result(project);
      return true;
    } catch (error) {
      setStage(s,s.stage || 2,(error.message || 'Chưa dựng được video.')+' Bộ ảnh vẫn được lưu để thử lại.');
    } finally {
      lock(s,'saved');
    }
  }

  function origin(s,label) {
    s.origin=label;
    $('inbox-origin').textContent=label || '';
    $('inbox-origin').hidden=!label;
  }
  async function directScenes(s,both) {
    if (!s || session!==s || s.mode!=='waiting') return;
    endWatch(s);
    lock(s,'saving');
    note(s,'Đang chuẩn bị 3 ảnh minh họa…');
    try {
      const {prepareScenes}=await import('./direct-scenes.mjs');
      const result=await prepareScenes(current(s),s.cards,message=>note(s,message));
      if (s!==session) return;
      const updated=projects.map(p=>p.id!==s.id?p:{...p,direct:true,steps:p.steps.map((step,i)=>
        i===3 ? {...step,notes:result.origin} : step)});
      if (!save(updated)) throw new Error('Không thể lưu thông tin cảnh.');
      $('topic-format').value='direct';
      $('direct-pair').checked=both;
      topicWorkflowControls();
      showCards(s,current(s));
      lock(s,'waiting');
      await receive(s,result.files,result.origin,both);
    } catch(error) {
      lock(s,'waiting');
      note(s,'Chưa tạo được ảnh. '+error.message+' Thử lại hoặc chọn bộ ảnh có sẵn.');
    }
  }
  $('inbox-now').addEventListener('click',()=>void directScenes(session,pair.checked));
  async function receive(s,files,source='',both=pair.checked) {
    if (s!==session || s.mode!=='waiting' || !current(s)) return;
    endWatch(s);
    lock(s,'saving');
    note(s,'Đang kiểm tra ảnh và tạo tệp ZIP…');
    try {
      const api=await tools();
      const images=files.length===1 && /\.zip$/i.test(files[0].name) ? await api.unpack(files[0]) : files;
      const archive=await api.pack(current(s),s.cards,images,source);
      const ordered=await api.unpack(archive);
      await display(s,ordered);
      await studioProduction.saveScenes(s.id,{kind:'flow-zip',archive,origin:source});
      origin(s,source);
      s.archive=archive;
      const success=await renderPack(s,ordered);
      if (success && both && s===session) await otherFormat(s,true);
    } catch(error) {
      clearImages(s);
      lock(s,'waiting');
      note(s,error.name==='QuotaExceededError' ? 'Trình duyệt không đủ chỗ để lưu ZIP.' :
        'Chưa nhập được bộ ảnh. '+error.message+' Hãy chọn lại ảnh hoặc thư mục.');
    }
  }
  async function monitor(s,handle) {
    endWatch(s);
    const watch=s.watch={};
    const active=()=>session===s && s.watch===watch && s.mode==='waiting';
    let previous, first=true;
    const poll=async()=>{
      try {
        const api=await tools();
        if (!active()) return;
        const files=await api.folderFiles(handle,s.cards.length);
        if (!active()) return;
        const zipped=files.length===1 && /\.zip$/i.test(files[0].name);
        if (first && files.length && !confirm('Thư mục “'+handle.name+'” đã có '+files.length+' tệp. Dùng tệp có sẵn cho tập này?')) {
          endWatch(s);
          note(s,'Chưa theo dõi. Hãy chọn một thư mục riêng cho tập.');
          return;
        }
        first=false;
        const key=api.snapshot(files);
        if ((zipped || files.length===s.cards.length) && files.every(f=>f.size) && key===previous) {
          await receive(s,files);
          return;
        }
        previous=key;
        note(s,zipped ? 'Đang đợi ZIP tải xong…' : 'Thư mục “'+handle.name+'” · '+files.length+'/'+s.cards.length+' ảnh. '+
          (files.length===s.cards.length?'Đang đợi các tệp tải xong…':'Đang chờ ảnh tiếp theo từ Flow…'));
        s.timer=setTimeout(poll,2000);
      } catch(error) {
        if (!active()) return;
        endWatch(s);
        note(s,error.name==='Error' ? error.message : 'Mất quyền đọc hoặc thư mục đã thay đổi. Chọn lại thư mục để tiếp tục.');
      }
    };
    await poll();
  }
  folder.addEventListener('click',async()=>{
    const s=session;
    if (!s || s.mode!=='waiting') return;
    try {
      const handle=await window.showDirectoryPicker({mode:'read',id:'flow-scenes'});
      if (s===session && s.mode==='waiting') await monitor(s,handle);
    } catch(error) {
      if (error.name!=='AbortError') note(s,'Không mở được thư mục. Dùng Chrome hoặc Edge trên máy tính hay chọn tệp trực tiếp.');
    }
  });
  choose.addEventListener('click',()=>{picker.value='';picker.click();});
  picker.addEventListener('change',()=>{
    if (session && picker.files.length) void receive(session,Array.from(picker.files));
  });

  async function open(id,duplicate,auto=false,both=false) {
    if (productionJob) {
      if (productionJob!==id) notify('Hãy dừng chờ ảnh hoặc đợi video hiện tại dựng xong.');
      if (session) panel.scrollIntoView({block:'nearest'});
      return;
    }
    const project=projects.find(p=>p.id===id);
    if (!project?.flowStyle) return;
    dismiss();
    const s=session={id,urls:[]};
    topicState.hidden=topicOutput.hidden=true;
    origin(s,'');
    pair.checked=false;
    $('topic-format').value=project.direct ? 'direct' : 'flow';
    if (!$('topic-input').value.trim()) $('topic-input').value=project.title;
    $('inbox-style').value=project.flowStyle;
    $('inbox-count').value=String(project.flowCount||3);
    $('inbox-now').hidden=project.flowCount>3;
    $('inbox-aspect').value=project.short?'portrait':'wide';
    topicWorkflowControls();
    void showShortAvailability();
    lock(s,'loading');
    try {
      const api=await tools();
      s.cards=api.storyboard(project);
      showCards(s,project);
      panel.hidden=false;
      note(s,'Đang mở bộ ảnh…');
      panel.scrollIntoView({block:'nearest'});
      if (duplicate) {
        pair.checked=false;
        lock(s,'waiting');
        await receive(s,[new File([duplicate.archive],'flow.zip',{type:'application/zip'})],duplicate.origin,false);
        return;
      }
      const data=await studioProduction.readSceneData(id);
      if (data?.kind==='flow-zip') {
        await display(s,await api.unpack(data.archive));
        s.archive=data.archive;
        origin(s,data.origin);
        if (project.steps[5].status==='done') result(project);
        lock(s,'saved');
        note(s,'Đã lưu '+s.cards.length+' ảnh trong tệp ZIP của tập.');
      } else {
        lock(s,'waiting');
        if (auto) await directScenes(s,both);
        else note(s,'Đang chờ '+s.cards.length+' ảnh. Dùng tiện ích Flow, chọn thư mục hoặc chọn tệp.');
      }
    } catch(error) {
      lock(s,'waiting');
      if (!s.cards) {
        dismiss();
        topicState.hidden=false;
        topicState.textContent=error.message || 'Không mở được phần nhận ảnh.';
      } else note(s,'Không đọc được bộ ảnh đã lưu. Chọn lại tệp để tiếp tục.');
    }
  }
  function makeProject(record,channelId,short,style,count=3) {
    const p=emptyProject(crypto.randomUUID(),record.title.slice(0,120),1,'Tiếng Anh','');
    p.channelId=channelId;
    p.flowStyle=style;p.flowCount=count;
    if (short) Object.assign(p,{short:true,shortStyle:'flow'});
    Object.assign(p.steps[0],{script:record.script,link:record.source||'',notes:record.credit || '',status:'done',progress:100});
    p.steps[1].notes='Nên kiểm tra nội dung và nguồn trước khi đăng.';
    Object.assign(p.steps[3],{status:'queued',notes:'Google Flow · '+count+' ảnh · '+(short?'9:16':'16:9')});
    return p;
  }
  async function create(topic,channelId,direct=false) {
    if (productionJob) return;
    dismiss();
    const short=$('inbox-aspect').value==='portrait';
    const style=$('inbox-style').value;
    const count=direct?3:Number($('inbox-count').value)||3;
    const both=direct && $('direct-pair').checked;
    topicOutput.hidden=true;
    topicState.hidden=false;
    topicState.textContent='Đang tìm nguồn và soạn '+count+' cảnh…';
    productionJob='flow-research';
    topicRun.disabled=true;
    let project;
    try {
      const record=await researchTopic(topic);
      project=makeProject(short?shortRecord(record):record,channelId,short,style,count);
      if (direct) {
        project.direct=true;
        project.steps[3].notes='Xưởng phim · Tạo hình trực tiếp';
      }
      if (!save([project,...projects])) {topicState.textContent='Chưa lưu được tập mới.';return;}
    } catch (error) {
      topicState.textContent=error.message || 'Chưa tìm được tư liệu cho chủ đề này.';
      return;
    } finally {
      productionJob=undefined;
      topicRun.disabled=false;
    }
    await open(project.id,null,direct,both);
  }
  $('inbox-pack').addEventListener('click',()=>{
    const s=session;
    if (!s?.archive) return;
    const a=el('a');
    a.href=URL.createObjectURL(s.archive);
    a.download=current(s).title.replace(/[<>:"/\\|?*]/g,'-')+(current(s).short?'-9x16':'-16x9')+(current(s).direct?'-studio.zip':'-flow.zip');
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  $('inbox-replace').addEventListener('click',()=>{
    const s=session;
    if (!s || productionJob) return;
    if (!confirm('Khi nhận đủ ảnh mới, Xưởng phim sẽ thay bộ ảnh và dựng lại tập này. Tiếp tục?')) return;
    lock(s,'waiting');
    note(s,'Ảnh cũ vẫn được lưu đến khi nhận đủ bộ mới. Chọn thư mục hoặc tệp thay thế.');
  });
  $('inbox-again').addEventListener('click',()=>{
    if (!productionJob && session?.archive) void openForRender(session.id);
  });
  async function openForRender(id) {
    await open(id);
    if (!productionJob && session?.id===id && session.archive) await renderPack(session);
  }
  $('inbox-other').addEventListener('click',()=>void otherFormat(session,false));
  async function otherFormat(s,automated) {
    if (productionJob || !s?.archive) return;
    const original=current(s);
    try {
      const record={title:original.title,script:original.steps[0].script,source:original.steps[0].link,credit:original.steps[0].notes};
      const copy=makeProject(original.short?record:shortRecord(record),original.channelId,!original.short,original.flowStyle,original.flowCount||3);
      if (original.direct) {
        copy.direct=true;
        copy.steps[3].notes=s.origin || 'Dùng lại ảnh từ bản dựng trước.';
      }
      if (!save([copy,...projects])) return;
      await open(copy.id,s);
      if (automated && session?.id===copy.id && current(session)?.steps[5].status==='done')
        note(session,'Đã dựng cả bản dọc và bản ngang. Xem từng bản trong Danh sách video.');
    } catch(error) {note(s,error.message);}
  }
  return {create,open,dismiss,renderOptions,unpack:async file=>(await tools()).unpack(file)};
})();
