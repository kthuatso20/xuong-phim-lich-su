'use strict';

const topicExamples = [
  {
    match: /^(?:apollo\s*11|(?:cuoc |su kien )?(?:do bo|dat chan) (?:len )?mat trang(?: \d{4})?|moon landing(?: 1969)?)$/i,
    title:'Apollo 11',
    style:'moon',
    credit:'NASA',
    source:'https://www.nasa.gov/mission/apollo-11/',
    script:[
      'In July 1969, three astronauts left Earth aboard Apollo 11.',
      'Neil Armstrong and Buzz Aldrin descended to the Moon in the lunar module Eagle.',
      'Michael Collins stayed in orbit aboard the command module Columbia.',
      'Armstrong stepped onto the lunar surface first. Aldrin followed and helped collect samples.',
      'The crew returned to Earth on July 24, completing the first crewed Moon landing.'
    ].join('\n')
  },
  {
    match:/^(?:(?:ha noi|hanoi)\s+1995(?:\s*[-–]\s*2000)?|(?:my va viet nam|viet nam va my) binh thuong hoa quan he(?: nam)? 1995|binh thuong hoa quan he (?:my viet nam|viet nam my)(?: 1995)?|u\.?s\.?[ –-]+vietnam relations 1995)$/i,
    title:'From War to Diplomacy · Hanoi, 1995–2000',
    style:'hanoi',
    credit:'U.S. DEPARTMENT OF STATE',
    source:'https://history.state.gov/countries/vietnam',
    script:[
      'How did Vietnam and the United States go from wartime enemies to diplomatic partners?',
      'In July 1995, President Bill Clinton announced that the United States would normalize relations with Vietnam.',
      'In August, the two countries formally restored diplomatic ties.',
      'The new relationship gave both governments a direct channel for diplomacy.',
      'Five years later, Clinton visited Vietnam. It was the first visit by a serving American president since the war ended.'
    ].join('\n')
  }
];

function basicTopic(s) {
  return s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d').trim().replace(/\s+/g,' ');
}

async function wiki(language,params) {
  const endpoint='https://'+language+'.wikipedia.org/w/api.php?' + new URLSearchParams({
    action:'query',format:'json',formatversion:'2',origin:'*',...params
  });
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(14000)});
  if (!response.ok) throw new Error('Không truy cập được Wikipedia ('+response.status+').');
  const data=await response.json();
  return data.query?.pages || [];
}

function pageMatches(topic,title) {
  const words = basicTopic(topic).match(/[a-z0-9]+/g) || [];
  const titleWords = new Set(basicTopic(title).match(/[a-z0-9]+/g));
  const common = words.filter(word=>word.length>2 && !['the','and','for','war','lich','nam','cach','mang','thang','su','kien','tran','cuoc','about'].includes(word));
  const nameWords = common.length ? common : words;
  return nameWords.filter(word=>titleWords.has(word)).length >= Math.max(1,Math.ceil(nameWords.length*.60));
}

function wikiScript(extract) {
  const text = extract.replace(/\([^()]{0,150}\)/g,'').replace(/\s+([,.])/g,'$1').replace(/\s+/g,' ').trim();
  const sentences = [...new Intl.Segmenter('en',{granularity:'sentence'}).segment(text)]
    .map(part=>part.segment.trim()).filter(s=>s.length>=30 && s.endsWith('.') && s.split(/\s+/).length<=44);
  const chosen=[];
  let words=0;
  for (const sentence of sentences) {
    const count=sentence.split(/\s+/).length;
    if (words+count>105 || chosen.length>=5) break;
    chosen.push(sentence);
    words+=count;
  }
  return words>=27 ? chosen.join('\n') : '';
}

