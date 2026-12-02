'use strict';

(() => {
  const panel = $('skill-lab');
  const openFromLink = () => {if (location.hash === '#skill-lab') panel.open = true;};
  window.addEventListener('hashchange',openFromLink);
  openFromLink();

  function submitResearch() {
    const form = $('lab-research');
    const result = $('lab-research-result');
    const script = $('lab-script');
    const link = $('lab-reference');
    form.addEventListener('submit',async event => {
      event.preventDefault();
      const button = form.querySelector('button');
      const topic = form.elements.topic.value.trim();
      if (!topic) {result.textContent='Nhập tên một sự kiện.';return;}
      script.hidden = link.hidden = true;
      button.disabled = true;
      result.textContent = 'Đang tìm bài phù hợp…';
      try {
        const data = await researchTopic(topic);
        result.textContent = data.title + ' · ' + data.credit;
        script.textContent = data.script;
        link.href = data.source;
        script.hidden = link.hidden = false;
      } catch(error) {
        result.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
  }

  function waveBlob(samples,rate) {
    const bytes = new ArrayBuffer(44+samples.length*2);
    const header = new DataView(bytes);
    const stamp=(offset,text)=>[...text].forEach((letter,index)=>header.setUint8(offset+index,letter.charCodeAt(0)));
    stamp(0,'RIFF');
    header.setUint32(4,bytes.byteLength-8,true);
    stamp(8,'WAVEfmt ');
    header.setUint32(16,16,true);
    header.setUint16(20,1,true);
    header.setUint16(22,1,true);
    header.setUint32(24,rate,true);
    header.setUint32(28,rate*2,true);
    header.setUint16(32,2,true);
    header.setUint16(34,16,true);
    stamp(36,'data');
    header.setUint32(40,bytes.byteLength-44,true);
    samples.forEach((sample,index) => header.setInt16(44+index*2,Math.round(Math.max(-1,Math.min(1,sample))*32767),true));
    return new Blob([bytes],{type:'audio/wav'});
  }

  function bindVoice() {
    const urls = {};
    const run = async engine => {
      const text = $('lab-voice-text').value.trim();
      const status = $('lab-voice-result');
      if (!text) {status.textContent='Nhập một câu để thử giọng.';return;}
      $('lab-kokoro').disabled = $('lab-mespeak').disabled = true;
      status.textContent = 'Đang tạo giọng…';
      try {
        let blob;
        if (engine === 'kokoro') {
          const [clip] = await topicNarration([text],message => {status.textContent=message;});
          blob = waveBlob(clip.samples,clip.rate);
        } else {
          const [wav] = await studioProduction.speak([text]);
          blob = new Blob([wav],{type:'audio/wav'});
        }
        const player = $('lab-'+engine+'-audio');
        if (urls[engine]) URL.revokeObjectURL(urls[engine]);
        urls[engine] = URL.createObjectURL(blob);
        player.src = urls[engine];
        $('lab-'+engine+'-player').hidden = false;
        status.textContent = 'Đã tạo giọng. Bấm phát để nghe.';
      } catch(error) {
        status.textContent = error.message;
      } finally {
        $('lab-kokoro').disabled = $('lab-mespeak').disabled = false;
      }
    };
    for (const engine of ['kokoro','mespeak']) $('lab-'+engine).addEventListener('click',()=>run(engine));
    panel.addEventListener('toggle',()=>{
      if (!panel.open) for (const engine of ['kokoro','mespeak']) $('lab-'+engine+'-audio').pause();
    });
  }

  function bindCaptions() {
    const sample='1\n00:00:00,500 --> 00:00:03,000\nApollo 11 left Earth in July 1969.\n\n2\n00:00:03,100 --> 00:00:05,800\nThe crew landed on the Moon.\n';
    const button = $('lab-srt-run');
    const result = $('lab-srt-result');
    const list = $('lab-srt-cues');
    button.addEventListener('click',async () => {
      button.disabled=true;
      list.hidden=true;
      result.textContent='Đang đọc phụ đề…';
      try {
        const file = $('lab-srt-file').files[0];
        if (file && file.size > 1024*1024) throw new Error('Chọn tệp SRT dưới 1 MB để thử.');
        const input = file ? await file.text() : sample;
        const {parseSrt} = await import('https://cdn.jsdelivr.net/npm/@remotion/captions@4.0.548/dist/esm/index.mjs');
        const {captions} = parseSrt({input});
        if (!captions.length) throw new Error('Không đọc được đoạn phụ đề nào.');
        const invalid = captions.filter((cue,index) => !cue.text.trim() ||
          !Number.isFinite(cue.startMs) || !Number.isFinite(cue.endMs) || cue.endMs<=cue.startMs ||
          cue.startMs < (captions[index-1]?.endMs ?? 0)).length;
        const detected = (input.match(/-->/g) || []).length;
        const skipped = Math.max(0,detected-captions.length);
        result.textContent = (invalid || skipped ? 'Cần kiểm tra: ' : 'Đạt: ') + captions.length+' đoạn'+
          (invalid?'; '+invalid+' đoạn trống, sai hoặc chồng mốc':'') +
          (skipped?'; '+skipped+' đoạn không đọc được':'')+'.';
        list.replaceChildren(...captions.slice(0,20).map(cue => el('li','',
          (cue.startMs/1000).toFixed(2)+'–'+(cue.endMs/1000).toFixed(2)+' giây · '+cue.text.trim()
        )));
        list.hidden=false;
      } catch(error) {
        result.textContent = error.message;
      } finally {
        button.disabled=false;
      }
    });
  }

  function bindGraphics() {
    const canvas = $('lab-canvas');
    const startButton = $('lab-scene-run');
    const stopButton = $('lab-scene-stop');
    const result = $('lab-scene-result');
    let scene, animation, generation=0;
    function stop() {
      generation++;
      cancelAnimationFrame(animation);
      scene?.dispose();
      scene=undefined;
      stopButton.hidden=true;
      startButton.disabled=false;
    }
    stopButton.addEventListener('click',()=>{
      stop();
      result.textContent='Đã dừng cảnh.';
    });
    panel.addEventListener('toggle',()=>{if (!panel.open) stop();});
    startButton.addEventListener('click',async ()=>{
      stop();
      const attempt = generation;
      const style = $('lab-scene').value;
      startButton.disabled=true;
      result.textContent='Đang tải cảnh…';
      try {
        const {createTopicGraphics} = await import('./topic-graphics.js');
        const graphics = await createTopicGraphics({
          style,title:style==='moon'?'Apollo 11':'History Studio',credit:'MẪU 3D'
        });
        if (attempt!==generation) {graphics.dispose();return;}
        scene=graphics;
        const ctx=canvas.getContext('2d');
        const start=performance.now();
        canvas.hidden=false;
        stopButton.hidden=false;
        result.textContent='Đang phát cảnh người lắp ghép và chuyển động camera.';
        function frame(now) {
          try {
            const t=((now-start)/1000)%8;
            scene.draw(ctx,t,0,8);
            animation=requestAnimationFrame(frame);
          } catch(error) {
            stop();
            result.textContent='Không vẽ được cảnh 3D: '+error.message;
          }
        }
        animation=requestAnimationFrame(frame);
      } catch(error) {
        if (attempt===generation) {
          stop();
          result.textContent='Không mở được cảnh 3D: '+error.message;
        }
      }
    });
  }
  submitResearch();
  bindVoice();
  bindCaptions();
  bindGraphics();
})();
