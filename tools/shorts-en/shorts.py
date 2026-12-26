import json,sys,wave,subprocess as sp,os,math
from pathlib import Path
from functools import lru_cache
from PIL import Image,ImageDraw,ImageFont
from piper import PiperVoice
os.chdir(Path(__file__).resolve().parent)
voice=PiperVoice.load('en_US-ljspeech-medium.onnx')
out=Path('out/shorts');out.mkdir(parents=True,exist_ok=True)
fps=30
@lru_cache(None)
def font(n):return ImageFont.truetype('font.ttf',n)
bg=Image.new('RGB',(1080,1920))
pen=ImageDraw.Draw(bg)
for y in range(1920):
    g=int(18*math.sin(math.pi*y/1920))
    pen.line((0,y,1080,y),(9,14+g,31+g))
for y in range(0,1920,48):
    for x in range(0,1080,48):pen.ellipse((x,y,x+2,y+2),'#25354d')
def ease(t):
    t=min(1,max(0,t));return t*t*(3-2*t)
def draw(k,title,idx,i,u,caption):
    im=bg.copy();d=ImageDraw.Draw(im)
    mint='#63ffca';white='#f6f8ff';gold='#ffcc43'
    def label(x,y,s,n,c=white):
        while font(n).getlength(s)>850:n-=1
        d.text((x,y),s,font=font(n),fill=c,anchor='mm')
    def circle(x,y,r,c):d.ellipse((x-r,y-r,x+r,y+r),fill=c)
    label(515,190,'SECOND LOOK    /    %02d'%idx,32,mint)
    label(515,300,title if i<4 else ['THE TEST','THE REVEAL','LOOK AGAIN'][i-4],61)
    a=0 if i<3 else ease(u*1.4) if i==3 else 1 if i<6 else 1-ease(u*1.6)
    b=(ease(u*1.8) if i==4 else 1 if i>4 else 0)*a
    for j,y in enumerate([620,1100]):
        if k=='dots':
            for h in range(8):
                angle=h*math.pi/4+.19*a
                r=[210,130][j]+18*a
                if a<.98:circle(515+round(r*math.cos(angle)),y+round(r*math.sin(angle)),round([78,31][j]*(1-a)),'#629cff' if a<.99 else None)
            circle(515,y,69,'#ff7d32')
        if k=='light':
            shift=round(940*a)*(1 if j else -1)
            d.rectangle((105+shift,y-215,925+shift,y+215),['#101010','#eeeeee'][j])
            d.rectangle((435,y-80-round(160*b)*j,595,y+80+round(160*b)*(1-j)),'#858585')
    if k=='dots' and b:
        cy=620+round(480*ease((u-.29)*1.8)) if i==4 else 1100
        d.ellipse((439,cy-76,591,cy+76),outline=mint,width=5)
    if k=='rails':
        if a<1:
            for sign in [-1,1]:
                d.line((515+sign*(101+a*860),418,515+sign*(436+a*860),1290),'#7595bf',15)
            for p in range(13):
                t=(p/12)**1.6
                w=(125+340*t)*(1-a)
                d.line((515-w,418+872*t,515+w,418+872*t),'#7595bf',9)
        for y in [620,1100]:d.rectangle((320,y-22,709,y+22),gold)
        if b:
            for x in (318,711):d.line((x,570,x,570+585*b),mint,4)
    lines=['']
    for w in caption.split():
        if font(51).getlength(lines[-1]+' '+w)>823:lines.append('')
        lines[-1]=(lines[-1]+' '+w).strip()
    for q,s in enumerate(lines):label(510,1440+64*(q-(len(lines)-1)/2),s,51)
    d.rounded_rectangle((115,1610,915,1619),4,'#344665')
    d.rectangle((115,1610,115+800*(i+u)/7,1619),mint)
    return im
def make(idx,k,title,lines):
    assert len(lines)==7 and k in ('dots','rails','light')
    data=[];counts=[];subs=[]
    def stamp(n):
        t=round(n*1000/fps);return '00:%02d:%02d,%03d'%(t//60000,t//1000%60,t%1000)
    for i,s in enumerate(lines):
        f=out/(k+'.wav')
        with wave.open(str(f),'wb') as w:voice.synthesize_wav(s,w)
        with wave.open(str(f)) as w:
            rate=w.getframerate();raw=w.readframes(w.getnframes())
        n=max(60,math.ceil((len(raw)/(2*rate)+.28)*fps))
        subs.append(f'{i+1}\n{stamp(sum(counts))} --> {stamp(sum(counts)+n)}\n{s}\n')
        counts.append(n);data.append(raw.ljust(2*round(rate*n/fps),b'\0'))
    with wave.open(str(f),'wb') as w:
        w.setparams((1,2,rate,0,'NONE','NONE'));w.writeframes(b''.join(data))
    (out/(k+'.srt')).write_text('\n'.join(subs),encoding='utf8')
    print(k,counts,flush=True)
    p=sp.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','30','-i','-','-i',str(f),'-c:v','libx264','-preset','ultrafast','-crf','17','-pix_fmt','yuv420p','-af','loudnorm=I=-16:TP=-1.5:LRA=8','-ar','48000','-c:a','aac','-movflags','+faststart',str(out/(k+'.mp4'))],stdin=sp.PIPE)
    for i,n in enumerate(counts):
        for t in range(n):
            im=draw(k,title,idx,i,t/(n-1),lines[i])
            if t==0 and i==0:im.save(out/(k+'.jpg'),quality=96)
            p.stdin.write(im.tobytes())
    p.stdin.close()
    if p.wait():raise RuntimeError(k)
for idx,job in enumerate(json.loads(Path('shorts.json').read_text(encoding='utf-8-sig')),1):
    if len(sys.argv)==1 or job[0] in sys.argv[1:]:make(idx,*job)
