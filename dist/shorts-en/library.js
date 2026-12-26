const episodes = [
  ['dots','Which orange dot is bigger?', 'Top or bottom? Watch the ring settle the debate. #OpticalIllusion #Ebbinghaus'],
  ['light','Which gray tile is lighter?', 'Two backgrounds. One surprising shade. Did you guess it? #ColorPerception #VisualTest'],
  ['rails','Which yellow bar is longer?', 'Trust your eyes or trust the guide lines? #PonzoIllusion #Perspective']
]
const filter = document.querySelector('#filter')
function refresh(){
  const cards = [...document.querySelectorAll('article')]
  for(const card of cards){
    card.hidden = !!filter.value && card.querySelector('select').value !== filter.value
    if(card.hidden) card.querySelector('video').pause()
  }
  document.querySelector('#count').textContent = cards.filter(c=>!c.hidden).length + ' / ' + cards.length
}
filter.onchange = refresh
for(const [index,[id,title,caption]] of episodes.entries()){
  const card = document.querySelector('template').content.firstElementChild.cloneNode(true)
  const base = 'out/shorts/' + id
  const video = card.querySelector('video')
  video.poster = base + '.jpg'
  video.src = base + '.mp4'
  video.onplay = () => document.querySelectorAll('video').forEach(v=>{if(v!==video)v.pause()})
  card.querySelector('small').textContent = 'TẬP 0' + (index+1)
  card.querySelector('h3').textContent = title
  card.querySelectorAll('a').forEach((a,i)=>a.href=base+['.mp4','.jpg','.srt'][i])
  const text = card.querySelector('textarea')
  text.value = caption
  for(const field of [text,card.querySelector('select')]){
    const key = 'shorts-en:v1:'+id+':'+field.tagName
    try { field.value = localStorage.getItem(key) ?? field.value } catch {}
    field.oninput = () => {
      try { localStorage.setItem(key,field.value) }
      catch { document.querySelector('#notice').textContent='Trình duyệt đang chặn lưu thay đổi.' }
      refresh()
    }
  }
  card.querySelector('button').onclick = async ({target})=>{
    try { await navigator.clipboard.writeText(text.value); target.textContent='Đã sao chép' }
    catch { text.select(); target.textContent='Nhấn Ctrl+C hoặc ⌘C' }
    setTimeout(()=>target.textContent='Sao chép mô tả',2200)
  }
  document.querySelector('main').append(card)
}
refresh()
