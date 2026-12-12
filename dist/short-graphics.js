const width=720;
const height=1280;

function shortHeader(ctx,record,label) {
  ctx.fillStyle='rgba(12,29,36,.89)';
  ctx.fillRect(0,0,width,215);
  ctx.textAlign='left';
  ctx.font='700 22px system-ui';
  ctx.fillStyle='#ffc888';
  ctx.fillText(label,45,61,630);
  ctx.font='800 41px system-ui';
  ctx.fillStyle='#fff5e0';
  const lines=[''];
  for (const word of record.title.split(' ')) {
    const last=lines.length-1;
    const line=(lines[last]+' '+word).trim();
    if (lines[last] && ctx.measureText(line).width>630) lines.push(word);
    else lines[last]=line;
  }
  lines.slice(0,2).forEach((line,index)=>ctx.fillText(
    index===1 && lines.length>2 ? line+'…' : line,45,118+index*45,630
  ));
}

function shortCredit(ctx,record) {
  ctx.fillStyle='#142932';
  ctx.fillRect(0,1179,width,101);
  ctx.fillStyle='#f1d7b0';
  ctx.textAlign='left';
  ctx.font='650 17px system-ui';
  ctx.fillText('SOURCE  ·  '+record.credit,45,1216,630);
}

export function makeTimelineGraphics(record) {
  const years=[...new Set((record.title+' '+record.script).match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)||[])].sort().slice(0,4);
  return {
    draw(ctx,t,_,duration) {
      const ratio=Math.max(0,Math.min(t/duration,1));
      const backdrop=ctx.createLinearGradient(0,0,width,height);
      backdrop.addColorStop(0,'#2d555b');
      backdrop.addColorStop(.6,'#14353d');
      backdrop.addColorStop(1,'#10212c');
      ctx.fillStyle=backdrop;
      ctx.fillRect(0,0,width,height);
      ctx.strokeStyle='rgba(185,220,214,.14)';
      ctx.lineWidth=1;
      const shift=20*Math.sin(ratio*2.6);
      for (let x=36;x<width;x+=54) {
        ctx.beginPath();ctx.moveTo(x+shift,215);ctx.lineTo(x+shift,height);ctx.stroke();
      }
      for (let y=244;y<height;y+=54) {
        ctx.beginPath();ctx.moveTo(0,y+shift);ctx.lineTo(width,y+shift);ctx.stroke();
      }
      shortHeader(ctx,record,'SHORT HISTORY');
      const railTop=315, railBottom=927;
      ctx.fillStyle='#658783';
      ctx.fillRect(148,railTop,3,railBottom-railTop);
      ctx.fillStyle='#ffc888';
      ctx.fillRect(147,railTop,5,(railBottom-railTop)*ratio);
      const labels=years.length ? years : ['HISTORY','IN','CONTEXT'];
      labels.forEach((label,index)=>{
        const y=railTop+(railBottom-railTop)*(index+1)/(labels.length+1);
        ctx.beginPath();
        ctx.fillStyle='#ffc888';
        ctx.arc(149,y,8,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle='#fff1d5';
        ctx.font='800 66px system-ui';
        ctx.textAlign='left';
        ctx.fillText(label,189,y+22,470);
      });
      shortCredit(ctx,record);
    },
    dispose() {}
  };
}

export function makeImageGraphics(record,images) {
  return {
    draw(ctx,t,_,duration) {
      const shot=(t/duration)*images.length;
      const image=images[Math.min(images.length-1,Math.floor(shot))];
      const zoom=1+.085*(shot%1);
      const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight)*zoom;
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
      if (t<=4) shortHeader(ctx,record,'AI ILLUSTRATION');
      shortCredit(ctx,record);
    },
    dispose() {images.forEach(image=>URL.revokeObjectURL(image.src));}
  };
}
