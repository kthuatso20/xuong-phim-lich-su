'use strict';

(() => {
  const api = 'https://www.googleapis.com/youtube/v3';
  const uploadApi = 'https://www.googleapis.com/upload/youtube/v3/videos';
  const scope = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';
  const configKey = 'lich-su-studio.youtube-client.v1';
  const $ = id => document.getElementById(id);
  const dialog = $('youtube-dialog');
  const form = $('youtube-form');
  const fields = form.elements;
  const result = $('youtube-result');
  const link = $('youtube-result-link');
  const progress = $('youtube-progress');
  const connect = $('youtube-connect');
  const submit = $('youtube-submit');
  const close = $('youtube-close');
  const profileKey = 'lich-su-studio.youtube-channels.v1';
  const profileForm = $('channel-form');
  const editor = $('channel-profile-editor');
  const preset = $('channel-workflow-preset');
  let profiles = [];
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey) || '[]');
    if (Array.isArray(saved)) profiles = saved;
  } catch {}
  function renderProfiles() {
    fields.profile.replaceChildren(new Option('Chọn kênh',''),...profiles.map(profile => new Option(profile.name,profile.id)));
    editor.replaceChildren(new Option('Thêm kênh mới',''),...profiles.map(profile => new Option(profile.name,profile.id)));
    $('channel-summary').textContent = profiles.map(p => [p.name,p.topic,p.language,p.format,p.slot].join(' · ')).join(' | ');
  }
  function syncPreset() {
    const workflow = readWorkflowFields(profileForm.elements);
    preset.value = Object.keys(workflowPresets).find(name =>
      Object.keys(workflowFields).every(key => workflowPresets[name][key] === workflow[key])
    ) || 'custom';
  }
  editor.addEventListener('change',() => {
    profileForm.reset();
    const form = profileForm.elements;
    const profile = profiles.find(item => item.id === editor.value);
    form.channelId.readOnly = !!profile;
    if (profile) {
      form.channelName.value = profile.name;
      form.channelId.value = profile.id;
      for (const field of ['topic','language','format','slot']) form[field].value = profile[field];
    }
    fillWorkflowFields(form,profile?.skills);
    syncPreset();
  });
  preset.addEventListener('change',() => {
    if (preset.value !== 'custom') fillWorkflowFields(profileForm.elements,workflowPresets[preset.value]);
  });
  for (const field of Object.values(workflowFields)) profileForm.elements[field].addEventListener('change',syncPreset);
  profileForm.addEventListener('submit',event => {
    event.preventDefault();
    const f = profileForm.elements;
    const next = {id:f.channelId.value.trim(),name:f.channelName.value.trim(),topic:f.topic.value.trim(),
      language:f.language.value.trim(),format:f.format.value,slot:f.slot.value,skills:readWorkflowFields(f)};
    if (!/^UC[\w-]{22}$/.test(next.id) || !next.name || !next.topic || !next.language) return;
    const updated = profiles.some(p => p.id === next.id)
      ? profiles.map(p => p.id === next.id ? {...p,...next} : p)
      : [...profiles,next];
    try {localStorage.setItem(profileKey,JSON.stringify(updated));}
    catch { $('channel-summary').textContent = 'Trình duyệt chưa lưu được hồ sơ.'; return; }
    profiles = updated;
    renderProfiles();
    editor.value = next.id;
    f.channelId.readOnly = true;
    syncPreset();
    document.dispatchEvent(new Event('studio-channels-changed'));
    notify('Đã lưu skill cho kênh '+next.name+'.');
  });
  renderProfiles();
  function nextSlot(slot,now = new Date()) {
    const vietnamClock = new Date(now.getTime()+7*3600000);
    let day = vietnamClock.toISOString().slice(0,10);
    if (new Date(day+'T'+slot+'+07:00') <= now) day = new Date(vietnamClock.getTime()+86400000).toISOString().slice(0,10);
    return day+'T'+slot;
  }
  fields.profile.addEventListener('change',() => {
    const profile = profiles.find(p => p.id === fields.profile.value);
    if (profile) {
      fields.publishTime.value = nextSlot(profile.slot);
    }
    restoreConnection();
  });
  let target;
  let session;
  const sessions = new Map();
  const rememberedKey = 'lich-su-studio.youtube-last-channel.v1';
  function restoreConnection() {
    const id = fields.profile.value;
    const candidate = sessions.get(id);
    if (candidate && candidate.clientId === fields.clientId.value.trim() && candidate.expiresAt > Date.now()) {
      session = candidate;
      $('youtube-channel').textContent = 'Kênh đã kết nối: ' + session.channel.snippet.title;
      updateButtons();
      return;
    }
    resetConnection();
    try {
      if (id && localStorage.getItem(rememberedKey + ':' + id) === fields.clientId.value.trim()) {
        $('youtube-channel').textContent = 'Đã lưu cấu hình kênh. Bấm kết nối để làm mới quyền Google.';
      }
    } catch {}
  }
  let sdk;
  let authorizing = false;
  let uploading = false;
  $('youtube-origin').textContent = window.location.origin;

  function showLink(url) {
    link.hidden = !url;
    link.href = url || '#';
  }
  function updateButtons() {
    const connected = !!session && Date.now() < session.expiresAt;
    submit.disabled = !connected || authorizing || uploading;
    connect.disabled = authorizing || uploading;
    close.disabled = authorizing || uploading;
    fields.clientId.disabled = authorizing || uploading;
  }
  function setVisibility() {
    const scheduled = fields.visibility.value === 'scheduled';
    $('youtube-time-label').hidden = !scheduled;
    fields.publishTime.disabled = !scheduled;
    fields.publishTime.required = scheduled;
  }
  function loadSdk() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (sdk) return sdk;
    sdk = new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('Không tải được công cụ kết nối Google.'));
      };
      document.head.append(script);
    }).catch(error => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  }
  function headers() {
    return {Authorization:'Bearer ' + session.token};
  }
  async function lookupChannel() {
    const response = await fetch(api + '/channels?part=snippet&mine=true&maxResults=1',{headers:headers()});
    if (!response.ok) throw new Error('Không đọc được tên kênh. Kiểm tra YouTube Data API v3 và quyền đã cấp.');
    const data = await response.json();
    const channel = data.items?.[0];
    if (!channel?.id) throw new Error('Tài khoản này chưa có kênh YouTube.');
    return channel;
  }
  function resetConnection() {
    session = undefined;
    $('youtube-channel').textContent = 'Chưa kết nối kênh.';
    updateButtons();
  }
  document.addEventListener('studio-youtube-open',({detail}) => {
    target = detail;
    form.reset();
    try { fields.clientId.value = localStorage.getItem(configKey) || ''; } catch {}
    fields.title.value = detail.title.slice(0,100);
    if(detail.projectId&&typeof films!=='undefined'){
      films.description(detail.projectId).then(text=>{
        if(target===detail&&dialog.open&&!fields.description.value&&text)fields.description.value=text;
      }).catch(()=>{});
    }
    result.textContent = detail.existing ? 'Bước này đã có link. Kiểm tra video cũ trước khi tải một bản mới.' : '';
    showLink(/^https:\/\/(www\.youtube\.com\/watch\?|youtu\.be\/)/.test(detail.existing) ? detail.existing : '');
    progress.hidden = true;
    fields.profile.value = detail.channelId || '';
    const profile = profiles.find(p => p.id === fields.profile.value);
    if (profile) fields.publishTime.value = nextSlot(profile.slot);
    setVisibility();
    restoreConnection();
    dialog.showModal();
    if (detail.projectId && typeof studioProduction !== 'undefined') {
      studioProduction.read(detail.projectId).then(blob => {
        if (!blob || target !== detail || !dialog.open || fields.video.files.length) return;
        const transfer = new DataTransfer();
        const extension = blob.type.startsWith('video/mp4') ? 'mp4' : 'webm';
        transfer.items.add(new File([blob],'xuong-phim.'+extension,{type:blob.type}));
        fields.video.files = transfer.files;
      }).catch(() => {});
    }
    loadSdk().catch(error => { result.textContent = error.message; });
  });
  close.addEventListener('click',() => dialog.close());
  dialog.addEventListener('cancel',event => { if (authorizing || uploading) event.preventDefault(); });
  dialog.addEventListener('close',resetConnection);
  fields.visibility.addEventListener('change',setVisibility);
  fields.clientId.addEventListener('input',() => {
    fields.clientId.setCustomValidity('');
    resetConnection();
  });
  connect.addEventListener('click',() => {
    const clientId = fields.clientId.value.trim();
    if (!/^\d+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
      fields.clientId.setCustomValidity('Nhập OAuth Client ID dạng …apps.googleusercontent.com.');
      fields.clientId.reportValidity();
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      result.textContent = 'Đang tải công cụ Google. Bấm kết nối lại khi công cụ sẵn sàng.';
      loadSdk().then(() => { result.textContent = 'Bấm Kết nối kênh YouTube để tiếp tục.'; })
        .catch(error => { result.textContent = error.message; });
      return;
    }
    authorizing = true;
    updateButtons();
    result.textContent = '';
    const authError = () => {
      authorizing = false;
      resetConnection();
      result.textContent = 'Chưa cấp được quyền. Kiểm tra Client ID, URL được cho phép và cửa sổ đăng nhập.';
    };
    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id:clientId,scope,error_callback:authError,
        callback:async response => {
          if (!response.access_token || !dialog.open) { authError(); return; }
          session = {token:response.access_token, expiresAt:Date.now() + Number(response.expires_in || 3600)*1000};
          try {
            const channel = await lookupChannel();
            if (!dialog.open || !session) return;
            if (fields.profile.value && channel.id !== fields.profile.value) throw new Error('Google đã kết nối kênh “' + channel.snippet.title + '”. Hãy chọn đúng kênh đã lưu khi cấp quyền.');
            session.channel = channel;
            session.clientId = clientId;
            sessions.set(fields.profile.value,session);
            sessions.set(channel.id,session);
            try {localStorage.setItem(rememberedKey + ':' + channel.id,clientId);} catch {}
            $('youtube-channel').textContent = 'Kênh đã kết nối: ' + channel.snippet.title;
            try { localStorage.setItem(configKey,clientId); } catch {}
          } catch (error) {
            resetConnection();
            result.textContent = error.message;
          } finally {
            authorizing = false;
            updateButtons();
          }
        }
      });
      let prompt = 'select_account';
      try {
        if (fields.profile.value && localStorage.getItem(rememberedKey + ':' + fields.profile.value) === clientId) prompt = '';
      } catch {}
      client.requestAccessToken({prompt});
    } catch {
      authError();
    }
  });

  function mediaType(file) {
    return /\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4';
  }
  function sendVideo(url,file) {
    return new Promise((resolve,reject) => {
      const request = new XMLHttpRequest();
      request.open('PUT',url);
      request.setRequestHeader('Authorization','Bearer ' + session.token);
      request.setRequestHeader('Content-Type',mediaType(file));
      request.upload.addEventListener('progress',event => {
        if (event.lengthComputable) progress.value = 100*event.loaded/event.total;
      });
      request.onload = () => {
        if (request.status >= 200 && request.status < 300) {
          try { resolve(JSON.parse(request.responseText)); }
          catch { reject(new Error('Không đọc được phản hồi. Kiểm tra YouTube Studio trước khi tải lại.')); }
        } else {
          reject(new Error('YouTube trả mã ' + request.status + '. Kiểm tra YouTube Studio trước khi tải lại.'));
        }
      };
      request.onerror = () => reject(new Error('Kết nối bị gián đoạn. Kiểm tra YouTube Studio trước khi tải lại để tránh tạo video trùng.'));
      request.send(file);
    });
  }

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (uploading || !session?.channel || Date.now() >= session.expiresAt) {
      result.textContent = 'Hãy kết nối lại kênh Google trước khi tải lên.';
      resetConnection();
      return;
    }
    const file = fields.video.files[0];
    const title = fields.title.value.trim();
    if (!file?.size || !/\.(mp4|webm)$/i.test(file.name) || !title) {
      result.textContent = 'Chọn tệp MP4 hoặc WebM có dữ liệu và nhập tiêu đề.';
      return;
    }
    const mode = fields.visibility.value;
    const scheduled = mode === 'scheduled';
    const when = new Date(fields.publishTime.value + '+07:00');
    if (fields.profile.value && session.channel.id !== fields.profile.value) {
      result.textContent = 'Kênh đang kết nối khác kênh đã chọn.';
      return;
    }
    if (scheduled && !(when.getTime() > Date.now())) {
      result.textContent = 'Chọn ngày giờ đăng trong tương lai.';
      return;
    }
    if (!window.confirm('Tải video “' + title + '” lên kênh “' + session.channel.snippet.title + '”?')) return;
    const status = {
      privacyStatus:scheduled ? 'private' : mode,
      selfDeclaredMadeForKids:fields.audience.value === 'yes'
    };
    if (scheduled) status.publishAt = when.toISOString();
    uploading = true;
    updateButtons();
    progress.value = 0;
    progress.hidden = false;
    result.textContent = 'Đang chuẩn bị tải lên…';
    showLink('');
    try {
      const start = await fetch(uploadApi + '?part=snippet,status&uploadType=resumable',{method:'POST',
        headers:{...headers(),'Content-Type':'application/json','X-Upload-Content-Type':mediaType(file),'X-Upload-Content-Length':String(file.size)},
        body:JSON.stringify({snippet:{title,description:fields.description.value,categoryId:'27'},status})
      });
      if (!start.ok) {
        const data = await start.json().catch(() => ({}));
        throw new Error(data.error?.message || 'Không mở được phiên tải lên (' + start.status + ').');
      }
      const uploadLocation = start.headers.get('Location');
      if (!uploadLocation) throw new Error('YouTube chưa trả link tải lên.');
      const location = new URL(uploadLocation);
      if (location.protocol !== 'https:' || !['www.googleapis.com','youtube.googleapis.com'].includes(location.hostname) ||
          !location.pathname.startsWith('/upload/')) throw new Error('YouTube chưa trả link tải lên hợp lệ.');
      result.textContent = 'Đang tải tệp lên YouTube…';
      const video = await sendVideo(location.href,file);
      if (typeof video.id !== 'string' || !/^[\w-]{11}$/.test(video.id)) throw new Error('Chưa nhận được mã video. Kiểm tra YouTube Studio trước khi tải lại.');
      const url = 'https://www.youtube.com/watch?v=' + video.id;
      const actualMode = video.status?.privacyStatus || 'chưa xác nhận';
      const actualDate = video.status?.publishAt;
      let summary = 'Đã tải lên YouTube. Chế độ YouTube trả về: ' +
        ({private:'riêng tư',public:'công khai',unlisted:'không công khai'}[actualMode] || actualMode) + '.';
      if (actualDate) summary += ' Lịch đăng: ' + new Date(actualDate).toLocaleString('vi-VN') + '.';
      else if (scheduled) summary += ' YouTube chưa xác nhận lịch đăng.';
      showLink(url);
      const saved = target.onUploaded({url,summary});
      result.textContent = saved ? summary : summary + ' Trình duyệt chưa lưu được link vào bảng.';
    } catch (error) {
      result.textContent = error.message;
    } finally {
      uploading = false;
      updateButtons();
    }
  });
})();