async function researchTopic(topic) {
  const demo=topicExamples.find(item=>item.match.test(basicTopic(topic)));
  if (demo) return demo;
  const query={generator:'search',gsrsearch:topic,gsrnamespace:'0',gsrlimit:'5',gsrprop:''};
  let candidates;
  if (basicTopic(topic)!==topic.toLowerCase().trim().replace(/\s+/g,' ')) {
    const local=await wiki('vi',{...query,prop:'langlinks',lllang:'en'});
    const match=local.sort((a,b)=>a.index-b.index).find(p=>pageMatches(topic,p.title) && p.langlinks?.[0]?.title);
    if (match) {
      candidates=await wiki('en',{titles:match.langlinks[0].title,redirects:'1',prop:'extracts|info|pageprops',exintro:'1',explaintext:'1',inprop:'url'});
    }
  }
  if (!candidates?.length) {
    candidates=(await wiki('en',{...query,prop:'extracts|info|pageprops',exlimit:'max',exintro:'1',explaintext:'1',inprop:'url'}))
      .sort((a,b)=>a.index-b.index).filter(p=>pageMatches(topic,p.title));
  }
  for (const page of candidates) {
    if (!page.fullurl || !page.extract || Object.hasOwn(page.pageprops||{},'disambiguation')) continue;
    const years=topic.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g) || [];
    if (!years.every(year=>(page.title+' '+page.extract).includes(year))) continue;
    const script=wikiScript(page.extract);
    if (script) return {title:page.title,source:page.fullurl,script,credit:'WIKIPEDIA CONTRIBUTORS · CC BY-SA 4.0'};
  }
  throw new Error('Chưa tìm được bài phù hợp bằng tiếng Anh. Thử nhập tên sự kiện và năm cụ thể hơn.');
}

function topicNarration(lines,update) {
  return new Promise((resolve,reject) => {
    const worker=new Worker('topic-voice-worker.js',{type:'module'});
    const stop=(callback,value)=>{
      clearTimeout(timeout);
      worker.terminate();
      callback(value);
    };
    const timeout=setTimeout(()=>stop(reject,new Error('Tạo giọng quá thời gian. Thử lại sau khi tải xong mô hình.')),360000);
    worker.onmessage=({data})=>{
      if (data.progress) update(data.progress);
      else if (data.error) stop(reject,new Error('Không tạo được giọng Kokoro: '+data.error));
      else if (data.clips?.length===lines.length) stop(resolve,data.clips);
      else stop(reject,new Error('Giọng Kokoro trả về thiếu đoạn.'));
    };
    worker.onerror=()=>stop(reject,new Error('Không tải được bộ tạo giọng Kokoro. Kiểm tra kết nối mạng rồi thử lại.'));
    worker.postMessage(lines);
  });
}

const topicForm=$('topic-form');
const topicOutput=$('topic-output');
const topicState=$('topic-state');
const topicRun=$('topic-run');
let topicResultId;
function topicWorkflowControls() {
  const selected=profileWorkflow(activeChannel);
  const manual=selected.script==='manual';
  const workflow=renderWorkflow(selected,!manual);
  const requiresFiles=workflow.voice==='file' || workflowNeedsMedia(workflow);
  const profile=channelProfiles().find(channel=>channel.id===activeChannel);
  $('topic-input-label').textContent = manual ? 'Tên tập' : 'Chủ đề lịch sử';
  $('topic-input').placeholder=manual ? 'Ví dụ: Krog đi làm ngày đầu' : 'Ví dụ: Apollo 11';
  topicRun.textContent=manual ? 'Tạo tập và nhập lời dẫn' : requiresFiles ? 'Soạn lời dẫn' : 'Tạo video tự động';
  $('topic-workflow-summary').textContent=(profile ? profile.name+' · ' : '')+workflowSummary(workflow)+
    (manual ? '. Hãy nhập lời dẫn ở bước Kịch bản.' : requiresFiles ? '. Chuẩn bị tệp cho bước còn lại sau khi có lời dẫn.' : '. Giữ tab mở khi dựng.');
}
document.addEventListener('studio-channel-rendered',topicWorkflowControls);
topicWorkflowControls();

