'use strict';

const stages = [
  ['Kịch bản', 'Viết lời dẫn tiếng Anh, chia cảnh và ghi nguồn cho từng mốc lịch sử.'],
  ['Duyệt', 'Kiểm tra ngày tháng, tên riêng và nguồn. Duyệt nội dung trước khi thu lời dẫn.'],
  ['Giọng & phụ đề', 'Chuẩn bị lời dẫn WAV và phụ đề tiếng Anh SRT theo cùng mốc thời gian.'],
  ['Hình ảnh', 'Làm cảnh 3D nhân vật lắp ghép, bản đồ và ảnh tư liệu có ghi nguồn.'],
  ['Dựng video', 'Ghép lời dẫn, hình ảnh, phụ đề và nhạc rồi xuất MP4 1080p theo tỷ lệ 16:9.'],
  ['Kiểm định QA', 'Xem lại trọn tập. Kiểm tra âm lượng, lỗi phụ đề, thông tin lịch sử và ghi công tư liệu.'],
  ['Đăng YouTube', 'Chuẩn bị ảnh bìa, tiêu đề, mô tả và quyền hiển thị. Lưu URL sau khi đăng.'],
  ['Shorts', 'Chọn một cảnh có thể kể độc lập, dựng lại theo khung dọc 9:16 và lưu URL.']
];
const skillCatalog = [
  ['kich-ban','Kịch bản lịch sử','https://history.state.gov/countries/vietnam','Đầu ra: kịch bản và nguồn.'],
  ['duyet','Duyệt nội dung','https://history.state.gov/countries/vietnam','Người phụ trách duyệt trước khi tạo lời dẫn.'],
  ['giong-phu-de','Giọng đọc nhập tệp + phụ đề','https://github.com/remotion-dev/remotion/blob/main/packages/skills/skills/remotion-captions/SKILL.md','Nhập lời dẫn MP3 hoặc WAV trong bước Kịch bản để dùng giọng riêng.'],
  ['hinh-anh','Google Flow · Nhân vật lắp ghép 3D','https://flow.google.com/project/ef9a5bef-a55c-4305-bfb3-07db0158d23e','Tạo prompt và nhập cảnh từ Flow trong bước Kịch bản.'],
  ['dung','Dựng bằng FFmpeg','https://ffmpeg.org/ffmpeg.html','Bản thử đã xuất MP4 1080p cùng giọng và phụ đề.'],
  ['qa','Kiểm tra bằng ffprobe','https://ffmpeg.org/ffprobe.html','Kiểm tra độ dài, hình ảnh và âm thanh của video đã dựng.'],
  ['youtube','Chuẩn bị đăng YouTube','https://developers.google.com/youtube/v3/docs/videos/insert','Bước xác nhận của chủ kênh.'],
  ['shorts','Dựng phiên bản dọc','https://github.com/remotion-dev/skills','Đầu ra: MP4 dọc 9:16 và phụ đề.']
];
const statuses = { pending:'Chưa bắt đầu', queued:'Xếp hàng', active:'Đang làm', review:'Chờ kiểm tra', done:'Hoàn thành' };
const storageKey = 'lich-su-studio.v1';
const coverAssets = ['saigon.jpg','hanoi.jpg'];
const $ = id => document.getElementById(id);
const board = $('projects');
const videoForm = $('video-form');
const stepForm = $('step-form');
const videoDialog = $('video-dialog');
const stepDialog = $('step-dialog');
let currentProject;
const tabKey = 'lich-su-studio.active-channel';
function readList(key,fallback) {
  try {return JSON.parse(localStorage.getItem(key)) ?? fallback;} catch {return fallback;}
}
let activeChannel = readList(tabKey,'');
function channelProfiles() {
  const data = readList('lich-su-studio.youtube-channels.v1',[]);
  return Array.isArray(data) ? data : [];
}
function renderTabs() {
  const choices = [{id:'',name:'Chưa phân kênh'},...channelProfiles()];
  if (!choices.some(c => c.id === activeChannel)) activeChannel = '';
  $('channel-tabs').replaceChildren(...choices.map(c => {
    const count = projects.filter(p => (p.channelId || '') === c.id).length;
    const tab = el('button','channel-tab',c.name + ' (' + count + ')');
    tab.type = 'button';
    tab.setAttribute('aria-pressed',String(c.id === activeChannel));
    tab.addEventListener('click',() => {
      activeChannel = c.id;
      try {localStorage.setItem(tabKey,JSON.stringify(c.id));} catch {}
      render();
      const selected = $('channel-tabs').querySelector('[aria-pressed="true"]');
      selected?.focus();
    });
    return tab;
  }));
}
document.addEventListener('studio-channels-changed',() => render());

