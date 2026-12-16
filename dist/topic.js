'use strict';

const topicExamples = [
  {
    match:/^(?:(?:chien dich |tran |ha noi )?dien bien phu tren khong|(?:operation )?linebacker (?:ii|2)|christmas bombings?)(?:[ ,–-]+(?:thang 12[ \/-]+)?1972)?[.!?]?$/i,
    title:'Operation Linebacker II · December 1972',
    credit:'Operation Linebacker II · historical overview',
    source:'https://en.wikipedia.org/wiki/Operation_Linebacker_II',
    script:[
      'In December 1972, families in Hanoi spent long nights in shelters as air raid sirens sounded.',
      'From December 18 to 29, the United States carried out an air campaign over North Vietnam, including Hanoi and Haiphong.',
      'In Vietnam, these twelve days are remembered as Dien Bien Phu in the Air.',
      'The Paris Peace Accords were signed the following January.'
    ].join('\n')
  },
  {
    match:/^(?:the )?(?:berlin airlift|cau khong van berlin)(?: 1948| 1948[–-]1949)?$/i,
    title:'The Berlin Airlift',
    credit:'U.S. DEPARTMENT OF STATE',
    source:'https://history.state.gov/milestones/1945-1952/berlin-airlift',
    script:[
      'How do you feed a city when its roads are cut off?',
      'In June 1948, Soviet forces blocked ground access to West Berlin.',
      'The United States and Britain kept the city supplied by air.',
      'Cargo planes delivered food and fuel through the blockade.',
      'Soviet forces lifted the blockade in May 1949.'
    ].join('\n')
  },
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

function topicNarration(lines,update,voice='af_heart',speed=.86) {
  return new Promise((resolve,reject) => {
    const worker=new Worker('topic-voice-worker.js?v=2',{type:'module'});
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
    worker.postMessage({lines,voice,speed});
  });
}

const topicForm=$('topic-form');
const topicOutput=$('topic-output');
const topicState=$('topic-state');
const topicRun=$('topic-run');
let topicResultId;
let shortAvailabilityRequest;
const isMotion=()=>$('topic-format').value==='motion';
const isShort=()=>isMotion()||$('topic-format').value==='short';
$('motion-example').addEventListener('click',()=>{$('topic-input').value='The Berlin Airlift';$('topic-input').focus();});
const chosenShortStyle=()=>isMotion()?($('inbox-aspect').value==='wide'?'motionWide':'motion'):$('short-style').value;
async function showShortAvailability() {
  const request=Symbol();
  shortAvailabilityRequest=request;
  const status=$('short-openai-status');
  const message=$('short-openai-message');
  const signin=$('short-openai-signin');
  signin.hidden=true;
  status.hidden=!(isShort() && usesOpenAI(chosenShortStyle()));
  if (status.hidden) return;
  message.textContent='Đang kiểm tra kết nối tạo ảnh…';
  const state=await checkShortImages();
  if (shortAvailabilityRequest!==request) return;
  signin.hidden=state!=='signin';
  message.textContent=({
    ready:'OpenAI đã kết nối. Mỗi lần chạy tạo 3 ảnh và tính phí theo API.',
    signin:'Đăng nhập ChatGPT bằng tài khoản chủ Xưởng phim để tạo ảnh.',
    forbidden:'Quyền tạo ảnh OpenAI dành cho tài khoản chủ Xưởng phim.',
    setup:'Chưa cấu hình khóa OpenAI API. Bạn có thể chạy ngay bằng Đồ họa lịch sử hoặc Nhân vật lắp ghép 3D.'
  })[state] || 'Chưa xác nhận được kết nối OpenAI.';
}
$('inbox-count').addEventListener('change',topicWorkflowControls);
document.addEventListener('flow-extension-ready',topicWorkflowControls);
function topicWorkflowControls() {
  const selected=profileWorkflow(activeChannel);
  const short=isShort();
  $('short-style-label').hidden=!short;
  const direct=$('topic-format').value==='direct';
  const inbox=direct || $('topic-format').value==='flow';
  $('direct-options').hidden=!direct;
  $('inbox-documentary').textContent=direct ? 'Đồ họa bản đồ' : 'Tài liệu điện ảnh';
  $('inbox-aspect-label').hidden=$('inbox-style-label').hidden=!inbox;
  $('inbox-count-label').hidden=!inbox||direct;
  $('motion-panel').hidden=!isMotion();
  $('inbox-aspect').options?.[1] && ($('inbox-aspect').options[1].textContent=isMotion()?'Video ngang · 30 giây · 16:9':'Video ngang · 16:9');
  const film=$('topic-format').value==='film';
  $('film-options').hidden=!film;
  if(film){
    $('topic-input-label').textContent='Chủ đề hoặc tên phim';
    $('topic-input').placeholder='The Berlin Airlift';
    topicRun.textContent='Bắt đầu sản xuất';
    $('topic-workflow-summary').textContent='Bản dựng 12 hình/giây lưu trên trình duyệt sau mỗi đoạn. Cần Chrome hoặc Edge trên máy tính và đủ dung lượng. Kiểm tra lại nguồn trước khi đăng. Chọn mẫu Gettysburg để xem địa hình và so sánh hai phía.';
    return;
  }
  if(isMotion()){
    $('short-style-label').hidden=true;
    $('inbox-aspect-label').hidden=false;
    $('topic-input-label').textContent='Chủ đề lịch sử';
    $('topic-input').placeholder='The Berlin Airlift';
    topicRun.textContent='Dựng hoạt hình 3D';
    $('topic-workflow-summary').textContent='6 góc quay, lời dẫn tiếng Anh và phụ đề. Mẫu tiếp tế thế kỷ 20 có người chuyển hàng và xe tải. Chủ đề cầu không vận có thêm máy bay. Dùng WebGL 2, giữ tab mở khi dựng.';
    return;
  }
  if (inbox) {
    $('topic-input-label').textContent='Chủ đề lịch sử';
    $('topic-input').placeholder=direct ? 'Ví dụ: The Berlin Airlift' : 'Ví dụ: Hà Nội 1995';
    if (direct) {
      topicRun.textContent='Tạo ảnh và dựng ngay';
      $('topic-workflow-summary').textContent='Tự soạn lời dẫn tiếng Anh, chuẩn bị 3 ảnh và dựng video có phụ đề. Dùng thư viện minh họa, cảnh 3D hoặc bản đồ trên máy. Giữ tab mở khi dựng.';
      return;
    }
    const n=$('inbox-count').value||3;
    const auto=topicRun.dataset.flowAuto==='yes';
    topicRun.textContent=auto?'Tạo '+n+' ảnh trong Flow và dựng':'Chuẩn bị '+n+' cảnh';
    $('topic-workflow-summary').textContent='Xưởng phim soạn lời dẫn và '+n+' prompt. '+(auto?'Chọn trước Hình ảnh ×1 và kiểm tra chi phí trong Flow. Bấm tạo sẽ gửi lần lượt, không hỏi lại.':'Dùng tiện ích Chrome 0.4 để gửi tự động.')+' Khi nhận đủ ảnh, Xưởng phim tự ghép giọng tiếng Anh và phụ đề.';
    return;
  }
  if (short) {
    $('topic-input-label').textContent='Chủ đề lịch sử';
    $('topic-input').placeholder='Ví dụ: The Berlin Airlift';
    topicRun.textContent='Tạo Shorts 30 giây';
    $('topic-workflow-summary').textContent='Tự tìm nguồn, soạn lời dẫn tiếng Anh, tạo cảnh, ghép giọng và phụ đề. Giữ tab mở khi dựng.';
    return;
  }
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
function directLink() {
  if (productionJob || globalThis.location?.hash!=='#tao-truc-tiep') return;
  $('topic-format').value='direct';
  topicWorkflowControls();
  void showShortAvailability();
}
if (activeChannel && $('topic-format').value==='direct') $('topic-format').value='channel';
globalThis.addEventListener?.('hashchange',directLink);
directLink();
document.addEventListener('studio-channel-rendered',topicWorkflowControls);
topicWorkflowControls();
$('topic-format').addEventListener('change',()=>{
  topicWorkflowControls();
  void showShortAvailability();
});
$('short-style').addEventListener('change',()=>void showShortAvailability());
$('topic-youtube').addEventListener('click',()=>{
  const project=projects.find(item=>item.id===topicResultId);
  if (project) openStep(project,6);
});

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
  if ($('topic-format').value==='film'){await films.start(topic);return;}
  if (['flow','direct'].includes($('topic-format').value)) {
    try {await flowInbox.create(topic,activeChannel,$('topic-format').value==='direct');}
    finally {document.dispatchEvent(new Event('flow-prepared'));}
    return;
  }
  flowInbox.dismiss();
  const short=isShort();
  const style=chosenShortStyle();
  const channelId=activeChannel;
  const channel=profileWorkflow(channelId);
  const workflow=short ? {script:'research',visual:style,voice:channel.voice==='mespeak' ? 'mespeak' : 'kokoro'}
    : renderWorkflow(channel,true);
  if (short && usesOpenAI(style)) {
    topicRun.disabled=true;
    const state=await checkShortImages();
    topicRun.disabled=false;
    if (state!=='ready') {
      await showShortAvailability();
      return;
    }
    if (productionJob) return;
  }
  const manual=workflow.script==='manual';
  const draft=workflow.voice==='file' || workflowNeedsMedia(workflow);
  const project=emptyProject(crypto.randomUUID(),topic,1,'Tiếng Anh','');
  project.channelId=channelId;
  if (short) Object.assign(project,{short:true,shortStyle:style});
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
  const labels={2:'Đang tạo giọng tiếng Anh…',3:'Đang chuẩn bị hình cho video…',4:'Đang ghi hình và ghép phụ đề. Hãy giữ tab mở…',5:'Đang kiểm tra tệp…'};
  let stage=0, record;
  function setStage(index,failure) {
    stage=index;
    const ok=save(projects.map(p=>p.id!==project.id?p:{
      ...p,title:record?.title.slice(0,120)||p.title,steps:p.steps.map((step,i)=>{
        if (i>5) return step;
        const next={...step,status:i<index?'done':i===index?(failure?'review':'active'):'pending',progress:i<index?100:0};
        if (i===0 && record) Object.assign(next,{script:record.script,link:record.source,notes:'Nguồn lời dẫn: '+record.credit+'.'});
        if (i===1 && record) next.notes='Bản nháp theo nguồn ghi ở bước Kịch bản. Nên xem lại nội dung trước khi đăng.';
        if (i===3 && record) next.notes=short ? shortVisualStyles[style] :
          workflow.visual==='stick' ? 'Hoạt hình người que minh họa.' : 'Cảnh lắp ghép minh họa.';
        if (i===index && failure) next.notes=[next.notes,failure].filter(Boolean).join('\n').slice(-4000);
        return next;
      })
    }));
    if (!ok && !failure) throw new Error('Trình duyệt chưa lưu được tiến độ.');
    if (labels[index] && !failure) topicState.textContent=labels[index];
  }
  const researched=researchTopic(topic).then(result=>{
    record=short ? shortRecord(result) : result;
    return record;
  });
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
    const progress=message=>{topicState.textContent=message;};
    const render=short ? shortRenderOptions(()=>record,style,workflow.voice,progress) : {
      narrate:workflowNarrator(workflow,progress),
      graphics:workflowGraphics(workflow,()=>record)
    };
    const blob=await studioProduction.render(script,setStage,render);
    await studioProduction.save(project.id,blob);
    setStage(6);
    topicState.textContent='Đã dựng xong. Bạn có thể xem và tải video.';
    topicResultId=project.id;
    $('topic-source').hidden=false;
    $('topic-source').href=record.source;
    $('topic-youtube').hidden=!short;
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
