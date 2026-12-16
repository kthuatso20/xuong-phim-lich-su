"""Run with Python 3.9+ from the extracted project. Never executes text from the plan."""
import wave,json,os,shutil,subprocess
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
p=json.loads(Path('plan.json').read_text(encoding='utf8'))
w,h=(1920,1080) if p['res']==1080 else (1280,720)
def run(*args):subprocess.run(args,check=True)
ff=shutil.which('ffmpeg')
if not ff:raise SystemExit('Install FFmpeg and add it to PATH.')
if p['model']:
 blender=shutil.which('blender')
 if not blender:
  versions=sorted(Path('C:/Program Files/Blender Foundation').glob('Blender */blender.exe'))
  if versions:blender=str(versions[-1])
 if not blender:raise SystemExit('Install Blender 4.x or choose a project without the 3D option.')
 os.environ['FILM_WIDTH']=str(w)
 if not all(Path('frames/%04d.jpg'%i).exists() for i in range(1,91)):
  run(blender,'-b','--factory-startup','--python-exit-code','1','-P','animate.py')
names=[]
for i,part in enumerate(p['parts']):
 out=Path('segment-%03d.mp4'%i);names.append("file '"+out.name+"'")
 if out.exists():continue
 with wave.open(f'{i}.wav') as track:seconds=track.getnframes()/track.getframerate()
 args=[ff,'-y','-loglevel','error'];filters=[]
 for j in range(4):
  if j in (1,3) and p['model']:
   args+=['-framerate','12','-start_number','1','-i','frames/%04d.jpg']
   fx=('crop=iw*0.8:ih*0.8,' if j==3 else '')
  else:
   args+=['-framerate','12','-loop','1','-t','7.5','-i',f'{i}-{j}.jpg'];fx=''
  filters.append(f'[{j}:v]{fx}scale={w}:{h},setsar=1,format=yuv420p,setpts=(PTS-STARTPTS)*{seconds/30},fps=12,tpad=stop_mode=clone:stop_duration=1,trim=duration={seconds/4}[v{j}]')
 args+=['-i',f'{i}.wav']
 filters.append(f'[v0][v1][v2][v3]concat=n=4:v=1:a=0,subtitles={i}.srt[v]')
 run(*args,'-filter_complex',';'.join(filters),'-map','[v]','-map','4:a','-c:v','libx264','-preset','veryfast','-c:a','aac','-t',str(seconds),'building.mp4')
 Path('building.mp4').replace(out)
Path('segments.txt').write_text('\n'.join(names))
run(ff,'-y','-loglevel','error','-f','concat','-safe','1','-i','segments.txt','-c','copy','-movflags','+faststart','film.mp4')
print('Finished:',Path('film.mp4').resolve())