let currentStep;
let noticeTimer;

function emptyStep() {
  return {status:'pending',progress:0,notes:'',link:'',skillUrl:''};
}
function emptyProject(id, title, minutes, language, cover) {
  return {id,title,minutes,language,cover,steps:stages.map(emptyStep)};
}
function originalSampleProjects() {
  const saigon = emptyProject('saigon', 'Operation Frequent Wind — Saigon, April 1975', 10, 'Tiếng Anh', 'saigon.jpg');
  const hanoi = emptyProject('hanoi', 'From War to Diplomacy — U.S.–Vietnam Relations', 10, 'Tiếng Anh', 'hanoi.jpg');
  saigon.steps[0].notes = 'Mở rộng bản thử 42 giây thành một tập 10 phút.';
  hanoi.steps[0].notes = 'Phát triển bản thử 42 giây thành một tập 10 phút.';
  saigon.steps[3].notes = 'Ảnh bìa: người sơ tán trên tàu USS Midway, ảnh của Hải quân Hoa Kỳ, 1975.';
  hanoi.steps[3].notes = 'Ảnh bìa: Bill Clinton tại Hà Nội, tháng 11/2000. Ảnh White House Photograph Office, NARA 5722463.';
  saigon.steps[4].link = 'https://drive.google.com/file/d/1jMPxQe1FtK1qwQ8iQF21l6vT1ywWyoew/view';
  hanoi.steps[4].link = 'https://drive.google.com/file/d/1fncc6bq0N8ColHTaiJ5bQM_lRoo2D2U5/view';
  for (const project of [saigon, hanoi]) project.steps[4].notes = 'Link dẫn tới bản thử 42 giây.';
  return [saigon,hanoi];
}
function webUrl(value) {
  try {
    const url = new URL(value);
    return ['https:','http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
function githubUrl(value) {
  const safe = webUrl(value);
  if (!safe) return '';
  const url = new URL(safe);
  return url.protocol === 'https:' && url.host === 'github.com' && !url.username && !url.password &&
    url.pathname.split('/').filter(Boolean).length >= 2 ? url.href : '';
}
function normalize(project) {
  if (!project || typeof project.id !== 'string' || !project.id || typeof project.title !== 'string' || !project.title.trim() ||
      !Number.isInteger(project.minutes) || project.minutes < 1 || project.minutes > 180 ||
      !Array.isArray(project.steps) || project.steps.length !== stages.length) throw new Error('Invalid project');
  const steps = project.steps.map(step => {
    if (!step || !Object.hasOwn(statuses,step.status)) throw new Error('Invalid step');
    const percent = Number.isInteger(step.progress) ? Math.max(0,Math.min(99,step.progress)) : 0;
    return {status:step.status, progress:percentFor(step.status,percent), notes:typeof step.notes === 'string' ? step.notes.slice(0,4000) : '',link:webUrl(step.link),skillUrl:githubUrl(step.skillUrl),script:typeof step.script === 'string' ? step.script.slice(0,64000) : ''};
  });
  return {...emptyProject(project.id,project.title.trim().slice(0,120),project.minutes,project.language === 'Tiếng Việt' ? 'Tiếng Việt' : 'Tiếng Anh',coverAssets.includes(project.cover) ? project.cover : webUrl(project.cover)),channelId:typeof project.channelId === 'string' ? project.channelId : '',...(project.documentary===true?{documentary:true}:{}),...(project.direct===true && project.flowStyle ? {direct:true} : {}),...(project.flowStyle==='brick' || project.flowStyle==='photo' ? {flowStyle:project.flowStyle,flowCount:!project.direct&&Number.isInteger(project.flowCount)&&project.flowCount>=3&&project.flowCount<=12?project.flowCount:3} : {}),...(project.short===true ? {short:true,shortStyle:normalizedShortStyle(project.shortStyle)} : {}),steps};
}
function progressFor(project) {
  return Math.floor(project.steps.reduce((total,step) => total + step.progress,0)/stages.length);
}
function percentFor(status,percent) {
  if (status === 'done') return 100;
  if (status === 'active' || status === 'review') return percent;
  return 0;
}
function category(project) {
  if (project.steps.every(step => step.status === 'done')) return 'finished';
  if (project.steps.some(step => step.status === 'review')) return 'review';
  return project.steps.some(step => step.status !== 'pending') ? 'ongoing' : 'new';
}
function notify(text) {
  const notice = $('notice');
  notice.textContent = text;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 4500);
}
function save(next) {
  try {
    localStorage.setItem(storageKey,JSON.stringify(next));
  } catch {
    notify('Trình duyệt không lưu được dữ liệu. Kiểm tra dung lượng hoặc quyền lưu trữ.');
    return false;
  }
  projects = next;
  render();
  return true;
}
const originalSampleVersions = new Map(
  originalSampleProjects().map(project => [project.id, JSON.stringify(normalize(project))])
);

function parseProjects(json) {
  return JSON.parse(json).map(normalize).filter(project => {
    const original = originalSampleVersions.get(project.id);
    return !original || JSON.stringify(project) !== original;
  });
}
function loadProjects() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return parseProjects(saved);
  } catch {
    notify('Không đọc được dữ liệu đã lưu. Bạn có thể nhập lại từ bản sao.');
  }
  return [];
}
function el(tag,className,text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function render() {
  renderTabs();
  const scoped = projects.filter(project => (project.channelId || '') === activeChannel);
  $('total').textContent = scoped.length;
  for (const key of ['ongoing','review','finished']) $(key).textContent = scoped.filter(project => category(project) === key).length;
  const filter = $('filter').value;
  const term = $('search').value.trim().toLocaleLowerCase('vi');
  const shown = scoped.filter(project => project.title.toLocaleLowerCase('vi').includes(term) && (filter === 'all' || category(project) === filter));
  board.replaceChildren(...shown.map(renderProject));
  if (!shown.length) board.append(el('p','empty',scoped.length ? 'Không tìm thấy video phù hợp.' : 'Hãy thêm video để bắt đầu.'));
  document.dispatchEvent(new Event('studio-channel-rendered'));
}
function renderProject(project) {
  const article = el('article','project');
  const intro = el('div','project-info');
  const fallback = () => el('span','cover cover-empty',project.title.trim().slice(0,2).toUpperCase());
  let cover = fallback();
  if (project.cover) {
    cover = el('img','cover');
    cover.alt = '';
    cover.referrerPolicy = 'no-referrer';
    cover.addEventListener('error',() => cover.replaceWith(fallback()),{once:true});
    cover.src = project.cover;
  }
  const title = el('div');
  title.append(el('h3','',project.title),el('p','',(project.short ? '30 giây · Shorts · ' : project.minutes + ' phút · ') + project.language));
  const summary = el('div','summary');
  const edit = el('button','quiet','Chỉnh sửa');
  edit.type = 'button';
  edit.setAttribute('aria-label','Chỉnh sửa ' + project.title);
  edit.addEventListener('click',() => openVideo(project));
  summary.append(el('span','',progressFor(project) + '% tổng tiến độ'),edit);
  intro.append(cover,title,summary);

  const list = el('ol','steps');
  list.setAttribute('aria-label','Các bước sản xuất');
  project.steps.forEach((step,index) => {
    const item = el('li',project.steps[index-1]?.status === 'done' ? 'connected' : '');
    const button = el('button','stage ' + step.status);
    button.type = 'button';
    const label = stages[index][0];
    const percent = ['active','review'].includes(step.status) ? step.progress + '%' : String(index + 1);
    button.setAttribute('aria-label',label + ' · ' + statuses[step.status] + ' · ' + step.progress + '%');
    button.append(el('span','mark',step.status === 'done' ? '✓' : percent),el('span','step-label',label));
    if (!['pending','done'].includes(step.status)) button.append(el('span','step-note',statuses[step.status]));
    button.addEventListener('click',() => openStep(project,index));
    item.append(button);
    list.append(item);
  });
  if (project.flowStyle) {
    const hasVideo=project.steps[4].status==='done';
    const inboxButton=el('button','quiet inbox-row',project.direct ? (hasVideo ? 'Bộ ảnh' : 'Mở cảnh') : (hasVideo ? 'Bộ ảnh Flow' : 'Nhận ảnh Flow'));
    inboxButton.type='button';
    inboxButton.addEventListener('click',()=>flowInbox.open(project.id));
    intro.append(inboxButton);
  }
  if(project.documentary){
    const b=el('button','quiet','Hồ sơ phim dài');
    b.type='button';b.onclick=()=>films.open(project.id);intro.append(b);
  }
  article.append(intro,list);
  if (project.steps[4].status === 'done' || project.steps[4].link || project.steps[5].status === 'done') {
    const actions = el('div','row-actions');
    const preview = el('button','secondary','Xem bản dựng');
    preview.type = 'button';
    preview.setAttribute('aria-label','Xem bản dựng ' + project.title);
    preview.addEventListener('click',() => showRowPreview(project));
    actions.append(preview);
    article.append(actions);
  }
  return article;
}
let rowPreviewUrl;
let rowPreviewRequest;
const rowPreviewDialog = $('row-preview');
rowPreviewDialog.addEventListener('close',() => {
  rowPreviewRequest = undefined;
  const player = $('row-preview-video');
  player.pause();
  player.removeAttribute('src');
  player.hidden = true;
  if (rowPreviewUrl) URL.revokeObjectURL(rowPreviewUrl);
  rowPreviewUrl = undefined;
});

async function showRowPreview(project) {
  const request = Symbol();
  rowPreviewRequest = request;
  const status = $('row-preview-status');
  const player = $('row-preview-video');
  const download = $('row-preview-download');
  const fallback = $('row-preview-link');
  const link = webUrl(project.steps[4].link);
  $('row-preview-title').textContent = project.title;
  status.textContent = 'Đang tìm bản dựng…';
  player.hidden = download.hidden = fallback.hidden = true;
  if (link) fallback.href = link;
  rowPreviewDialog.showModal();
  let blob;
  try {blob = await studioProduction.read(project.id);} catch {}
  if (rowPreviewRequest !== request || !rowPreviewDialog.open) return;
  if (!blob?.size) {
    status.textContent = link ? 'Mở link đã lưu để xem bản dựng.' : 'Trình duyệt này chưa có tệp bản dựng. Hãy mở trên máy đã dựng hoặc chạy lại từ bước Kịch bản.';
    fallback.hidden = !link;
    return;
  }
  rowPreviewUrl = URL.createObjectURL(blob);
  player.src = download.href = rowPreviewUrl;
  const aspect=project.flowStyle ? (project.short ? '-9x16' : '-16x9') : '';
  download.download = project.title.replace(/[<>:"/\\|?*]/g,'-') + aspect + (blob.type.startsWith('video/mp4') ? '.mp4' : '.webm');
  player.hidden = download.hidden = false;
  status.textContent = '';
}

function openVideo(project) {
  currentProject = project?.id;
  videoForm.reset();
  $('delete-video').hidden = !project;
  const field = videoForm.elements.channelId;
  field.replaceChildren(new Option('Chưa phân kênh',''),...channelProfiles().map(c => new Option(c.name,c.id)));
  field.value = project ? project.channelId || '' : activeChannel;
  $('video-heading').textContent = project ? 'Chỉnh sửa video' : 'Thêm video';
  if (project) {
    for (const key of ['title','minutes','language','cover']) videoForm.elements[key].value = key === 'cover' && coverAssets.includes(project.cover) ? '' : project[key];
  }
  videoDialog.showModal();
}
function updateProgressInput() {
  const status = stepForm.elements.status.value;
  const field = stepForm.elements.progress;
  field.disabled = !['active','review'].includes(status);
  field.max = status === 'done' ? '100' : '99';
  field.value = percentFor(status,Math.min(99,Number(field.value)));
}
function updateSkillPanel() {
  const fields = stepForm.elements;
  const external = fields.skillMode.value === 'external';
  $('default-skill').hidden = external;
  $('external-skill').hidden = !external;
  fields.skillUrl.disabled = !external;
  fields.skillUrl.required = external;
  fields.skillUrl.setCustomValidity('');
  $('skill-detail').textContent = external ? 'Link được lưu cho bước này. Chạy skill trên máy xử lý đã cài đặt.' : skillCatalog[currentStep][3];
}
function openStep(project,index) {
  currentProject = project.id;
  currentStep = index;
  const step = project.steps[index];
  $('step-heading').textContent = stages[index][0];
  $('step-video').textContent = project.title;
  $('step-help').textContent = stages[index][1];
  const skillKey = {0:'script',2:'voice',3:'visual'}[index];
  const currentSkill = $('step-channel-skill');
  currentSkill.hidden = !project.channelId || !skillKey;
  if (!currentSkill.hidden) currentSkill.textContent = 'Skill của kênh: ' + workflowOptions[skillKey][profileWorkflow(project.channelId)[skillKey]];
  for (const key of ['status','progress','link','notes']) stepForm.elements[key].value = step[key];
  $('step-link').hidden = !step.link;
  $('step-link').href = step.link || '#';
  const visual=project.flowStyle ? 'flow' : profileWorkflow(project.channelId).visual;
  const blenderVisual=index===3 && visual==='blender';
  const flowArchive=$('flow-archive');
  flowArchive.hidden=!!project.flowStyle || index!==3 || !['auto','flow'].includes(visual);
  flowArchive.open=false;
  const [slug,title,source] = project.direct && index===3
    ? ['hinh-anh','Minh họa trong Xưởng phim','https://www.naturalearthdata.com/']
    : blenderVisual
    ? ['blender','Blender · Chuyển động 3D','https://docs.blender.org/manual/en/latest/']
    : skillCatalog[index];
  $('skill-guide').textContent = title;
  $('skill-guide').href = 'skills/' + slug + '.md';
  $('skill-source').href = source;
  stepForm.elements.skillMode.value = step.skillUrl ? 'external' : 'default';
  stepForm.elements.skillUrl.value = step.skillUrl || '';
  updateSkillPanel();
  if (project.direct && index===3) $('skill-detail').textContent='Mở bộ ảnh để tải ZIP hoặc dùng ảnh khác cho video.';
  updateProgressInput();
  $('youtube-open').hidden = index !== 6;
  const blenderExample=$('blender-example');
  blenderExample.hidden=index!==3 || !!project.flowStyle;
  blenderExample.open=false;
  $('blender-example-status').textContent='';
  $('flow-direct').hidden = index !== 3 || blenderVisual || !!project.direct;
  $('flow-shortcut').hidden = project.flowStyle ? ![0,2,3].includes(index) : ![2,3].includes(index);
  $('flow-shortcut').textContent=project.flowStyle ? 'Mở bộ ảnh của tập' : 'Chuẩn bị hình và giọng cho tập';
  if (project.flowStyle && [0,2,3].includes(index)) {
    currentSkill.hidden=true;
    $('step-help').textContent='Tập dùng bộ '+(project.flowCount||3)+' ảnh. Lưu thay đổi lời dẫn trước khi mở lại bộ ảnh.';
  }
  openProduction(project,index);
  stepDialog.showModal();
}
function inputUrl(field) {
  const raw = field.value.trim();
  const url = webUrl(raw);
  if (raw && !url) {
    field.setCustomValidity('Nhập link bắt đầu bằng https:// hoặc http://.');
    field.reportValidity();
    return null;
  }
  return url;
}
let projects = loadProjects();
$('add').addEventListener('click',() => openVideo());
$('search').addEventListener('input',render);
$('filter').addEventListener('change',render);
stepForm.elements.status.addEventListener('change',updateProgressInput);
stepForm.elements.skillMode.addEventListener('change',updateSkillPanel);
document.querySelectorAll('.close').forEach(button => button.addEventListener('click',() => button.closest('dialog').close()));
document.querySelectorAll('input[type=url],input[name=title]').forEach(input => input.addEventListener('input',() => input.setCustomValidity('')));

videoForm.addEventListener('submit',event => {
  event.preventDefault();
  const fields = videoForm.elements;
  const title = fields.title.value.trim();
  if (!title) {
    fields.title.setCustomValidity('Nhập tên video.');
    fields.title.reportValidity();
    return;
  }
  const cover = inputUrl(fields.cover);
  if (cover === null) return;
  const original = projects.find(project => project.id === currentProject);
  if (original?.flowStyle && original.id===productionJob) {
    notify('Hãy dừng chờ ảnh hoặc đợi dựng xong trước khi đổi thông tin tập.');
    return;
  }
  const id = original?.id ?? crypto.randomUUID();
  const project = emptyProject(id,title,Number(fields.minutes.value),fields.language.value,cover || (coverAssets.includes(original?.cover) ? original.cover : ''));
  project.channelId = fields.channelId.value;
  if (original) {
    project.steps = original.steps;
    if (original.flowStyle) Object.assign(project,{flowStyle:original.flowStyle,flowCount:original.flowCount||3});
    if(original.documentary)project.documentary=true;
    if (original.direct) project.direct=true;
    if (original.short) Object.assign(project,{short:true,shortStyle:normalizedShortStyle(original.shortStyle)});
  }
  const next = original ? projects.map(item => item.id === id ? project : item) : [project,...projects];
  if (save(next)) {
    videoDialog.close();
    if (!original || (original.channelId || '') !== project.channelId) {
      activeChannel = project.channelId;
      try {localStorage.setItem(tabKey,JSON.stringify(activeChannel));} catch {}
      $('search').value = '';
      $('filter').value = 'all';
      render();
    }
    notify('Đã lưu video.');
  }
});
$('delete-video').addEventListener('click',async () => {
  const project = projects.find(item => item.id === currentProject);
  if (!project) return;
  if (productionJob === project.id) {
    notify('Video đang được dựng. Hãy thử xóa sau khi dựng xong.');
    return;
  }
  if (!window.confirm('Xóa “' + project.title + '” khỏi Xưởng phim, cùng kịch bản, tiến độ và bản dựng lưu trong trình duyệt?')) return;
  if (!save(projects.filter(item => item.id !== project.id))) return;
  videoDialog.close();
  if (project.flowStyle) flowInbox.dismiss(project.id);
  if (productionUrl) {
    URL.revokeObjectURL(productionUrl);
    productionUrl = undefined;
  }
  try {
    await studioProduction.remove(project.id);
    if(project.documentary){await films.remove(project.id);if(!productionJob)$('film-work').hidden=true;}
    notify('Đã xóa video khỏi Xưởng phim.');
  } catch {
    notify('Đã xóa khỏi danh sách. Trình duyệt chưa xóa được tệp bản dựng.');
  }
});
stepForm.addEventListener('submit',event => {
  event.preventDefault();
  const fields = stepForm.elements;
  const link = inputUrl(fields.link);
  if (link === null) return;
  const status = fields.status.value;
  const skillUrl = fields.skillMode.value === 'external' ? githubUrl(fields.skillUrl.value) : '';
  if (fields.skillMode.value === 'external' && !skillUrl) {
    fields.skillUrl.setCustomValidity('Nhập link HTTPS đến kho hoặc thư mục skill trên GitHub.');
    fields.skillUrl.reportValidity();
    return;
  }
  if (productionJob===currentProject && projects.find(p=>p.id===currentProject)?.flowStyle) {
    notify('Hãy dừng chờ ảnh hoặc đợi dựng xong trước khi sửa bước này.');
    return;
  }
  const step = {status,progress:percentFor(status,Number(fields.progress.value)),notes:fields.notes.value.trim(),link,skillUrl,script:currentStep === 0 ? $('production-script').value.trim() : undefined};
  const next = projects.map(project => project.id === currentProject
    ? {...project,steps:project.steps.map((item,index) => index === currentStep ? step : item)}
    : project);
  if (save(next)) {
    stepDialog.close();
    notify('Đã cập nhật bước sản xuất.');
  }
});
$('export').addEventListener('click',() => {
  const data = new Blob([JSON.stringify(projects,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(data);
  const link = el('a');
  link.href = url;
  link.download = 'xuong-phim-lich-su.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
$('import').addEventListener('change',async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const incoming = parseProjects(await file.text());
    const merged = new Map(projects.map(project => [project.id,project]));
    for (const project of incoming) {
      if (!merged.has(project.id)) merged.set(project.id,project);
      else if (JSON.stringify(merged.get(project.id)) !== JSON.stringify(project)) {
        const copy = {...project,id:crypto.randomUUID()};
        merged.set(copy.id,copy);
      }
    }
    if (save([...merged.values()])) notify('Đã nhập bản sao.');
  } catch {
    notify('Bản sao không hợp lệ. Hãy chọn tệp JSON đã tải từ bảng này.');
  }
});
render();

$('youtube-open').addEventListener('click', () => {
  const project = projects.find(item => item.id === currentProject);
  const existing = project.steps[6].link;
  stepDialog.close();
  document.dispatchEvent(new CustomEvent('studio-youtube-open',{detail:{
    title:project.title,
    existing,
    projectId:project.steps[5].status === 'done' ? project.id : undefined,
    channelId:project.channelId || '',
    onUploaded(receipt) {
      const next = projects.map(item => item.id === project.id ? {
        ...item,
        steps:item.steps.map((step,index) => index === 6 ? {
          ...step,status:'done',progress:100,link:receipt.url,
          notes:[step.notes,receipt.summary].filter(Boolean).join('\n').slice(-4000)
        } : step)
      } : item);
      return save(next);
    }
  }}));
});

$('flow-shortcut').addEventListener('click',() => {
  const project = projects.find(item => item.id === currentProject);
  if (!project) return;
  stepDialog.close();
  if (project.flowStyle) { flowInbox.open(project.id); return; }
  openStep(project,0);
  $('flow-settings').open = true;
});

$('blender-example').addEventListener('toggle',()=>{
  if (!$('blender-example').open) $('blender-example-player').pause();
});
stepDialog.addEventListener('close',()=>$('blender-example-player').pause());

$('blender-use-example').addEventListener('click',async () => {
  const id=currentProject;
  const project=projects.find(item=>item.id===id);
  if (!project) return;
  const status=$('blender-example-status');
  const mode=profileWorkflow(project.channelId).visual;
  if (!['auto','blender'].includes(mode)) {
    status.textContent='Chọn hình ảnh “Clip xuất từ Blender” trong hồ sơ kênh để dùng clip này khi dựng.';
    return;
  }
  const button=$('blender-use-example');
  button.disabled=true;
  const report=message=>{
    if (currentProject===id && currentStep===3) status.textContent=message;
  };
  try {
    const saved=await studioProduction.readScenes(id);
    if (saved?.length && !confirm('Thay cảnh đã lưu của tập bằng clip mẫu Blender?')) return;
    report('Đang tải clip mẫu…');
    const response=await fetch('blender/hanoi-1995.mp4?v=2',{signal:AbortSignal.timeout(15000)});
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('video/')) throw new Error('Không tải được clip mẫu.');
    const blob=await response.blob();
    if (!blob.size || !projects.some(item=>item.id===id)) return;
    if (productionJob===id) {
      report('Tập đang được dựng. Hãy lưu clip sau khi dựng xong.');
      return;
    }
    await studioProduction.saveScenes(id,[new File([blob],'01-hanoi-1995-blender.mp4',{type:'video/mp4'})]);
    if ($('production-script').dataset.project===id) $('flow-media').value='';
    report('Đã lưu clip cho tập này. Mở Kịch bản và bấm Lưu và chạy để ghép với lời dẫn.');
  } catch {
    report('Chưa lưu được clip mẫu. Bạn có thể tải MP4 và nhập thủ công.');
  } finally {
    button.disabled=false;
  }
});
