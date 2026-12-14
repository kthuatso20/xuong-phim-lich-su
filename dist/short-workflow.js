'use strict';

const shortVisualStyles={
  motion:'Hoạt hình 3D · 9:16',
  motionWide:'Hoạt hình 3D · 16:9',
  timeline:'Đồ họa lịch sử',
  flow:'Bộ ảnh Google Flow',
  brick:'Lắp ghép 3D',
  'openai-photo':'Cảnh điện ảnh OpenAI',
  'openai-brick':'Lắp ghép 3D OpenAI'
};
const imageApi='/api/short-images';
const normalizedShortStyle=style=>Object.hasOwn(shortVisualStyles,style) ? style : 'timeline';
const usesOpenAI=style=>style==='openai-photo' || style==='openai-brick';

function shortRecord(record) {
  const sentences=[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(record.script)]
    .map(part=>part.segment.replace(/\s+/g,' ').trim()).filter(Boolean);
  const selected=[];
  let words=0;
  for (const sentence of sentences) {
    const count=sentence.split(/\s+/).length;
    if (words+count>74) break;
    selected.push(sentence);
    words+=count;
  }
  if (!selected.length) throw new Error('Chưa tạo được lời dẫn ngắn từ nguồn này. Hãy thử một chủ đề cụ thể hơn.');
  return {...record,script:selected.join('\n')};
}

async function checkShortImages() {
  try {
    const response=await fetch(imageApi,{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (response.ok) return (await response.json()).state;
  } catch {}
  return 'setup';
}

function shortRenderOptions(record,style,voice,progress) {
  return {
    narrate:workflowNarrator({voice},progress),
    fallbackVoice:()=>progress('Kokoro chưa tải được. Đang tạo giọng dự phòng…'),
    graphics:()=>makeShortGraphics(record(),style,progress),
    portrait:style!=='motionWide',
    duration:30
  };
}

async function makeShortGraphics(record,style,progress) {
  if(style==='motion'||style==='motionWide'){
    progress('Đang dựng chuyển động nhân vật và xe trong không gian 3D…');
    const {createMotion}=await import('./motion.js');
    try{return style==='motionWide'?createMotion(record,960,540):createMotion(record);}
    catch(error){throw Error('Không khởi tạo được đồ họa 3D. Kiểm tra WebGL 2 và tăng tốc đồ họa của trình duyệt. '+error.message);}
  }
  const {makeTimelineGraphics,makeImageGraphics}=await import('./short-graphics.js');
  if (style==='timeline') return makeTimelineGraphics(record);
  if (style==='brick') {
    const {createTopicGraphics}=await import('./topic-graphics.js?v=2');
    return createTopicGraphics(record,{width:720,height:1280});
  }
  const narration=record.script.split('\n');
  const images=[];
  try {
    for (let scene=0;scene<3;scene++) {
      progress('Đang tạo ảnh OpenAI '+(scene+1)+'/3…');
      const count=Math.max(1,Math.ceil(narration.length/3));
      const start=Math.floor(scene*narration.length/3);
      const detail=narration.slice(start,start+count).join(' ');
      const response=await fetch(imageApi,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({title:record.title,detail,style,scene}),
        signal:AbortSignal.timeout(150000)
      });
      if (!response.ok) {
        const error=await response.json().catch(()=>({}));
        throw new Error(error.message || 'Không nhận được ảnh OpenAI cho cảnh '+(scene+1)+'.');
      }
      const image=new Image();
      image.src=URL.createObjectURL(await response.blob());
      images.push(image);
      await image.decode();
    }
    return makeImageGraphics(record,images);
  } catch(error) {
    images.forEach(image=>URL.revokeObjectURL(image.src));
    throw error;
  }
}
