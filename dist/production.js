'use strict';

const studioProduction = (() => {
  function database() {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open('xuong-phim-outputs',2);
      request.onupgradeneeded = () => {
        const db=request.result;
        if (!db.objectStoreNames.contains('video')) db.createObjectStore('video');
        if (!db.objectStoreNames.contains('scenes')) db.createObjectStore('scenes');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function access(id,blob,remove=false,storeName='video') {
    const db = await database();
    try {
      return await new Promise((resolve,reject) => {
        const tx = db.transaction(storeName,blob || remove ? 'readwrite' : 'readonly');
        const store = tx.objectStore(storeName);
        const operation = remove ? store.delete(id) : blob ? store.put(blob,id) : store.get(id);
        tx.oncomplete = () => resolve(operation.result);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  function chunks(script) {
    return (script.match(/[^.!?\n]+[.!?]*/g) || [])
      .flatMap(line => line.trim().split(/\s+/).filter(Boolean).reduce((groups,word,index) => {
        const group = Math.floor(index/14);
        groups[group] = groups[group] ? groups[group]+' '+word : word;
        return groups;
      },[]));
  }

  function synthesizeBatch(lines) {
    return new Promise((resolve,reject) => {
      const worker = new Worker('vendor/voice-worker.js?v=2');
      const finish = (callback,value) => {
        clearTimeout(timeout);
        worker.terminate();
        callback(value);
      };
      const timeout = setTimeout(() => finish(reject,new Error('Tạo giọng quá thời gian. Thử lời dẫn ngắn hơn hoặc dùng tệp giọng MP3/WAV.')),60000);
      worker.onmessage = ({data}) => {
        const valid = Array.isArray(data?.audio) && data.audio.length === lines.length &&
          data.audio.every(clip => clip instanceof Uint8Array && clip.byteLength > 44);
        if (valid) {
          finish(resolve,data.audio);
        } else {
          finish(reject,new Error('Bộ tạo giọng chưa trả đủ âm thanh. Thử lại hoặc dùng tệp giọng MP3/WAV.'));
        }
      };
      worker.onerror = () => finish(reject,new Error('Không tải được bộ tạo giọng. Hãy tải lại trang hoặc dùng tệp giọng MP3/WAV.'));
      worker.onmessageerror = () => finish(reject,new Error('Trình duyệt không đọc được phản hồi từ bộ tạo giọng.'));
      worker.postMessage(lines);
    });
  }

  async function speak(lines) {
    // Reset the old eSpeak engine periodically during long narrations.
    const batchSize = 24;
    const audio = [];
    for (let start=0; start<lines.length; start+=batchSize) {
      audio.push(...await synthesizeBatch(lines.slice(start,start+batchSize)));
    }
    return audio;
  }

  function draw(ctx,caption,t,index) {
    const night = index % 2 === 1;
    ctx.fillStyle = night ? '#162f49' : '#d5e6dc';
    ctx.fillRect(0,0,960,540);
    ctx.fillStyle = night ? '#213d49' : '#9fbfb1';
    ctx.beginPath();
    ctx.moveTo(0,390);
    for (let x=0;x<=960;x+=10) ctx.lineTo(x,318+38*Math.sin(x/145+t*.24));
    ctx.lineTo(960,540);
    ctx.lineTo(0,540);
    ctx.fill();
    ctx.fillStyle = night ? '#eedca2' : '#f0b65c';
    ctx.beginPath();
    ctx.arc(770,123,42,0,Math.PI*2);
    ctx.fill();
    const x = 440+96*Math.sin(t*.55), y = 297-7*Math.abs(Math.sin(t*9));
    const swing = Math.sin(t*9)*30;
    ctx.strokeStyle = night ? '#fff4dc' : '#153c36';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x,y-95,24,0,Math.PI*2);
    ctx.moveTo(x,y-68);ctx.lineTo(x,y+13);
    ctx.moveTo(x-37-swing,y-5);ctx.lineTo(x,y-40);ctx.lineTo(x+37+swing,y-10);
    ctx.moveTo(x-36+swing,y+80);ctx.lineTo(x,y+13);ctx.lineTo(x+36-swing,y+80);
    ctx.stroke();
    subtitle(ctx,caption);
  }

  function subtitle(ctx,caption,portrait=false) {
    if (portrait) {
      ctx.fillStyle='rgba(9,25,30,.94)';
      ctx.beginPath();
      ctx.roundRect(42,1005,636,146,14);
      ctx.fill();
      ctx.fillStyle='#fff4df';
      ctx.font='600 33px system-ui';
      ctx.textAlign='center';
      const lines=[''];
      for (const word of caption.split(' ')) {
        const index=lines.length-1;
        const line=(lines[index]+' '+word).trim();
        if (ctx.measureText(line).width>572 && lines[index]) lines.push(word);
        else lines[index]=line;
      }
      const height=1051+(3-lines.length)*17;
      lines.slice(0,3).forEach((line,index)=>ctx.fillText(line,360,height+index*39,572));
      return;
    }
    ctx.fillStyle = '#122927';
    ctx.fillRect(30,430,900,85);
    ctx.fillStyle = '#fff6de';
    ctx.font = '600 28px system-ui';
    ctx.textAlign = 'center';
    const lines = [''];
    for (const word of caption.split(' ')) {
      const i = lines.length-1, text = (lines[i]+' '+word).trim();
      if (ctx.measureText(text).width > 850 && lines[i]) lines.push(word);
      else lines[i] = text;
    }
    lines.slice(0,2).forEach((line,i) => ctx.fillText(line,480,lines.length===1 ? 481 : 465+i*32,850));
  }

  async function loadVisual(file,releases) {
    const url = URL.createObjectURL(file);
    const clip = file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name);
    const media = clip ? document.createElement('video') : new Image();
    releases.push(() => {
      if (clip) media.pause();
      media.removeAttribute('src');
      URL.revokeObjectURL(url);
    });
    await new Promise((resolve,reject) => {
      const timeout = setTimeout(() => reject(new Error('Không tải được cảnh '+file.name)),15000);
      media.addEventListener('error',() => {clearTimeout(timeout);reject(new Error('Không đọc được '+file.name));},{once:true});
      media.addEventListener(clip ? 'loadeddata' : 'load',() => {clearTimeout(timeout);resolve();},{once:true});
      if (clip) {media.preload='auto';media.muted=true;media.loop=true;media.playsInline=true;}
      media.src=url;
    });
    return {media,clip};
  }

  function drawVisual(ctx,visual,caption,t,width,height,portrait,fit) {
    const {media,clip} = visual;
    const w = clip ? media.videoWidth : media.naturalWidth;
    const h = clip ? media.videoHeight : media.naturalHeight;
    const zoom = clip ? 1 : 1 + (fit ? Math.min(t,12)*.009 : Math.min(t,5)*.012);
    const cover=Math.max(width/w,height/h);
    const contain=Math.min(width/w,height/h);
    const preserve=fit && cover>contain*1.22;
    if (preserve) {
      if (!visual.backdrop) {
        const matte=document.createElement('canvas');
        matte.width=width;
        matte.height=height;
        const back=matte.getContext('2d');
        back.filter='blur(24px) brightness(48%)';
        const scale=cover*1.2;
        back.drawImage(media,(width-w*scale)/2,(height-h*scale)/2,w*scale,h*scale);
        visual.backdrop=matte;
      }
      ctx.drawImage(visual.backdrop,0,0,width,height);
    }
    const scale=(preserve ? contain : cover)*zoom;
    ctx.drawImage(media,(width-w*scale)/2,(height-h*scale)/2,w*scale,h*scale);
    subtitle(ctx,caption,portrait);
  }

  async function render(script,onStage,options={}) {
    const mime = ['video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mime) throw new Error('Trình duyệt chưa hỗ trợ xuất video. Hãy mở bằng Chrome hoặc Edge.');
    const audio = new AudioContext();
    let stream, recorder, paint;
    const releases=[];
    try {
      if (options.fitMedia) {
        let timeout;
        try {
          await Promise.race([audio.resume(),new Promise((_,reject)=>{
            timeout=setTimeout(()=>reject(new Error('Trình duyệt đang tạm ngừng âm thanh. Trở lại tab Xưởng phim và bấm Dựng lại từ ZIP.')),15000);
          })]);
        } finally {clearTimeout(timeout);}
      } else await audio.resume();
      const narration=await script;
      const storyParts=options.sceneParts;
      const byLine=[];
      let lines=chunks(narration);
      if (storyParts?.length===3 && storyParts.join(' ').replace(/\s+/g,' ').trim()===narration.replace(/\s+/g,' ').trim()) {
        lines=storyParts.flatMap((part,scene)=>chunks(part).map(line=>{byLine.push(scene);return line;}));
      }
      if (!lines.length) throw new Error('Nhập ít nhất một câu lời dẫn.');
      if (options.requireVoice && !options.voice) throw new Error('Kênh dùng giọng từ tệp. Hãy chọn MP3 hoặc WAV trong phần Hình ảnh và giọng đọc.');
      const requiredMedia = options.requireMedia ? await options.media : undefined;
      if (options.requireMedia && !requiredMedia?.length) throw new Error(options.requireMedia);
      onStage(2);
      const voice = options.voice ? await audio.decodeAudioData(await options.voice.arrayBuffer()) : null;
      let buffers = [];
      if (!voice && options.narrate) {
        try {
          const clips = await options.narrate(lines);
          if (!Array.isArray(clips) || clips.length !== lines.length ||
              clips.some(clip => !clip?.samples?.length || !Number.isFinite(clip.rate) || clip.rate <= 0)) {
            throw new Error('Bộ tạo giọng chưa trả đủ đoạn lời dẫn.');
          }
          buffers = clips.map(({samples,rate}) => {
            const buffer = audio.createBuffer(1,samples.length,rate);
            buffer.copyToChannel(samples,0);
            return buffer;
          });
        } catch (error) {
          if (!options.fallbackVoice) throw error;
          options.fallbackVoice();
        }
      }
      if (!voice && !buffers.length) {
        buffers = await Promise.all((await speak(lines)).map(bytes => audio.decodeAudioData(bytes.buffer)));
      }
      onStage(3);
      const graphics = options.graphics ? await options.graphics() : undefined;
      if (graphics) releases.push(() => graphics.dispose());
      const visuals = await Promise.all((requiredMedia || await options.media || []).map(file => loadVisual(file,releases)));
      const portrait=options.portrait===true;
      const width=portrait ? 720 : 960;
      const height=portrait ? 1280 : 540;
      const narrationSeconds=buffers.reduce((total,buffer)=>total+buffer.duration,0);
      const pause=options.duration ? Math.min(.22,options.duration/(5*lines.length)) : .22;
      const speed=options.duration && !voice
        ? Math.max(1,narrationSeconds/(options.duration-pause*lines.length-.3))
        : 1;
      const padding=options.duration && byLine.length
        ? Math.max(0,(options.duration-.3-narrationSeconds/speed-pause*lines.length)/3) : 0;
      let duration = 0;
      const totalWords = lines.join(' ').split(/\s+/).length;
      const scenes = lines.map((text,index) => {
        const item = {start:duration,text};
        duration += voice ? voice.duration*text.split(/\s+/).length/totalWords : buffers[index].duration/speed + pause;
        if (byLine[index]!==byLine[index+1]) duration+=padding;
        return item;
      });
      duration=options.duration || duration;
      const canvas = document.createElement('canvas');
      const sourceScale=Math.max(1,...visuals.map(({media,clip})=>Math.min(
        (clip ? media.videoWidth : media.naturalWidth)/width,
        (clip ? media.videoHeight : media.naturalHeight)/height
      )));
      const renderScale=sourceScale>=2 ? 2 : sourceScale>=4/3 ? 4/3 : 1;
      canvas.width=Math.round(width*renderScale/2)*2;
      canvas.height=Math.round(height*renderScale/2)*2;
      const ctx=canvas.getContext('2d');
      ctx.scale(renderScale,renderScale);
      function drawScene(t,index) {
        if (graphics) {
          graphics.draw(ctx,t,index,duration);
          subtitle(ctx,scenes[index].text,portrait);
        } else draw(ctx,scenes[index].text,t,index);
      }
      if (visuals.length) drawVisual(ctx,visuals[0],lines[0],0,width,height,portrait,options.fitMedia);
      else drawScene(0,0);
      stream = canvas.captureStream(24);
      const output=audio.createMediaStreamDestination();
      output.stream.getTracks().forEach(track => stream.addTrack(track));
      recorder = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:Math.round(2200000*renderScale**1.4)});
      const parts=[];
      const encoded = new Promise((resolve,reject) => {
        recorder.ondataavailable = ({data}) => {if (data.size) parts.push(data);};
        recorder.onstop = () => resolve(new Blob(parts,{type:recorder.mimeType}));
        recorder.onerror = () => reject(new Error('Không ghi được video.'));
      });
      const lead=.12;
      const start = audio.currentTime+lead;
      (voice ? [voice] : buffers).forEach((buffer,index) => {
        const source=audio.createBufferSource();
        source.buffer=buffer;
        source.playbackRate.value=speed;
        source.connect(output);
        source.start(start+scenes[index].start);
      });
      let current = 0, activeVisual, visualStart = 0;
      onStage(4);
      recorder.start(500);
      paint = setInterval(() => {
        const t=Math.max(0,audio.currentTime-start);
        if (t>=(options.duration ? duration-lead : duration)) {clearInterval(paint);recorder.stop();return;}
        while (current+1<scenes.length && scenes[current+1].start<=t) current++;
        if (visuals.length) {
          const visual = visuals[Math.min(visuals.length-1,byLine[current]??Math.floor(t/duration*visuals.length))];
          if (activeVisual !== visual) {
            if (activeVisual?.clip) activeVisual.media.pause();
            activeVisual = visual;
            visualStart=t;
            if (visual.clip) visual.media.play().catch(() => {});
          }
          drawVisual(ctx,visual,scenes[current].text,t-visualStart,width,height,portrait,options.fitMedia);
        } else drawScene(t,current);
      },1000/24);
      const blob = await encoded;
      onStage(5);
      if (!blob.size || !Number.isFinite(duration) || !stream.getVideoTracks().length || !stream.getAudioTracks().length) throw new Error('Video xuất ra thiếu hình hoặc âm thanh.');
      return blob;
    } finally {
      clearInterval(paint);
      if (recorder?.state === 'recording') recorder.stop();
      stream?.getTracks().forEach(track => track.stop());
      releases.forEach(release => release());
      await audio.close();
    }
  }
  return {render,speak,read:id=>access(id),save:access,
    remove:id=>Promise.all([access(id,undefined,true),access(id,undefined,true,'scenes')]),
    readSceneData:id=>access(id,undefined,false,'scenes'),
    readScenes:async id=>{
      const data=await access(id,undefined,false,'scenes');
      return data?.kind==='flow-zip' ? flowInbox.unpack(data.archive) : data;
    },
    saveScenes:(id,files)=>access(id,files,false,'scenes'),
    clearScenes:id=>access(id,undefined,true,'scenes')};
})();

let productionJob;
let productionUrl;
async function updateSceneLibrary(id) {
  const status=$('flow-library-status');
  try {
    const files=await studioProduction.readScenes(id);
    if ($('production-script').dataset.project!==id) return;
    $('flow-clear').hidden=!files?.length;
    status.textContent=files?.length ? 'Đã lưu '+files.length+' cảnh cho tập này trong trình duyệt. Khi dựng, tệp vừa chọn sẽ được ưu tiên.' : 'Tập này chưa lưu cảnh.';
  } catch {
    if ($('production-script').dataset.project===id) status.textContent='Không đọc được thư viện cảnh.';
  }
}
function openProduction(project,index) {
  const panel=$('production-panel');
  panel.hidden=index!==0;
  if (index!==0) return;
  const workflow=renderWorkflow(profileWorkflow(project.channelId),false);
  const blender=workflow.visual==='blender';
  const style=normalizedShortStyle(project.shortStyle);
  $('production-workflow-summary').textContent=project.short ? (style==='motionWide'?'Video 30 giây · ':'Shorts 30 giây · ')+shortVisualStyles[style] +
    (usesOpenAI(style) ? ' · Chạy lại sẽ tạo 3 ảnh, tính phí API.' : '') : workflowSummary(workflow);
  if (project.flowStyle) $('production-workflow-summary').textContent=(project.direct?'Xưởng phim':'Google Flow')+' · '+(project.flowCount||3)+' ảnh · '+(project.short ? 'Shorts 30 giây' : 'Video ngang');
  if(project.documentary)$('production-workflow-summary').textContent='Phim tài liệu · Mở hồ sơ và chọn Sửa lời dẫn từng đoạn trước khi dựng.';
  $('flow-settings').hidden=!!(project.short || project.flowStyle || project.documentary);
  $('flow-prompt-controls').hidden=blender;
  $('scene-files-label').textContent=blender ? 'Clip xuất từ Blender' : 'Ảnh hoặc clip từ Flow, clip từ Blender';
  $('flow-media').accept=blender ? 'video/mp4,video/webm,.mp4,.webm' : 'image/*,video/mp4,video/webm';
  const input=$('production-script');
  if (input.dataset.project !== project.id) {
    $('flow-voice').value='';
    $('flow-media').value='';
    $('flow-output').hidden=true;
    input.dataset.project=project.id;
  }
  input.readOnly=!!project.documentary;
  input.value=project.steps[0].script || '';
  if (!project.flowStyle) updateSceneLibrary(project.id);
  $('production-run').disabled=!!productionJob;
  $('production-state').textContent=productionJob ? 'Đang dựng video…' : '';
  const show = blob => {
    if (currentProject!==project.id || currentStep!==0) return;
    if (productionUrl) URL.revokeObjectURL(productionUrl);
    productionUrl=blob ? URL.createObjectURL(blob) : undefined;
    const preview=$('production-preview'), download=$('production-download');
    preview.hidden=download.hidden=!blob;
    if (blob) {
      preview.src=productionUrl;
      download.href=productionUrl;
      download.download='xuong-phim.'+(blob.type.startsWith('video/mp4') ? 'mp4' : 'webm');
    } else preview.removeAttribute('src');
  };
  show(null);
  studioProduction.read(project.id).then(show).catch(() => {});
}

function looksLikeScriptPrompt(script) {
  const opening = script.slice(0,300).toLowerCase().normalize('NFD')
    .replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d').replace(/^[^\p{L}]+/u,'');
  return /^(?:(?:hay\s+)?(?:tao|viet|lap|soan)\s+(?:(?:cho toi|giup toi|mot)\s+)*(?:ke hoach san xuat|kich ban|bang phan canh|video lich su)|(?:please\s+)?(?:write|create|generate)\s+(?:me\s+)?(?:an?\s+)?(?:video script|script for|historical video|production plan))\b/.test(opening);
}

document.addEventListener('DOMContentLoaded',() => {
  const run=$('production-run');
  $('flow-save').addEventListener('click',async () => {
    const id=currentProject, files=Array.from($('flow-media').files);
    if (!files.length) {$('flow-library-status').textContent='Chọn ảnh hoặc clip trước khi lưu.';return;}
    const project=projects.find(item=>item.id===id);
    if (profileWorkflow(project?.channelId).visual==='blender' && !files.every(isBlenderClip)) {
      $('flow-library-status').textContent='Skill Blender nhận clip MP4 hoặc WebM. Hãy xuất clip từ Blender trước.';
      return;
    }
    try {await studioProduction.saveScenes(id,files);await updateSceneLibrary(id);}
    catch {$('flow-library-status').textContent='Trình duyệt không lưu được các cảnh đã chọn.';}
  });
  $('flow-clear').addEventListener('click',async () => {
    const id=currentProject;
    if (!confirm('Bỏ các cảnh đã lưu của tập này?')) return;
    try {await studioProduction.clearScenes(id);await updateSceneLibrary(id);}
    catch {$('flow-library-status').textContent='Chưa xóa được các cảnh.';}
  });
  $('flow-prompts').addEventListener('click',() => {
    const script=$('production-script').value.trim();
    const output=$('flow-output');
    output.hidden=false;
    output.value=script ? script.split(/\n+/).filter(line => line.trim()).map((line,index) =>
      `SCENE ${String(index+1).padStart(2,'0')} — 16:9 cinematic 3D brick-built diorama, textured plastic, clear depth, wide establishing shot. Character reference if relevant: ${$('flow-character').value.trim()}. Keep the design consistent across scenes. Visualize: ${line.trim()} For video, add gentle side dolly and natural articulated movements. No text or logos.`
    ).join('\n\n') : 'Nhập kịch bản trước khi tạo prompt.';
    output.focus();
    output.select();
  });
  run.addEventListener('click',async () => {
    if (productionJob) return;
    const id=currentProject, script=$('production-script').value.trim();
    const project=projects.find(item=>item.id===id);
    if (!project) return;
    if(project.documentary){stepDialog.close();await films.open(id);return;}
    const workflow=renderWorkflow(profileWorkflow(project.channelId),false);
    if (!script) {$('production-state').textContent='Hãy nhập lời dẫn tiếng Anh.';return;}
    if (looksLikeScriptPrompt(script)) {
      $('production-state').textContent='Đây là prompt tạo kịch bản. Hãy dùng prompt trong ChatGPT, rồi dán phần lời dẫn tiếng Anh được tạo ra vào ô này.';
      $('production-script').focus();
      return;
    }
    if (project.short && script.split(/\s+/).length>74) {
      $('production-state').textContent='Rút gọn lời dẫn còn tối đa 74 từ để vừa 30 giây.';
      return;
    }
    const setStage = (index,error) => {
      const names=['Kịch bản','Duyệt nội dung','Tạo giọng và phụ đề','Tạo cảnh','Dựng video','Kiểm tra tệp'];
      if (currentProject===id && currentStep===0) $('production-state').textContent=error || (index===6 ? 'Video đã sẵn sàng. Mở bước Đăng YouTube để tiếp tục.' : names[index]+'…');
      return save(projects.map(project => project.id!==id ? project : {...project,steps:project.steps.map((step,i) => {
        if (i>5) return step;
        if (i===0) return {...step,script,status:'done',progress:100};
        return {...step,status:i<index?'done':i===index?(error?'review':'active'):'pending',progress:i<index?100:0};
      })}));
    };
    if (!setStage(2)) return;
    productionJob=id;
    run.disabled=true;
    let stage=2;
    try {
      const progress=message=>{
        if (currentProject===id && currentStep===0) $('production-state').textContent=message;
      };
      const record={title:project.title,script,credit:project.steps[0].link ? 'SOURCE IN PROJECT NOTES' : 'SCRIPT PROVIDED BY CREATOR'};
      let options;
      if (project.flowStyle) {
        options=flowInbox.renderOptions(project,await studioProduction.readScenes(id),progress);
        const {storyboard}=await import('./flow-pack.mjs?v=3');
        options.sceneParts=storyboard({...project,steps:[{script}]}).map(card=>card.text);
      } else if (project.short) {
        const style=normalizedShortStyle(project.shortStyle);
        if (usesOpenAI(style) && await checkShortImages()!=='ready') {
          throw new Error('Kết nối OpenAI chưa sẵn sàng. Hãy chọn Đồ họa lịch sử khi tạo tập mới hoặc thiết lập khóa API.');
        }
        const voice=workflow.voice==='mespeak' ? 'mespeak' : 'kokoro';
        options=shortRenderOptions(()=>record,style,voice,progress);
      } else {
        const selected=Array.from($('flow-media').files);
        const imported=workflow.visual==='auto' || workflowNeedsMedia(workflow);
        const media=imported ? Promise.resolve(selected.length ? selected : studioProduction.readScenes(id))
          .then(files => (files || []).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})),()=>[])
          .then(files => {
            if (workflow.visual==='blender' && !files.every(isBlenderClip)) throw new Error('Skill Blender nhận clip MP4 hoặc WebM. Hãy thay các tệp ảnh bằng clip đã xuất.');
            return files;
          }) : undefined;
        media?.catch(()=>{});
        options={
          media,voice:$('flow-voice').files[0],requireVoice:workflow.voice==='file',
          requireMedia:workflowNeedsMedia(workflow) && (workflow.visual==='blender'
            ? 'Hãy nhập hoặc lưu clip MP4/WebM đã xuất từ Blender trong bước Kịch bản.'
            : 'Hãy nhập hoặc lưu ảnh, clip từ Google Flow cho tập này.'),
          narrate:workflowNarrator(workflow,progress),
          graphics:workflowGraphics(workflow,()=>record)
        };
      }
      const blob=await studioProduction.render(script,next => {stage=next;setStage(next);},options);
      await studioProduction.save(id,blob);
      setStage(6);
      const updated=projects.find(item=>item.id===id);
      if (currentProject===id && currentStep===0) {
        openProduction(updated,0);
        $('production-state').textContent='Video đã sẵn sàng. Mở bước Đăng YouTube để tiếp tục.';
      }
    } catch(error) {
      setStage(stage,error.message || 'Không dựng được video.');
    } finally {
      productionJob=undefined;
      run.disabled=false;
    }
  });
});
