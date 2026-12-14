// All files used here are served by the studio. No user prompts or keys are sent to an image service.
const asset = name => new URL('./topic-scenes/'+name,import.meta.url);
const archive = [
  {title:'The Berlin Airlift',files:['arrival.png','unload.png','relief.png']},
  {title:'From War to Diplomacy · Hanoi, 1995–2000',files:['01-hanoi.jpg','02-hanoi.jpg','04-hanoi.jpg']}
];

async function local(name) {
  const response=await fetch(asset(name),{signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error('Thiếu tệp '+name);
  return response;
}
async function collection(project,progress) {
  const selected=archive.find(item=>item.title===project.title);
  if (!selected) return;
  const files=[];
  for (const [i,name] of selected.files.entries()) {
    progress('Đang lấy ảnh minh họa '+(i+1)+'/3 từ thư viện…');
    const data=await (await local(name)).blob();
    if (!data.size || !/^image\/(png|jpeg)/.test(data.type)) throw new Error('Ảnh chưa sẵn sàng.');
    files.push(new File([data],'0'+(i+1)+'.'+name.split('.').at(-1),{type:data.type}));
  }
  return {files,origin:'Thư viện Xưởng phim · 3 ảnh minh họa AI đã chuẩn bị cho chủ đề này.'};
}

const aliases={
  DEU:'german|berlin|munich|prussia',FRA:'french|paris|normandy',GBR:'britain|british|england|london|united kingdom',
  USA:'u\\.s\\.|usa|united states|american|washington|pearl harbor|new york',VNM:'viet nam|saigon|hanoi|vietnamese|indochina',
  JPN:'japanese|hiroshima|nagasaki|tokyo',ITA:'rome|roman|italian|venice',RUS:'russian|moscow|soviet|ussr',
  CHN:'chinese|beijing|shanghai',IND:'indian|delhi',EGY:'egyptian|cairo|giza',GRC:'greek|athens',
  TUR:'ottoman|istanbul|constantinople',KOR:'seoul|south korea',ESP:'spanish|madrid',UKR:'kyiv|ukrainian',
  NLD:'dutch|amsterdam',POL:'polish|warsaw',KHM:'angkor|khmer',MEX:'aztec|mexican'
};

export function locations(countries,words) {
  const found=[];
  for(const c of countries) {
    const name=c.name.replace(/[^a-z0-9 -]/gi,'');
    if (name.length<3) continue;
    const test=new RegExp('(?:^|[^a-z])(?:'+name+(aliases[c.iso]?'|'+aliases[c.iso]:'')+')(?=$|[^a-z])','i');
    const pos=words.search(test);
    if (pos>=0) found.push({pos,c});
  }
  return found.sort((a,b)=>a.pos-b.pos).map(entry=>entry.c);
}
const rad=Math.PI/180;
function circle(ctx,x,y,r,color) {
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
export function globe(ctx,countries,cx,cy,r,focus,index) {
  ctx.save();
  ctx.translate(cx,cy);
  const lon0=focus ? focus.lon+[-16,6,19][index] : [-33,62,146][index];
  const lat0=rad*(focus ? Math.min(65,Math.max(-65,focus.lat+[9,-5,0][index])) : 20);
  const proj=(lon,lat)=>{
    const a=(lon-lon0)*rad,b=lat*rad;
    const k=Math.cos(b)*Math.cos(a);
    const z=Math.sin(lat0)*Math.sin(b)+Math.cos(lat0)*k;
    return [r*Math.cos(b)*Math.sin(a),r*(Math.sin(lat0)*k-Math.cos(lat0)*Math.sin(b)),z];
  };
  ctx.strokeStyle='rgba(214,189,136,.48)';
  ctx.lineWidth=1.2;
  for (const scale of [1.035,1.15]) {
    ctx.beginPath();ctx.arc(0,0,r*scale,0,2*Math.PI);ctx.stroke();
  }
  for(let j=0;j<180;j++) {
    const a=j*2*rad, d=r*(j%5===0?1.088:1.056);
    ctx.beginPath();ctx.moveTo(Math.sin(a)*r*1.035,Math.cos(a)*r*1.035);
    ctx.lineTo(Math.sin(a)*d,Math.cos(a)*d);ctx.stroke();
  }
  ctx.save();
  const ocean=ctx.createRadialGradient(-r*.4,-r*.6,1,0,0,r*1.2);
  ocean.addColorStop(0,'#356775');ocean.addColorStop(1,'#0d303d');
  circle(ctx,0,0,r,ocean);
  ctx.clip();
  // Clip each projected ring at the visible hemisphere. Short segments interpolate the limb.
  for(const country of countries) {
    const chosen=country===focus;
    ctx.strokeStyle=chosen?'#ffe8a1':'#3b6967';
    ctx.fillStyle=chosen?'#f9bc63':'#99b4a1';
    ctx.lineWidth=chosen?2:1;
    for(const ring of country.rings) {
      let started=false;
      ctx.beginPath();
      for(const [x,y] of ring) {
        const [px,py,z]=proj(x/20,y/20);
        if (z<0) continue;
        if (!started) {ctx.moveTo(px,py);started=true;}
        else ctx.lineTo(px,py);
      }
      if (started) {ctx.closePath();ctx.fill();ctx.stroke();}
    }
  }
  ctx.lineWidth=1.15;
  ctx.strokeStyle='rgba(226,231,203,.26)';
  function grid(meridian,n) {
    ctx.beginPath();let visible=false;
    for(let i=-180;i<=180;i+=2) {
      const [x,y,z]=meridian ? proj(n,i/2) : proj(i,n);
      if (z>0) {
        if (visible) ctx.lineTo(x,y); else ctx.moveTo(x,y);
      }
      visible=z>0;
    }
    ctx.stroke();
  }
  for(let i=-180;i<180;i+=15)grid(true,i);
  for(let i=-75;i<=75;i+=15)grid(false,i);
  const shade=ctx.createRadialGradient(-r*.30,-r*.32,r*.22,0,0,r*1.08);
  shade.addColorStop(0,'rgba(1,23,33,0)');shade.addColorStop(.74,'rgba(1,23,33,.12)');shade.addColorStop(.99,'rgba(1,23,33,.78)');
  circle(ctx,0,0,r,shade);
  ctx.restore();
  if (focus) {
    const [x,y]=proj(focus.lon,focus.lat);
    circle(ctx,x,y,r*.078,'rgba(255,194,102,.27)');
    circle(ctx,x,y,r*.036,'#122d35');circle(ctx,x,y,r*.022,'#ffda86');
  }
  ctx.restore();
}

function label(ctx,s,x,y,max,size,color,weight=700) {
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px system-ui, sans-serif';
  ctx.textAlign='left';ctx.fillText(s,x,y,max);
}

export function plate(canvas,topic,card,countries,i) {
  const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height,tall=w<h;
  const places=locations(countries,card.text+' '+topic);
  const focus=places[0];
  const year=card.text.match(/\b(?:1\d{3}|20\d{2})\b/)?.[0];
  const base=ctx.createLinearGradient(0,0,w,h);
  base.addColorStop(0,'#183e48');base.addColorStop(1,'#071924');
  ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
  const unit=Math.min(w,h)/1080;
  ctx.save();ctx.scale(unit,unit);
  ctx.strokeStyle='rgba(144,189,185,.09)';ctx.lineWidth=1;
  for (let x=0;x<w/unit;x+=48) {ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h/unit);ctx.stroke();}
  for (let y=0;y<h/unit;y+=48) {ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w/unit,y);ctx.stroke();}
  globe(ctx,countries,tall?540:1334,tall?867:510,tall?398:380,focus,i);
  const left=tall?86:134, top=tall?163:183;
  ctx.fillStyle='#f2b962';ctx.fillRect(left,top-26,52,6);
  label(ctx,'HISTORY    /    '+['CONTEXT','TURNING POINT','AFTERMATH'][i],left+76,top-14,605,29,'#edc992');
  const words=topic.split(/\s+/),limit=tall?905:730;
  let size=79,lines;
  do {
    ctx.font='800 '+size+'px system-ui, sans-serif';lines=[''];
    for(const word of words) {
      const last=lines.at(-1);
      const trial=(last+' '+word).trim();
      if(last && ctx.measureText(trial).width>limit) lines.push(word);
      else lines[lines.length-1]=trial;
    }
    if (lines.length<=(tall?3:4)) break;
    size-=4;
  } while(size>35);
  lines.forEach((line,j)=>label(ctx,line,left,top+(j+1)*size*1.1+15,limit,size,'#fff6e4',800));
  const y=tall?1434:719;
  label(ctx,year || '0'+(i+1),left,y,345,122,'#f9bf6c',800);
  label(ctx,(focus?.name||'World').toUpperCase(),left+360,y-55,limit-362,34,'#fef9e8');
  label(ctx,'MODERN GEOGRAPHY',left+360,y-12,limit-362,23,'#bad5cd',600);
  ctx.fillStyle='#cebd94';ctx.fillRect(left,y+48,limit,2);
  ctx.restore();
}

async function raster(canvas,index) {
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
  if(!blob?.size) throw new Error('Trình duyệt không xuất được ảnh.');
  return new File([blob],'0'+(index+1)+'.jpg',{type:blob.type});
}

export async function prepareScenes(project,cards,progress) {
  const brick=project.flowStyle==='brick';
  if (brick) {
    const picked=await collection(project,progress).catch(()=>null);
    if (picked) return picked;
  }
  progress('Đang chuẩn bị bản đồ và phân cảnh…');
  const {countries}=await (await local('atlas.json')).json();
  const canvas=document.createElement('canvas');
  canvas.width=project.short?1080:1920;
  canvas.height=project.short?1920:1080;
  const files=[];
  let renderer;
  if (brick) {
    try {
      const {createTopicGraphics}=await import('./topic-graphics.js?v=3');
      const style=/\b(astronaut|apollo|lunar|moon landing|spaceflight)\b/i.test(project.title+' '+project.steps[0].script)?'moon':'studio';
      renderer=await createTopicGraphics({title:project.title,style,credit:'STUDIO RECONSTRUCTION'},
        {width:canvas.width,height:canvas.height,illustration:true});
      for (const [i,card] of cards.entries()) {
        progress('Đang dựng cảnh lắp ghép '+(i+1)+'/3…');
        plate(canvas,project.title,card,countries,i);
        renderer.draw(canvas.getContext('2d'),[1.5,13.5,26][i],i,30);
        files.push(await raster(canvas,i));
      }
      return {files,origin:'Xưởng phim · 3 góc máy của mô hình 3D minh họa trong trình duyệt.'};
    } catch {files.length=0;}
    finally {renderer?.dispose();}
  }
  for (const [i,card] of cards.entries()) {
    progress('Đang vẽ bản đồ '+(i+1)+'/3…');
    plate(canvas,project.title,card,countries,i);
    files.push(await raster(canvas,i));
  }
  return {files,origin:(brick?'Thiết bị không dựng được 3D. ':'')+'Đồ họa bản đồ · Natural Earth. Dùng địa lý hiện nay để minh họa vị trí.'};
}