$('topic-preview').addEventListener('click',()=>{
  const project=projects.find(p=>p.id===topicResultId);
  if (project) showRowPreview(project);
  else topicOutput.hidden=true;
});
topicForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const topic=$('topic-input').value.trim();
  if (!topic || productionJob) {
    topicState.hidden=false;
    topicState.textContent=productionJob ? 'Một video đang được dựng.' : 'Hãy nhập chủ đề.';
    return;
  }
  const workflow=renderWorkflow(profileWorkflow(activeChannel),true);
  const manual=workflow.script==='manual';
  const draft=workflow.voice==='file' || workflowNeedsMedia(workflow);
  const project=emptyProject(crypto.randomUUID(),topic,1,'Tiếng Anh','');
  project.channelId=activeChannel;
  if (!manual) project.steps[0].status='active';
  if (!save([project,...projects])) return;
  topicOutput.hidden=true;
  topicState.hidden=false;
  if (manual) {
    topicState.textContent='Đã tạo tập. Dán lời dẫn vào bước Kịch bản.';
    openStep(project,0);
    return;
  }
  productionJob=project.id;
  topicRun.disabled=true;
  topicState.textContent='Đang tìm nguồn và soạn lời dẫn…';
  const labels={2:'Đang tạo giọng tiếng Anh…',3:'Đang chuẩn bị cảnh lắp ghép…',4:'Đang ghi hình và ghép phụ đề. Hãy giữ tab mở…',5:'Đang kiểm tra tệp…'};
  let stage=0, record;
  function setStage(index,failure) {
    stage=index;
    const ok=save(projects.map(p=>p.id!==project.id?p:{
      ...p,title:record?.title.slice(0,120)||p.title,steps:p.steps.map((step,i)=>{
        if (i>5) return step;
        const next={...step,status:i<index?'done':i===index?(failure?'review':'active'):'pending',progress:i<index?100:0};
        if (i===0 && record) Object.assign(next,{script:record.script,link:record.source,notes:'Nguồn lời dẫn: '+record.credit+'.'});
        if (i===1 && record) next.notes='Bản nháp theo nguồn ghi ở bước Kịch bản. Nên xem lại nội dung trước khi đăng.';
        if (i===3 && record) next.notes=workflow.visual==='stick'?'Hoạt hình người que minh họa.':'Cảnh lắp ghép minh họa.';
        if (i===index && failure) next.notes=[next.notes,failure].filter(Boolean).join('\n').slice(-4000);
        return next;
      })
    }));
    if (!ok && !failure) throw new Error('Trình duyệt chưa lưu được tiến độ.');
    if (labels[index] && !failure) topicState.textContent=labels[index];
  }
  const researched=researchTopic(topic).then(result=>{record=result;return result;});
  const script=researched.then(result=>result.script);
  script.catch(()=>{});
  try {
    if (draft) {
      await researched;
      setStage(1);
      const inputs=[];
      if (workflow.voice==='file') inputs.push('tệp giọng đọc');
      if (workflow.visual==='flow') inputs.push('ảnh hoặc clip từ Flow');
      if (workflow.visual==='blender') inputs.push('clip đã xuất từ Blender');
      topicState.textContent='Đã soạn lời dẫn. Mở bước Kịch bản để thêm '+inputs.join(' và ')+'.';
      if (!document.querySelector('dialog[open]')) {
        openStep(projects.find(p=>p.id===project.id),0);
        $('flow-settings').open=true;
      }
      return;
    }
    const blob=await studioProduction.render(script,setStage,{
      narrate:workflowNarrator(workflow,message=>{topicState.textContent=message;}),
      graphics:workflowGraphics(workflow,()=>record)
    });
    await studioProduction.save(project.id,blob);
    setStage(6);
    topicState.textContent='Đã dựng xong. Bạn có thể xem và tải video.';
    topicResultId=project.id;
    $('topic-source').href=record.source;
    topicOutput.hidden=false;
  } catch(error) {
    topicState.textContent=error.message || 'Không thể hoàn thành video.';
    setStage(stage,topicState.textContent);
  } finally {
    productionJob=undefined;
    topicRun.disabled=false;
    if (currentStep===0) $('production-run').disabled=false;
  }
});
