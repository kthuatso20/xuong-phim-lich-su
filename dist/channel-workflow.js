'use strict';

const workflowPresets = {
  default:{script:'research',voice:'auto',visual:'auto'},
  history:{script:'research',voice:'kokoro',visual:'brick'},
  krog:{script:'manual',voice:'kokoro',visual:'stick'},
  flow:{script:'research',voice:'kokoro',visual:'flow'},
  blender:{script:'research',voice:'kokoro',visual:'blender'}
};
const workflowFields = {script:'scriptSkill',voice:'voiceSkill',visual:'visualSkill'};
const workflowOptions = {
  script:{research:'Tìm nguồn lịch sử',manual:'Lời dẫn riêng'},
  voice:{auto:'Giọng theo cách dựng',kokoro:'Kokoro',mespeak:'meSpeak',file:'MP3 hoặc WAV'},
  visual:{auto:'Hình theo cách dựng',brick:'Lắp ghép 3D',stick:'Người que 2D',flow:'Ảnh hoặc clip Flow',blender:'Clip từ Blender'}
};

function normalizeWorkflow(skills) {
  return Object.fromEntries(Object.keys(workflowFields).map(key=>[
    key,Object.hasOwn(workflowOptions[key],skills?.[key]) ? skills[key] : workflowPresets.default[key]
  ]));
}

function readWorkflowFields(fields) {
  return normalizeWorkflow(Object.fromEntries(Object.entries(workflowFields).map(([key,name])=>[key,fields[name].value])));
}

function fillWorkflowFields(fields,skills) {
  const workflow = normalizeWorkflow(skills);
  for (const [key,name] of Object.entries(workflowFields)) fields[name].value=workflow[key];
}

function profileWorkflow(channelId) {
  return normalizeWorkflow(channelProfiles().find(channel=>channel.id===channelId)?.skills);
}

function renderWorkflow(workflow,automatic) {
  return {
    ...workflow,
    voice:workflow.voice==='auto' ? (automatic?'kokoro':'mespeak') : workflow.voice,
    visual:workflow.visual==='auto' ? (automatic?'brick':'auto') : workflow.visual
  };
}

function workflowSummary(workflow) {
  return Object.keys(workflowFields).map(key=>workflowOptions[key][workflow[key]]).join(' · ');
}

function workflowNarrator(workflow,status) {
  return workflow.voice==='kokoro' ? lines=>topicNarration(lines,status) : undefined;
}

function workflowGraphics(workflow,record) {
  return workflow.visual==='brick' ? async ()=>{
    const {createTopicGraphics}=await import('./topic-graphics.js');
    return createTopicGraphics(record());
  } : undefined;
}

function workflowNeedsMedia(workflow) {
  return workflow.visual==='flow' || workflow.visual==='blender';
}

function isBlenderClip(file) {
  return Boolean(file?.size) && /\.(?:mp4|webm)$/i.test(file.name || '');
}
