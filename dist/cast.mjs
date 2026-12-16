import * as T from './vendor/three.module.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
export function createCast(height){
 const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(34,16/9,.05,85);
 r.setSize(height*16/9,height,false);
 const mats=new Map(),geos=new Map(),dark=0x281e27,gold=0xffb535,cream=0xffebbd,navy=0x16415b,rust=0xb04423;
 function group(p,x=0,y=0,z=0){let g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
 function add(p,g,c,x,y,z){
  if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial({color:c,shininess:42,specular:0x343434}));
  let m=new T.Mesh(g,mats.get(c));m.position.set(x,y,z);p.add(m);return m
 }
 function box(p,c,x,y,z,w,h,d,a=0){
  const k=[w,h,d,a].join();
  if(!geos.has(k))geos.set(k,a?new RoundedBoxGeometry(w,h,d,2,a):new T.BoxGeometry(w,h,d));
  return add(p,geos.get(k),c,x,y,z)
 }
 const sphere=new T.SphereGeometry(1,20,14),cyl=new T.CylinderGeometry(1,1,1,36);
 function oval(p,c,x,y,z,w,h,d,g=sphere){let m=add(p,g,c,x,y,z);m.scale.set(w,h,d);return m}
 const sky=new T.HemisphereLight(0xfff3dc,0xbf927d,1.5),sun=new T.DirectionalLight(0xffdfa0,2.8),rim=new T.DirectionalLight(0xffce80,4);
 sun.position.set(-4,7,4);rim.position.set(4,4,-5);s.add(sky,sun,rim);
 const world=group(s),ground=box(world,0xc39a71,0,-.15,0,60,.3,22);
 for(let i=-12;i<=12;i++){
  box(world,0x856048,i*1.4,.006,0,.018,.004,16);
  box(world,0x815a3c,0,.012,i*1.4,36,.004,.019);
  oval(world,0x50796d,i*2,0,-16-Math.cos(i)*3,4,3+2*Math.sin(i*9),4);
  box(world,0x5c3430,i*4,2,-3.9,.34,4,.36);
  box(world,rust,i*4,3.65,-3.9,3.98,.31,.48);
  box(world,0x234440,i*4,4,-3.9,4,.36,3);
  box(world,0x613425,i*4,.19,-3.9,.53,.38,.51);
  oval(world,0xffcc6c,i*4+2,3.13,-3.8,.21,.31,.21).material.emissive.setHex(0xffa32b)
 }
 const village=group(world,0,0,-10);
 for(let i=-6;i<=6;i++){
  const x=i*3,h=1.64+Math.cos(i*3.5)*.4;
  box(village,i%2?cream:0xcd794b,x,h/2,0,2.8,h,2);
  for(const j of [-1,1]){
   box(village,0x334555,x,h+.22,j*.65,3.2,.19,1.5).rotation.x=j*.42;
   box(village,0x60382b,x+j*.8,.9,1,.65,.79,.11);
   box(village,cream,x+j*.8,.9,1.05,.08,.79,.1);
   box(village,cream,x+j*.8,.9,1.05,.65,.07,.1);
  }
  box(village,0x553d32,x,.61,1,.51,1.22,.09);
  box(village,0x724230,x-1.4,.82,1.6,.19,1.64,.19);
  for(let j=0;j<3;j++)oval(village,[0x426543,0x64813c,0x99ab4e][j],x-1.4,1.58+j*.38,1.6,.77-j*.15,.6,.72-j*.14,cyl);
 }
 const room=group(s,0,0,-1.9);
 box(room,0xa6532d,0,2,0,9,5,.12);
 for(const j of [-1,1]){
  box(room,0xffdd90,1.77*j,1.9,.1,1.94,2.36,.2).material.emissive.setHex(0x814624);
  for(let i=-2;i<=2;i++){
   box(room,0x522921,1.77*j+i*.47,1.9,.24,.057,2.43,.08);
   box(room,0x522921,1.77*j,1.9+i*.58,.25,1.97,.055,.08);
  }
 }
 box(room,dark,0,.63,.12,9,.13,.32);
 const train=group(s,0,0,-6);
 for(let i=-12;i<13;i++){
  const x=i*1.65;
  box(train,0x14605d,x,1.29,0,1.64,2.58,1.8);
  box(train,cream,x,1.83,1,1.64,1.09,.2);
  box(train,0x23394a,x,1.87,1.12,1.28,.81,.09,.04);
  box(train,0xfaa139,x,1.08,.95,1.64,.09,.11);
  box(train,dark,x,2.66,0,1.64,.23,2.3)
 }
 const face=new T.LatheGeometry([[0,-.39],[.38,-.39],[.44,-.37],[.47,-.32],[.47,.31],[.44,.37],[.39,.39],[0,.39]].map(a=>new T.Vector2(...a)),48);
 function actor(coat,scarf,style){
  const root=group(s),torso=group(root,0,.71),head=group(torso,0,1.21),arms=[],legs=[];
  oval(root,0x674533,0,.009,0,.79,.009,.45);
  box(torso,coat,0,.36,0,.88,.81,.56,.075);
  box(torso,scarf,0,.74,0,.99,.16,.68,.07);
  box(torso,scarf,-.24,.5,.32,.21,.55,.09,.03).rotation.z=-.16;
  box(torso,0x573124,0,.16,0,.9,.11,.57,.025);
  box(torso,0xe2aa57,0,.16,.3,.16,.1,.05,.016);
  for(let i=0;i<3;i++)oval(torso,cream,.06,.32+i*.14,.29,.032,.032,.017);
  add(head,face,gold,0,0,0);
  for(const j of [-1,1]){
   oval(head,dark,j*.164,.005,.442,.042,.068,.027);
   oval(head,0xffffff,j*.164-.009,.032,.467,.013,.016,.009);
   box(head,dark,j*.164,.126,.441,.129,.029,.03,.012).rotation.z=j*.15;
   oval(head,0xf48b39,j*.25,-.087,.398,.066,.032,.012).rotation.y=.54*j;
   const leg=group(root,j*.21,.7);legs.push(leg);
   box(leg,navy,0,-.31,0,.39,.61,.45,.036);box(leg,dark,0,-.57,.068,.41,.25,.61,.044);
   const arm=group(torso,j*.544,.605);arms.push(arm);
   box(arm,coat,0,-.22,0,.282,.71,.43,.113);box(arm,scarf,0,-.5,0,.29,.09,.44,.03);
   add(arm,new T.TorusGeometry(.113,.06,10,24,4.9),gold,0,-.69,.046).rotation.set(0,1.57,-.8);
  }
  add(head,new T.TorusGeometry(.16,.016,8,24,1.15),dark,0,-.286,.46).rotation.z=.995;
  oval(head,dark,0,.326,-.044,.534,.264,.524);
  if(style===1){
   oval(head,rust,0,.393,0,.532,.283,.532);
   oval(head,rust,0,.306,0,.546,.13,.546,cyl);
   oval(head,cream,0,.678,0,.113,.113,.113)
  }else{
   for(let i=-2;i<=2;i++)oval(head,dark,i*.184,.342,.353-i*i*.042,.197,.113,.193).rotation.z=.43;
   if(style===2)oval(head,dark,0,.26,-.494,.26,.26,.26)
  }
  const bag=group(arms[0],0,-1,0);
  box(bag,0x89411f,0,0,0,.28,.45,.77,.06);
  for(let j of [-1,1])box(bag,0xd89753,0,0,j*.21,.29,.46,.075,.016);
  const mail=group(arms[1],-.14,-.72,0);
  box(mail,cream,0,0,0,.59,.018,.39);
  box(mail,rust,.205,-.015,.12,.08,.012,.1);
  return {root,head,arms,legs,torso,bag,mail}
 }
 const cast=[actor(navy,rust,0),actor(0xcd7731,cream,1),actor(0x407765,0xecc172,2)];
 const snow=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(Array.from({length:5400},(_,i)=>Math.sin(i*i*13.03)*6),3)),new T.PointsMaterial({size:.049,color:0xffffff}));s.add(snow);
 return {draw(c,type,u,idx,variant=0){
  const k=+type.slice(5),winter=k===3,walk=k===1,close=k===0||k===4,v=u*u*(3-2*u),offset=walk?u*4-2:0;
  s.background=new T.Color(winter?0x889eb9:0xffdfaa);s.fog=new T.FogExp2(s.background,winter?.084:.049);
  sky.color.setHex(winter?0x98bfea:0xfff3dc);sun.intensity=winter?.85:2.65;ground.material.color.setHex(winter?0xd8e7fc:0xc39a71);
  snow.visible=winter;snow.position.y=-u*4;snow.rotation.y=u*.22;
  train.visible=k===2||k===5;train.position.x=k===2?10-18*v:12*v;
  room.visible=k===4;world.visible=k!==4;village.visible=!train.visible;world.position.x=-(idx%3)*1.4;
  cast.forEach(({root,head,arms,legs,torso,bag,mail},i)=>{
   root.visible=!i||!close;root.scale.setScalar(i===1?.69:i===2?.94:1);
   root.position.set(offset+[0,-1.04,1.18][i],0,[0,.28,-.48][i]);
   root.rotation.y=walk?1.36:k===5?3.05:k===2?-2.2:k===3?.38:-.23;
   head.rotation.y=k===0?-.53+1.3*v:k===2?.71*v:.32*Math.sin(u*4+i);
   if(variant===1&&k===0)head.rotation.y=.48-v;
   if(variant===2&&k===0)head.rotation.y=.26*Math.sin(u*3);
   head.rotation.x=k===4?.46*v:.09*Math.sin(i+u*5);
   const step=Math.sin((24-variant*2)*u+i*3);
   torso.position.y=.71+(walk?.052*Math.abs(step):.011*Math.sin(u*6+i));
   bag.visible=walk&&!i||k===5&&i===2;mail.visible=k===4;
   legs.forEach((m,j)=>{m.rotation.x=walk?.51*step*(j?1:-1):0;arms[j].rotation.x=walk?-m.rotation.x*.74:-.13});
   if(variant&&k===0)arms[variant%2].rotation.x=-.15-(variant===2?2.2:1.1)*Math.sin(Math.PI*u);
   if(variant===2&&walk&&i===1)arms[1].rotation.x=-2+.4*Math.cos(u*9);
   if(k===2&&i===1)arms[1].rotation.x=-2.3-.53*Math.sin(u*10);
   if(k===4)arms[1].rotation.x=-.87-1.41*(variant%2?1-v:v);
   if(winter)arms[0].rotation.x=-1.16;
  });
  const [x,y,z,h]=[[1.6-2*v,2.08,3.85-.45*v,1.84],[offset+1.7,1.16,6.3,1.24],[-3+2*u,2.15,6.6,1.26],[4-3*v,4.5-2*v,8-2*u,1],[ -1+u,2.67,4.16-.35*u,1.51],[.5+2*v,1.74+3*v,5+4*v,1.26]][k];
  const dx=variant===1?.95:variant===2?-.72:0;
  cam.position.set(x+dx,y+variant*.11,z+(variant===3?1.68*v:0));cam.lookAt(offset,h,0);r.render(s,cam);c.drawImage(r.domElement,0,0,1280,720)
 },dispose(){s.traverse(m=>m.geometry?.dispose());mats.forEach(m=>m.dispose());snow.material.dispose();r.dispose();r.forceContextLoss()}};
}
