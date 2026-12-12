import {ZipReader,ZipWriter,BlobReader,BlobWriter} from './vendor/zip-native-2.25.1.mjs';

const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const maxSize=24*1024*1024;
export const imageType=name=>types[name.match(/\.(jpe?g|webp|png)$/i)?.[1].toLowerCase()];
const sceneNo=name=>Number(name.match(/^(?:scene[-_ ]*|cảnh[-_ ]*)?0*(\d{1,2})(?=\.|[ _-])/i)?.[1]??NaN);

export function ordered(files) {
  if (files.length!==3) throw new Error('Cần đúng 3 ảnh cho một tập. Đã nhận '+files.length+' ảnh.');
  if (files.some(f=>!f.size || f.size>maxSize || !imageType(f.name)))
    throw new Error('Dùng ảnh JPG, PNG hoặc WebP đã tải xong, tối đa 24 MB mỗi ảnh.');
  const named=files.map(f=>sceneNo(f.name));
  if (named.some(n=>n>=1 && n<=3)) {
    if (![1,2,3].every(n=>named.includes(n)))
      throw new Error('Số cảnh bị trùng hoặc thiếu. Hãy đặt tên cả ba ảnh là 01, 02, 03.');
    return [1,2,3].map(n=>files[named.indexOf(n)]);
  }
  if (new Set(files.map(f=>f.lastModified)).size!==3)
    throw new Error('Không phân biệt được thời gian tải. Đặt tên ảnh 01, 02 và 03 rồi thử lại.');
  return [...files].sort((a,b)=>a.lastModified-b.lastModified);
}

export async function folderFiles(handle) {
  const files=[];
  for await (const item of handle.values()) {
    if (item.kind!=='file' || item.name.startsWith('.') || (!imageType(item.name) && !/\.zip$/i.test(item.name))) continue;
    if (files.length && (/\.zip$/i.test(item.name) || /\.zip$/i.test(files[0].name)))
      throw new Error('Thư mục có lẫn nhiều bộ ảnh. Chỉ để 3 ảnh hoặc một ZIP riêng trong thư mục.');
    if (files.length===3) throw new Error('Thư mục có hơn 3 ảnh. Chọn thư mục riêng hoặc chọn đúng 3 ảnh.');
    files.push(await item.getFile());
  }
  return files;
}

export function snapshot(files) {
  return JSON.stringify(files.map(f=>[f.name,f.size,f.lastModified]).sort(([a],[b])=>a.localeCompare(b)));
}

export async function unpack(archive) {
  if (!archive?.size || archive.size>80*1024*1024) throw new Error('Chọn ZIP tối đa 80 MB, chứa đúng 3 ảnh.');
  const reader=new ZipReader(new BlobReader(archive),{useWebWorkers:false});
  try {
    const entries=(await reader.getEntries()).filter(entry=>!entry.directory && imageType(entry.filename) &&
      !entry.filename.split('/').some(part=>part.startsWith('.') || part==='__MACOSX'));
    const records=ordered(entries.map(entry=>({
      name:entry.filename.split('/').pop(),size:entry.uncompressedSize,
      lastModified:entry.lastModDate?.getTime()||0,entry
    })));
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
  for (const [i,file] of ordered(files).entries()) {
    const name='0'+(i+1)+'.'+file.name.split('.').pop().toLowerCase();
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
  const groups=script.split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const parts=groups.length>=3 ? groups : script.split(/\s+/);
  const cuts=[0];
  for (let i=1;i<3;i++) {
    const sizes=parts.map(line=>line.split(/\s+/).length);
    const target=sizes.reduce((a,b)=>a+b,0)*i/3;
    let cut=cuts.at(-1)+1;
    const score=n=>Math.abs(sizes.slice(0,n).reduce((a,b)=>a+b,0)-target);
    while (cut<parts.length-(3-i) && score(cut+1)<score(cut)) cut++;
    cuts.push(cut);
  }
  cuts.push(parts.length);
  const style=project.flowStyle==='brick'
    ? 'A detailed miniature set made of interlocking plastic bricks, original toy figures, realistic depth, glossy molded plastic, warm side light'
    : 'A cinematic historical reconstruction, lifelike environment, fine film grain, natural light, realistic materials';
  const framing=['Wide establishing view of the setting','Medium view focused on the central action','Closing view showing the outcome'];
  return framing.map((frame,i)=>{
    const text=parts.slice(cuts[i],cuts[i+1]).join(' ') || script;
    const prompt=[style+'.',project.short?'Vertical composition, 9:16.':'Wide composition, 16:9.',
      'Historical context: '+project.title+'.',frame+'.',text,
      'Keep key subjects in the central third, lower fifth clear for subtitles. Period-appropriate architecture, clothing and props. Consistent color palette and character design. No lettering, labels, logos or watermark.'].join(' ');
    return {text,prompt};
  });
}
