import {ZipReader,ZipWriter,BlobReader,BlobWriter} from './vendor/zip-native-2.25.1.mjs';

const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const maxSize=24*1024*1024;
export const imageType=name=>types[name.match(/\.(jpe?g|webp|png)$/i)?.[1].toLowerCase()];
const sceneNo=name=>Number(name.match(/^(?:scene[-_ ]*|cảnh[-_ ]*)?0*(\d{1,2})(?=\.|[ _-])/i)?.[1]??NaN);

export function ordered(files,count=3) {
  if (!Number.isInteger(count)||count<3||count>12||files.reduce((n,f)=>n+f.size,0)>79*1024*1024) throw Error('Cần 3–12 ảnh, tổng tối đa 79 MB.');
  const indexes=Array.from({length:count},(_,i)=>i+1);
  if (files.length!==count) throw new Error('Cần đúng '+count+' ảnh cho một tập. Đã nhận '+files.length+' ảnh.');
  if (files.some(f=>!f.size || f.size>maxSize || !imageType(f.name)))
    throw new Error('Dùng ảnh JPG, PNG hoặc WebP đã tải xong, tối đa 24 MB mỗi ảnh.');
  const named=files.map(f=>sceneNo(f.name));
  if (named.some(n=>n>=1 && n<=count)) {
    if (!indexes.every(n=>named.includes(n)))
      throw new Error('Số cảnh bị trùng hoặc thiếu. Hãy đặt tên ảnh từ 01 đến '+count+'.');
    return indexes.map(n=>files[named.indexOf(n)]);
  }
  if (new Set(files.map(f=>f.lastModified)).size!==count)
    throw new Error('Không phân biệt được thời gian tải. Đặt tên ảnh theo số cảnh rồi thử lại.');
  return [...files].sort((a,b)=>a.lastModified-b.lastModified);
}

export async function folderFiles(handle,count=3) {
  const files=[];
  for await (const item of handle.values()) {
    if (item.kind!=='file' || item.name.startsWith('.') || (!imageType(item.name) && !/\.zip$/i.test(item.name))) continue;
    if (files.length && (/\.zip$/i.test(item.name) || /\.zip$/i.test(files[0].name)))
      throw new Error('Thư mục có lẫn nhiều bộ ảnh. Chỉ để một bộ ảnh hoặc một ZIP riêng trong thư mục.');
    if (files.length===count) throw new Error('Thư mục có hơn '+count+' ảnh. Chọn thư mục riêng hoặc chọn đúng '+count+' ảnh.');
    files.push(await item.getFile());
  }
  return files;
}

export function snapshot(files) {
  return JSON.stringify(files.map(f=>[f.name,f.size,f.lastModified]).sort(([a],[b])=>a.localeCompare(b)));
}

export async function unpack(archive) {
  if (!archive?.size || archive.size>80*1024*1024) throw new Error('Chọn ZIP tối đa 80 MB, chứa 3–12 ảnh.');
  const reader=new ZipReader(new BlobReader(archive),{useWebWorkers:false});
  try {
    const entries=(await reader.getEntries()).filter(entry=>!entry.directory && imageType(entry.filename) &&
      !entry.filename.split('/').some(part=>part.startsWith('.') || part==='__MACOSX'));
    const records=ordered(entries.map(entry=>({
      name:entry.filename.split('/').pop(),size:entry.uncompressedSize,
      lastModified:entry.lastModDate?.getTime()||0,entry
    })),entries.length);
    const files=[];
    for (const {entry,name,size,lastModified} of records) {
      if (entry.encrypted) throw new Error('Hãy giải nén tệp có mật khẩu trước khi chọn ảnh.');
      const writer=new BlobWriter(imageType(name));
      const sink=writer.writable.getWriter();
      let total=0;
      const bounded=new WritableStream({write(bytes){
        total+=bytes.byteLength;
        if (total>size || total>maxSize) throw new Error('Ảnh trong ZIP vượt dung lượng.');
        return sink.write(bytes);
      },close:()=>sink.close(),abort:reason=>sink.abort(reason)});
      await entry.getData(bounded,{checkSignature:true,useWebWorkers:false});
      if (total!==size) throw new Error('Ảnh trong ZIP chưa đầy đủ.');
      files.push(new File([await writer.getData()],name,{type:imageType(name),lastModified}));
    }
    return files;
  } finally {await reader.close();}
}

export async function pack(project,cards,files,imageSource='') {
  const writer=new ZipWriter(new BlobWriter('application/zip'),{useWebWorkers:false,level:0});
  const entries=[];
  for (const [i,file] of ordered(files,cards.length).entries()) {
    const name=String(i+1).padStart(2,'0')+'.'+file.name.split('.').pop().toLowerCase();
    await writer.add(name,new BlobReader(file));
    entries.push({file:name,...cards[i]});
  }
  const story={title:project.title,imageSource,format:project.short?'9:16':'16:9',style:project.flowStyle,
    script:project.steps[0].script,source:project.steps[0].link,scenes:entries};
  await writer.add('storyboard.json',new BlobReader(new Blob([JSON.stringify(story,null,2)],{type:'application/json'})));
  return writer.close();
}

export function storyboard(project) {
  const script=project.steps[0].script.trim();
  if (!script) throw new Error('Hãy thêm lời dẫn trong bước Kịch bản trước khi nhận ảnh.');
  const count=project.flowCount||3;
  const groups=script.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const parts=groups.length>=count ? groups : script.split(/\s+/);
  const cuts=[0];
  for (let i=1;i<count;i++) {
    const sizes=parts.map(line=>line.split(/\s+/).length);
    const target=sizes.reduce((a,b)=>a+b,0)*i/count;
    let cut=cuts.at(-1)+1;
    const score=n=>Math.abs(sizes.slice(0,n).reduce((a,b)=>a+b,0)-target);
    while (cut<parts.length-(count-i) && score(cut+1)<score(cut)) cut++;
    cuts.push(cut);
  }
  cuts.push(parts.length);
  const style=project.flowStyle==='brick'
    ? 'A detailed miniature set made of interlocking plastic bricks, original toy figures, realistic depth, glossy molded plastic, warm side light'
    : 'A cinematic historical reconstruction, lifelike environment, fine film grain, natural light, realistic materials';
  const framing=['Wide establishing view of the setting','Medium view focused on the central action','Closing view showing the outcome'];
  const shots=['Street-level wide shot','Close-up of a period detail','Overhead view of the surroundings','Over-the-shoulder view','Low-angle view','Side profile of people in the scene','Panoramic landscape','Close-up of faces','High-angle view of daily life'];
  framing.splice(2,0,...shots.slice(0,count-3));
  const sentences=script.match(/[^.!?]+[.!?]*/g)||groups;
  return framing.map((frame,i)=>{
    const text=parts.slice(cuts[i],cuts[i+1]).join(' ') || script;
    const prompt=[style+'.',project.short?'Vertical composition, 9:16.':'Wide composition, 16:9.',
      'Historical context: '+project.title+'.',frame+'.',count===3?text:sentences[Math.floor(i*sentences.length/count)].trim(),
      'Keep key subjects in the central third, lower fifth clear for subtitles. Period-appropriate architecture, clothing and props. Consistent color palette and character design. No lettering, labels, logos or watermark.'].join(' ');
    return {text:count===3?text:sentences[Math.floor(i*sentences.length/count)].trim(),prompt};
  });
}
