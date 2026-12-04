'use strict';

(() => {
  const panel=$('flow-archive');
  const input=$('flow-archive-file');
  const gallery=$('flow-archive-gallery');
  const controls=$('flow-archive-actions');
  const status=$('flow-archive-status');
  const saveButton=$('flow-archive-save');
  const previous=$('flow-archive-prev');
  const next=$('flow-archive-next');
  const pageSize=8;
  const mimeTypes={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
  const maxImageBytes=24*1024*1024;
  const maxSelectionBytes=160*1024*1024;
  let session;
  let previewUrls=[];

  function clearPreviews() {
    gallery.replaceChildren();
    previewUrls.forEach(url=>URL.revokeObjectURL(url));
    previewUrls=[];
  }

  function reset() {
    const old=session;
    session=undefined;
    old?.controller.abort();
    old?.reader?.close().catch(()=>{});
    clearPreviews();
    controls.hidden=gallery.hidden=true;
    gallery.inert=false;
    input.disabled=false;
    status.textContent='';
  }

  function updateToolbar(state) {
    previous.disabled=state.busy || state.offset===0;
    next.disabled=state.busy || state.offset+pageSize>=state.images.length;
    saveButton.disabled=state.busy || state.selected.size===0;
    saveButton.textContent=state.selected.size ? 'Lưu '+state.selected.size+' ảnh vào tập' : 'Lưu ảnh vào tập';
    const end=Math.min(state.offset+pageSize,state.images.length);
    status.textContent='Ảnh '+(state.offset+1)+'–'+end+' / '+state.images.length+'. Chọn theo thứ tự xuất hiện trong video.';
    for (const label of gallery.querySelectorAll('label')) {
      const position=Array.from(state.selected).indexOf(state.images[Number(label.dataset.index)])+1;
      label.lastElementChild.textContent=position ? 'Cảnh '+position : 'Chọn ảnh';
    }
  }

  function readImage(state, image) {
    return image.entry.getData(new state.BlobWriter(image.type), {
      signal:state.controller.signal, checkSignature:true, useWebWorkers:false
    });
  }

  async function showPage(state) {
    clearPreviews();
    gallery.hidden=controls.hidden=false;
    state.busy=true;
    updateToolbar(state);
    const images=state.images.slice(state.offset,state.offset+pageSize);
    for (const [index,image] of images.entries()) {
      if (session!==state) return;
      const label=document.createElement('label');
      const thumb=document.createElement('img');
      const choice=document.createElement('input');
      const caption=document.createElement('span');
      label.dataset.index=state.offset+index;
      label.title=image.name;
      thumb.alt=image.name;
      choice.type='checkbox';
      choice.setAttribute('aria-label',image.name);
      choice.checked=state.selected.has(image);
      choice.disabled=true;
      choice.addEventListener('change',()=>{
        if (choice.checked) state.selected.add(image);
        else state.selected.delete(image);
        updateToolbar(state);
      });
      label.append(thumb,choice,caption);
      gallery.append(label);
      try {
        const blob=await readImage(state,image);
        if (session!==state) return;
        const url=URL.createObjectURL(blob);
        previewUrls.push(url);
        thumb.src=url;
        await thumb.decode();
        if (session!==state) return;
        choice.disabled=false;
      } catch {
        if (session!==state) return;
        thumb.alt='Ảnh bị lỗi: '+image.name;
        state.selected.delete(image);
        choice.checked=false;
      }
    }
    state.busy=false;
    updateToolbar(state);
  }

  input.addEventListener('change',async ()=>{
    const zip=input.files[0];
    reset();
    if (!zip) return;
    const state={id:currentProject,controller:new AbortController(),selected:new Set(),offset:0};
    session=state;
    status.textContent='Đang đọc danh sách ảnh…';
    try {
      const {ZipReader,BlobReader,BlobWriter}=await import('./vendor/zip-native-2.25.1.mjs');
      if (session!==state) return;
      state.BlobWriter=BlobWriter;
      state.reader=new ZipReader(new BlobReader(zip),{useWebWorkers:false});
      const entries=await state.reader.getEntries();
      if (session!==state) return;
      state.images=entries.flatMap(entry=>{
        const name=entry.filename.split('/').at(-1);
        const extension=name.match(/\.(jpg|jpeg|png|webp)$/i)?.[1].toLowerCase();
        return !entry.directory && extension &&
          !entry.encrypted && entry.uncompressedSize>0 && entry.uncompressedSize<=maxImageBytes &&
          !entry.filename.startsWith('__MACOSX/') ? [{entry,name,type:mimeTypes[extension]}] : [];
      }).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
      if (!state.images.length) throw new Error('Tệp ZIP không có ảnh JPG, PNG hoặc WebP có thể nhập.');
      await showPage(state);
    } catch (error) {
      if (session!==state) return;
      reset();
      status.textContent=error?.message?.startsWith('Tệp ZIP') ? error.message :
        'Không đọc được tệp ZIP. Kiểm tra tệp đã tải xong hoặc chọn bản xuất khác.';
      input.value='';
    }
  });

  function changePage(direction) {
    const state=session;
    if (!state || state.busy) return;
    state.offset+=direction*pageSize;
    void showPage(state);
  }

  previous.addEventListener('click',()=>changePage(-1));
  next.addEventListener('click',()=>changePage(1));
  saveButton.addEventListener('click',async ()=>{
    const state=session;
    if (!state || state.busy || !state.selected.size) return;
    if (productionJob===state.id) {
      status.textContent='Tập đang được dựng. Hãy lưu ảnh sau khi dựng xong.';
      return;
    }
    const images=Array.from(state.selected);
    if (images.reduce((total,image)=>total+image.entry.uncompressedSize,0)>maxSelectionBytes) {
      status.textContent='Ảnh đã chọn vượt 160 MB. Hãy bỏ bớt trước khi lưu.';
      return;
    }
    state.busy=true;
    input.disabled=gallery.inert=true;
    updateToolbar(state);
    let message;
    try {
      const existing=await studioProduction.readScenes(state.id);
      if (session!==state) return;
      if (existing?.length && !confirm('Thay các cảnh đã lưu của tập bằng ảnh từ tệp ZIP?')) return;
      status.textContent='Đang lưu ảnh gốc…';
      const files=[];
      for (const [index,image] of images.entries()) {
        const blob=await readImage(state,image);
        if (session!==state) return;
        const sequence=String(index+1).padStart(4,'0');
        files.push(new File([blob],sequence+'-'+image.name,{type:image.type}));
      }
      if (productionJob===state.id || !projects.some(project=>project.id===state.id)) {
        throw new Error('Tập đã thay đổi. Mở lại tập rồi lưu ảnh.');
      }
      await studioProduction.saveScenes(state.id,files);
      if (session!==state) return;
      if ($('production-script').dataset.project===state.id) $('flow-media').value='';
      state.selected.clear();
      for (const choice of gallery.querySelectorAll('input')) choice.checked=false;
      notify('Đã lưu '+files.length+' ảnh gốc vào tập.');
      message='Đã lưu '+files.length+' ảnh gốc. Mở Kịch bản rồi bấm Lưu và chạy để dựng.';
    } catch {
      message='Chưa lưu được ảnh. Kiểm tra dung lượng trình duyệt rồi thử lại.';
    } finally {
      if (session===state) {
        state.busy=false;
        input.disabled=gallery.inert=false;
        updateToolbar(state);
        if (message) status.textContent=message;
      }
    }
  });

  panel.addEventListener('toggle',()=>{
    if (!panel.open) {
      reset();
      input.value='';
    }
  });
  stepDialog.addEventListener('close',()=>{
    reset();
    input.value='';
  });
})();
