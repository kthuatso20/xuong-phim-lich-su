export function paint(canvas,cues,t,hue='#63efbf'){
const c=canvas.getContext('2d'),W=canvas.width/540;
c.setTransform(W,0,0,W,0,0);
const n=Math.max(0,cues.findLastIndex(x=>x[0]<=t)),[start,line,len]=cues[n],u=t-start,p=u/((cues[n+1]?.[0]||60)-start),{sin,cos,PI}=Math;
const D='#221842',Y='#ffcf46',R='#ff5573',B='#6a60e9',F='#fff8de',A=hue;
function at(x,y,s,r,fn){c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);fn();c.restore()}
function fill(f,w){if(f){c.fillStyle=f;c.fill()}if(w){c.lineWidth=w;c.strokeStyle=D;c.stroke()}}
function o(x,y,a,b,f,w=0){c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);fill(f,w)}
function rect(x,y,w,h,r,f,b=0){c.beginPath();c.roundRect(x,y,w,h,r);fill(f,b)}
function path(a,f,w=0){c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(f)c.closePath();fill(f,w)}
function stroke(a,col,w){path(a);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function txt(v,x,y,size,col=F,width=480){c.fillStyle=col;c.font='900 '+size+'px Arial,sans-serif';c.textAlign='center';c.fillText(v,x,y,width)}
function star(x,y,s,col=Y){at(x,y,s,t,()=>path([[0,-15],[4,-4],[13,0],[4,4],[0,15],[-4,4],[-13,0],[-4,-4]],col))}
c.lineCap=c.lineJoin='round';
const bg=c.createLinearGradient(0,0,0,960);bg.addColorStop(0,'#29185c');bg.addColorStop(1,'#8475fa');rect(0,0,540,960,0,bg);
for(let i=0;i<46;i++)star((i*173+t*6)%560,30+i*351%770,.17+.31*(1+sin(t*2+i)),'#fff8cb');
const pop=1-Math.exp(-7*u)*cos(12*u),talk=u>.25&&u<len+.25?Math.abs(sin(u*16)*cos(u*6)):0;
function glasses(x,y,s,col=R,angle=0){
 at(x,y,s,angle,()=>{
 stroke([[-12,0],[12,0]],D,16);stroke([[-12,0],[12,0]],col,7);
 for(let j of [-1,1])lens(j*59,0,col)
 })
}
function lens(x,y,col=R){o(x,y,53,53,'#a7eaff44',15);c.strokeStyle=col;c.lineWidth=7;c.stroke();stroke([[x-33,y-9],[x-16,y-28]],'#ffffffac',6)}
function shop(){
 rect(-30,172,600,690,38,'#fdac88',8);
 for(let i=0;i<8;i++)rect(i*80-20,185,40,610,0,'#ffbc93');
 rect(30,200,480,372,33,'#afdeff',8);rect(50,220,440,330,23,'#7459bb',5);
 for(let j=0;j<3;j++){
  rect(46,293+111*j,448,19,8,'#fff0c9',5);
  for(let i=0;i<3;i++)glasses(123+i*147,260+j*111,.48,[Y,'#75f6ff',R][(i+j)%3])
 }
 rect(-8,646,560,280,0,'#ff755b',7);rect(-12,638,570,39,14,Y,6)
}
function badge(v,y=129){
 const w=Math.min(473,60+v.length*20);
 at(270,y,1+.025*sin(t*4),-.035,()=>{rect(-w/2,-29,w,65,21,D);rect(-w/2,-37,w,64,19,Y,5);txt(v,0,9,33,D,w-24)})
}
function hand(side,up,col){
 let x=side*(126+12*sin(t*5)),y=up?12+23*sin(t*6):140+7*cos(t*4);
 let a=[[side*51,105],[side*99,110],[x,y]];stroke(a,D,35);stroke(a,col,23);
 o(x,y,24,25,col,6);o(x-side*16,y-8,10,13,col,4)
}
function bo(x,y,s,mode,speaking=true){
 at(x,y+sin(t*4)*7,s,.045*sin(t*3)+([5,8,10,17].includes(n)?.125:0),()=>{
 for(let j of [-1,1]){let q=j*39+((n===1)?sin(u*10)*17:0);rect(q-18,155,36,57,12,D);rect(q-26,194,55,28,13,F,6)}
 rect(-76,48,152,136,43,'#fd8146',8);rect(-65,126,130,51,22,'#fb5b48');o(0,134,27,26,Y,6);txt('B',0,146,34,D);
 hand(-1,[0,1,2,10,14].includes(n),A);hand(1,[2,8,14,17].includes(n),A);
 for(let j of [-1,1]){
  stroke([[j*74,-92],[j*110+9*sin(5*t),-165]],D,10);
  o(j*110+9*sin(5*t),-166,16,16,Y,6);o(j*110-4+9*sin(5*t),-172,5,5,F);
  o(j*139,2,33,30,A,7)
 }
 rect(-148,-133,296,226,100,A,8);rect(-127,47,254,39,20,'#199c8e55');
 for(let j of [-1,1])o(109*j,47,20,9,'#ff8597');
 const gaze=sin(t*3)*6+(n===8?10:n===2?-8:0);
 for(let [a,b] of [[-59,0],[59,0],[0,-81]]){
  const blink=Math.max(.06,Math.min(1,Math.abs(sin(1.53*t+a*.0015))*14));
  at(a,b,1,0,()=>{c.scale(1,blink);o(0,0,43,41,'white',6);o(gaze,b&&n===5?-13:1,24,28,D);o(gaze-7,-9,8,9,F);o(gaze+10,9,4,4,'#75eaff')})
 }
 if(mode)glasses(0,0,1,n>=12?Y:R);
 if(mode===2)glasses(58,-86,1,B,-.1);
 if(mode===3){lens(0,-84,Y)}
 const mouth=speaking?talk:0;
 if([8,10,17].includes(n))o(0,64,14,6+mouth*18,D);
 else {o(0,62,25,8+mouth*16,D);o(0,66+mouth*8,15,4+mouth*5,R)}
 })
}
function bot(x,y,s){
 at(x,y+11*sin(4*t),s,-.055*cos(t*4),()=>{
 hand(-1,true,'#c1caff');hand(1,n===18,'#c1caff');
 rect(-73,64,146,119,38,F,8);rect(-42,107,84,37,10,R,5);txt('OPT',0,134,23);
 stroke([[0,-102],[0,-157]],D,11);o(0,-160,18,18,n===18?R:Y,6);
 rect(-158,-43,316,85,33,Y,8);rect(-137,-115,274,209,67,F,8);rect(-119,-80,238,145,49,D);
 for(let j of [-1,1]){o(j*54,-25,18,22+6*cos(t*4),'#6afafa');o(j*54-4,-32,5,6,F)}
 for(let i=-3;i<=3;i++){let h=4+talk*(28+15*sin(t*18+i));rect(i*12,32-h/2,7,h,4,'#78efdc')}
 if(n===18)o(99,-65+60*p,11,19,'#58dcff',3)
 })
}
function chart(){
 rect(54,202,432,477,30,F,8);
 ['A   B','C   D   E','F   G   H   I','K  L  M  N  O'].forEach((v,i)=>txt(v,270,327+83*i,94-19*i,D,360));
 rect(87,602,366,46,9,R);txt('MUA 2 TRÒNG • TẶNG 1',270,633,22);
}
if([1,2,3,6,7,8,9,14,15,17,18].includes(n))shop();
switch(n){
 case 0:badge('BA MẮT, KÍNH GÌ?',157);bo(270,465,1.34+.07*sin(t*4),u>1.15?1:0);if(u>2)txt('?',451,298+10*sin(5*t),96,Y);break;
 case 1:badge('TIỆM KÍNH SAO THỔ');bot(391,472,.81);bo(-130+275*Math.min(1,p*2),525+Math.abs(sin(t*10))*-14,.85,0,false);break;
 case 2:bo(270,422,1.18+.14*p,0);badge('BƠ MUỐN THẬT NGẦU');break;
 case 3:bot(255,440,1.21);glasses(260,613,.97*pop);badge('THỬ KÍNH');break;
 case 4:at(270,440,.95+.15*p,0,()=>{c.translate(-270,-440);chart()});bo(255,678,.63,1);break;
 case 5:badge('MẮT THỨ BA');at(270,338,1.3*pop,-.4+sin(t*5)*.24,()=>{c.beginPath();c.arc(0,-59,113,.35,2.85);c.strokeStyle=D;c.lineWidth=54;c.stroke();c.strokeStyle=Y;c.lineWidth=41;c.stroke()});bo(270,614,.99,1);break;
 case 6:at(270,330,1,u*4,()=>{for(let j=0;j<3;j++)at(0,0,1,j*PI*2/3,()=>rect(-31,-157,62,159,30,Y,7));o(0,0,38,38,F,7)});bot(266,600,.93);break;
 case 7:bot(270,385,1.04);glasses(149,608,.86*pop);glasses(382,608,.86*pop,B);break;
 case 8:bo(228,444,1.27,2);badge('DƯ MỘT TRÒNG?!');txt('?',448,281+13*sin(t*5),80,D);break;
 case 9:bot(270,435,1.28);badge('ĐỂ DÀNH...');break;
 case 10:bo(270,505,1.16,2);at(269,208,.85*pop,sin(t*6)*.2,()=>{o(0,0,118,77,'#dc9257',8);for(let i=-1;i<=1;i++){o(i*65,-3,19,24,F,5);o(i*65+5,-2,10,12,D)}stroke([[-113,-84],[107,76]],R,16)});break;
 case 11:bot(270,535,1.08);o(270,223,80+9*sin(t*6),82,Y,7);txt('!',270,268,128,D);break;
 case 12:case 13:{
 const h=n===12?Math.min(1,p*1.7):1;
 for(let i=0;i<10;i++)stroke([[i*60,200],[i*60,710]],'#ffffff22',2);
 badge(n===12?'2 + 1 = ?':'KÍNH TAM GIÁC');
 at(270,495,1.68,n===13?.12*sin(5*u):0,()=>{if(n===13)stroke([[-12,0],[12,0]],Y,14);
 for(let j of [-1,1])lens(j*(59+180*(1-h)),0,Y);lens(0,-87-(n===12?Math.max(0,1-p*1.4)*200:0),Y)});
 if(n===13)for(let i=0;i<12;i++)star(270+199*cos(i*PI/6),425+192*sin(i*PI/6),pop*1.4,F);break}
 case 14:bo(270,448,1.32,3);for(let i=0;i<7;i++)star(270+211*cos(i*PI/3),427+200*sin(i*PI/3),1+sin(t*6+i)*.45);break;
 case 15:bot(270,421,1.28+.12*p);break;
 case 16:at(270,435,1+.62*p,0,()=>{c.translate(-270,-435-186*p);chart()});badge('ĐỌC KỸ NHÉ!');break;
 case 17:bo(245,378,.99,3);at(270,602+120*(1-pop),1,-.06,()=>{rect(-181,-76,362,150,8,F,7);txt('HÓA ĐƠN',0,-30,26,D);txt('3 × 100 = 300',0,32,47,R)});break;
 case 18:bot(270,419,1.24+.16*p);if(u>1.8)badge('Ơ KÌA CHÚ?!');break
}
const words=line.trim().split(/\s+/),rows=[''];
c.font='900 31px Arial,sans-serif';
for(let w of words){if(c.measureText(rows.at(-1)+' '+w).width>414&&rows.at(-1))rows.push('');rows[rows.length-1]+=(rows.at(-1)?' ':'')+w}
const y=778-(rows.length-1)*19;
rect(28,y-38,468,rows.length*39+23,22,D,3);rows.forEach((v,i)=>txt(v,262,y+i*39,31,i===rows.length-1?Y:F,422));
}
