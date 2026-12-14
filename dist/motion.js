import * as T from './vendor/three.module.js';
export function createMotion(record,w=720,h=1280){
 const air=/airlift|air transport|không vận/i.test(record.title+' '+record.script), city=/Hanoi|Vietnam|Viet Nam|Việt Nam|Saigon/i.test(record.title+' '+record.script);
 const R=new T.WebGLRenderer({antialias:true}),S=new T.Scene(),C=new T.PerspectiveCamera(46,w/h,.1,140);
 R.setSize(w,h);R.setClearColor(0x99cee3);S.fog=new T.FogExp2(0xffe6c9,.022);
 const sky=new T.HemisphereLight(0xfffaff,0xe2b5a0,1.8),sun=new T.DirectionalLight(0xffead1,2.35);
 sun.position.set(5,9,5);S.add(sky,sun);
 const cream=0xffedc8,blue=0x20486a,red=0xd7482f,dark=0x172739,gold=0xffb52f,steel=0x87a5b4,brown=0xb16938,green=0x267064;
 const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,18),ball=new T.SphereGeometry(1,18,12),mats=new Map(),pi=Math.PI;
 function obj(p,x,y,z,g,c,a,b,d){
  if(g&&!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.45}));
  const o=g?new T.Mesh(g,mats.get(c)):new T.Group();p.add(o);o.position.set(x,y,z);if(g)o.scale.set(a,b,d);return o;
 }
 const group=(p,x=0,y=0,z=0)=>obj(p,x,y,z),box=(p,c,x,y,z,a,b,d)=>obj(p,x,y,z,cube,c,a,b,d),cyl=(p,c,x,y,z,r,b)=>obj(p,x,y,z,round,c,r,b,r);
 const shadowMat=new T.MeshBasicMaterial({color:0x362839,transparent:true,opacity:.22,depthWrite:false});
 function shadow(p,x,z,a,d){
  const o=cyl(p,dark,x,.025,z,a,.01);o.scale.z=d;o.material=shadowMat;return o;
 }
 function crate(p,x,y,z,k=1){
  const q=group(p,x,y,z);q.scale.setScalar(k);
  box(q,brown,0,0,0,1,.76,.8);
  for(const i of [-1,1])box(q,cream,i*.32,0,0,.08,.78,.82);
  box(q,cream,0,.03,.41,.34,.24,.02);box(q,red,0,.06,.43,.19,.045,.02);
  return q;
 }
 const district=group(S);
 box(S,0xcab28e,0,-.18,0,180,.34,180);
 box(S,0x58616b,0,0,-3,160,.03,6);
 for(let x=-42;x<=42;x+=3)box(S,cream,x,.02,-3,1.55,.01,.11);
 for(let i=-8;i<=8;i++){
  const x=i*4.3,H=4+Math.cos(i*34)*1.5,z=-13-Math.abs(i%3);
  box(district,[0xe9b477,0xb77054,0xb5bda7,0xeacb98][(i+8)%4],x,H/2,z,4.1,H,4);
  box(district,city?red:blue,x,H,z,4.3,.35,4.3);
  box(district,brown,x+1,H+.55,z,.5,1,.6);
  for(let j=1;j<H-.3;j+=1.45)for(const u of [-1.25,0,1.25]){
   box(district,dark,x+u,j,z+2,.64,.9,.09);box(district,cream,x+u,j-.49,z+2,.84,.1,.25);
  }
  if(i%2===0){
   box(S,brown,x,1,-8,.35,2,.35);obj(S,x,2.6,-8,ball,green,1.2,1.55,1.2);
   shadow(S,x,-8,1.4,1);
  }
 }
 for(let i=-5;i<=5;i++){
  const x=i*2.4;
  for(let j=0;j<4;j++)box(S,j%2?0xceaf83:0xd5ba92,x,.002,j*2.4+1.2,2.38,.025,2.38);
 }
 const clouds=[];
 for(let i=0;i<12;i++){
  const q=group(S,i*7-42,7+Math.sin(i*3.4)*4,-22-i%4*4);clouds.push(q);
  for(let j=-1;j<2;j++)obj(q,j*1.7,0,0,ball,cream,2,1.5-.7*Math.abs(j),1.6);
 }
 const plane=group(S),props=[];
 obj(plane,0,0,0,ball,steel,3.6,.69,.71);box(plane,blue,0,.04,0,5.7,.16,1.36);
 obj(plane,2.42,.35,0,ball,dark,.72,.32,.54);
 box(plane,steel,0,-.1,0,1.66,.2,10.8);box(plane,steel,-2.9,.28,0,1,.15,3.9);
 box(plane,red,-2.95,.72,0,.96,1.55,.17).rotation.z=.26;
 for(const k of [-1,1]){
  box(plane,red,0,-.1,k*5.18,1.68,.22,.45);
  for(let i=-2;i<4;i++)box(plane,dark,i*.51,.19,.665*k,.26,.22,.05);
  for(const u of [1.36,3.45]){
   cyl(plane,blue,.54,0,u*k,.39,1.86).rotation.z=pi/2;
   const rotor=group(plane,1.54,0,u*k);props.push(rotor);
   box(rotor,dark,0,0,0,.09,1.98,.105);box(rotor,dark,0,0,0,.09,.105,1.98);
   obj(rotor,.05,0,0,ball,gold,.2,.18,.18);
  }
 }
 const truck=group(S),wheels=[];shadow(truck,0,0,3.1,1.08);
 box(truck,dark,0,.65,0,5.35,.4,1.84);box(truck,green,1.53,1.26,0,1.75,.97,1.92);
 box(truck,green,2.45,1.15,0,.82,.77,1.88);box(truck,blue,1.49,2,0,1.53,.76,1.81);
 box(truck,green,1.46,2.46,0,1.84,.23,2);
 box(truck,green,-1,1,0,3.36,.39,1.98);
 for(const k of [-1,1]){
  box(truck,green,1,2,.94*k,.15,.9,.1);
  box(truck,cream,2.89,1.22,.69*k,.09,.31,.31);
  for(const x of [-1.79,1.89]){
   const q=group(truck,x,.52,k*.94);wheels.push(q);
   cyl(q,dark,0,0,0,.52,.32).rotation.x=pi/2;cyl(q,steel,0,0,k*.16,.28,.04).rotation.x=pi/2;
   box(q,cream,0,0,k*.2,.38,.07,.02);
  }
  for(let i=0;i<3;i++)crate(truck,-2.08+i*1.08,1.58,k*.43);
 }
 for(let i=0;i<4;i++)box(truck,dark,2.88,.91+i*.14,0,.05,.075,.85);
 const people=[];
 function person(x,z,color,load){
  const p=group(S,x,0,z),body=group(p,0,.82,0),arms=[],legs=[];
  shadow(p,0,0,.7,.46);
  box(body,color,0,.43,0,.85,.88,.54);box(body,blue,0,.07,0,.84,.13,.56);
  box(body,cream,0,.52,.275,.07,.66,.03);
  cyl(body,gold,0,1.25,0,.414,.7);cyl(body,color,0,1.61,0,.46,.21);
  cyl(body,color,0,1.775,0,.2,.13);box(body,color,0,1.53,.36,.73,.083,.47);
  for(const k of [-1,1]){
   obj(body,k*.156,1.29,.391,ball,dark,.046,.075,.027);
   box(body,dark,k*.054,1.095,.411,.119,.029,.025).rotation.z=k*.2;
   const leg=group(p,k*.218,.84,0);legs.push(leg);
   box(leg,blue,0,-.38,0,.407,.72,.46);box(leg,dark,0,-.72,.05,.414,.23,.59);
   const arm=group(body,k*.548,.735,0);arms.push(arm);
   box(arm,color,0,-.327,0,.258,.69,.39);cyl(arm,gold,0,-.76,0,.164,.23);
  }
  if(load)crate(body,0,.46,.73,.89);
  people.push({p,body,legs,arms,load,x,z});return p;
 }
 person(0,2.1,red,true);person(-2,4,green,false);person(3,3,blue,true);person(5,1,gold,false);
 for(let i=0;i<5;i++)crate(S,4+i%3*1.05,.41+Math.floor(i/3)*.79,1);
 const fleet=[],convoy=[];
 if(record.documentary&&record.scale){
  const units=record.scale>=480?6:record.scale>=240?4:2;
  for(let j=0;j<units;j++){
   const truckCopy=truck.clone();S.add(truckCopy);convoy.push(truckCopy);
   if(air){const craft=plane.clone();S.add(craft);fleet.push(craft);}
  }
 }
 const clamp=x=>Math.max(0,Math.min(1,x));
 return {draw(ctx,t,index,duration){
  const time=t*30/duration,shot=Math.min(5,Math.floor(time/5)),u=time/5-shot;
  plane.visible=air;plane.position.set((time%10-5)*2.6,6.2+Math.sin(t*.63),-4);
  plane.rotation.set(.21*Math.sin(t),-.32,.06);props.forEach(o=>o.rotation.x=t*26);
  clouds.forEach((o,i)=>o.position.x=i*7-42+t*.22);
  const tx=(time+1)%10*2.75-13;
  truck.position.set(tx,0,-2);wheels.forEach(o=>o.rotation.z=-tx/.52);
  convoy.forEach((o,j)=>{
   o.position.set(tx+(j%2?1:-1)*(Math.floor(j/2)+1)*7,0,-4.35);
   wheels.forEach(w=>o.children[truck.children.indexOf(w)].rotation.z=w.rotation.z);
  });
  fleet.forEach((o,j)=>{
   o.position.copy(plane.position);o.position.x+=(j%2?1:-1)*(Math.floor(j/2)+1)*10;
   o.position.z-=10+Math.floor(j/2)*8;o.position.y+=Math.sin(t+j)*.72+1.4;
   o.rotation.copy(plane.rotation);props.forEach(r=>o.children[plane.children.indexOf(r)].rotation.x=t*26);
  });
  people.forEach(({p,body,legs,arms,load,x,z},i)=>{
   const sign=i%2?-1:1,dist=((time+i*3)%10-5)*1.32;
   p.position.set(sign*dist+x,0,z);p.rotation.y=sign*1.05;
   const phase=time*6.4+i;body.position.y=.82+.042*Math.cos(phase*2);
   body.rotation.y=.07*Math.sin(phase);
   legs.forEach((l,j)=>{const v=Math.sin(phase+j*pi);l.rotation.x=.41*v;arms[j].rotation.x=load?-1.21+.03*v:-.53*v;});
  });
  const follow=people[0].p.position,px=plane.position.x,py=plane.position.y;
  function view(x,y,z,a,b,c){C.position.set(x,y,z);C.lookAt(a,b,c);}
  if(air&&(shot===0||shot===5||shot===2)){
   if(shot===2)view(px+10,py+6-u*4,6,px,py,-4);
   else if(shot===5)view(px-9,py+4-u*3,10+u*6,px,py,-4);
   else view(px+5-u*3,py-1.3+u*3,9+u*4,px,py,-4);
  }else if(shot===1){
   view(tx+6-u*4,3.3-u,9,tx,1.34,-2);
  }else if(shot===3){
   view(follow.x+5-u*3,4.6-u,10,follow.x,1.5,2.1);
  }else if(shot===4||shot===0){
   view(follow.x+3.45-u*2,1.6+u,7.65,follow.x,1.28,2.1);
  }else view(8-13*u,6+3*u,14,0,1,0);
  people[1].p.visible=shot!==4&&shot!==3&&shot!==0;
  if(record.documentary){
   if(index%4===2)view(tx+9-18*u,11+Math.cos(index)*3,17,tx,1,-2);
   else if(index%4===1&&air)view(px+12,py+11,14-u*5,px,py,-9);
   else if(index%4===3)view(12-u*20,17+u*9,9,0,1,-3);
   C.position.y+=Math.sin(index*1.32)*.68;
   sun.intensity=1.8+Math.cos(index)*.8;
   sun.position.x=Math.sin(index*7)*7;
  }
  R.render(S,C);ctx.drawImage(R.domElement,0,0,w,h);
  if(record.documentary)return;
  const grad=ctx.createLinearGradient(0,0,0,h*.27);grad.addColorStop(0,'rgba(12,27,46,.68)');grad.addColorStop(1,'rgba(12,27,46,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h*.27);
  ctx.fillStyle='#ffcd64';ctx.fillRect(w*.07,h*.079,44,5);ctx.fillStyle='white';ctx.font='bold 25px sans-serif';
  ctx.fillText(record.title.toUpperCase(),w*.07,h*.116,w*.86);
  ctx.fillStyle='#ffdb94';ctx.font='bold 17px sans-serif';ctx.fillText('ILLUSTRATION    /    0'+(shot+1)+'   —   06',w*.07,h*.14);
 },dispose(){S.traverse(o=>o.geometry?.dispose());mats.forEach(m=>m.dispose());shadowMat.dispose();R.dispose();}};
}
