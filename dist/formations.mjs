import * as T from './vendor/three.module.js';
const A='#1864ad',B='#be4034',sand='#fff5da';
const ease=t=>t*t*(3-2*t);
export async function terrain(d){
 const exact=d.sides.kind==='getty',data=exact?await (await fetch('documentary/ridges.json')).json():null;
 const n=d.sides.count,N=101;
 let seed=1701;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const R=new T.WebGLRenderer({antialias:true}),S=new T.Scene(),C=new T.PerspectiveCamera(43,16/9,.1,220);
 R.setSize(d.res*16/9,d.res);R.setClearColor(0xf3ebd8);
 S.fog=new T.Fog(0xf3ebd8,49,95);
 const sun=new T.DirectionalLight(0xffefcd,2.05);sun.position.set(-22,36,12);S.add(sun,new T.HemisphereLight(0xfff8eb,0xafa192,1.85));
 const heights=Float32Array.from({length:N*N},(_,i)=>exact?(data[i]-144)*.042:1.6*Math.sin(i%N*.11)+Math.cos((i/N|0)*.21+i%N*.1));
 function H(x,z){
  const a=Math.max(0,Math.min(99.99,50+x*1.25)),b=Math.max(0,Math.min(99.99,50+z*1.25)),k=(a|0)+(b|0)*N,u=a%1,v=b%1;
  return (1-v)*((1-u)*heights[k]+u*heights[k+1])+v*((1-u)*heights[k+N]+u*heights[k+N+1]);
 }
 const ground=new T.PlaneGeometry(80,80,100,100);ground.rotateX(-Math.PI/2);
 const pos=ground.attributes.position,colors=[];
 for(let j=0;j<pos.count;j++){
  const x=pos.getX(j),z=pos.getZ(j),h=heights[j];pos.setY(j,h);
  const f=Math.sin(Math.floor((x+z*.21)/5)*78+Math.floor((z-x*.24)/4)*19);
  const c=new T.Color(f>.36?0xd6bf83:f<-.36?0xb4b478:0xcbbe8b);
  c.multiplyScalar(.96+Math.sin(h*13)*.043+rand()*.027);colors.push(c.r,c.g,c.b);
 }
 ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));ground.computeVertexNormals();
 S.add(new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true})));
 const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,8),tree=new T.DodecahedronGeometry(.5),dummy=new T.Object3D();
 function instances(g,color,limit){
  const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({color}),limit);
  m.frustumCulled=false;m.count=0;S.add(m);
  return m;
 }
 function put(o,x,y,z,w,h,b,rot=0,swing=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,rot,swing,'YXZ');dummy.scale.set(w,h,b);dummy.updateMatrix();
  o.setMatrixAt(o.count++,dummy.matrix);
 }
 const trunks=instances(cube,0x69492e,800),leaves=instances(tree,0x426441,800),homes=instances(cube,0xf3dec0,120),roof=instances(cube,0x99593f,120),road=instances(cube,0xf3dbac,1300);
 for(let i=0;i<420;i++){
  const x=rand()*72-36,z=rand()*74-37;
  if(Math.abs(x)<18&&Math.abs(z)<20||Math.abs(x-8)<8&&z<-20)continue;
  const y=H(x,z),k=.6+rand()*.8;put(trunks,x,y+.36*k,z,.14,.84*k,.14);put(leaves,x,y+1*k,z,k,1.05*k,k);
 }
 for(let i=0;i<98;i++){
  const x=(exact?3:-5)+i%14*.83,z=-32+Math.floor(i/14)*1.35+rand()*.26,y=H(x,z),k=.5+rand()*.5;
  put(homes,x,y+k/2,z,.65,k,.91);put(roof,x,y+k,z,.73,.24,1);
 }
 for(const [dx,dz] of [[-39,27],[-23,65],[12,65],[30,35]]){
  const step=Math.hypot(dx,dz)/310;
  for(let j=0;j<310;j++){
   const x=(exact?8:0)+dx*j/310,z=-29+dz*j/310;
   put(road,x,H(x,z)+.015,z,step*1.4,.038,.34,-Math.atan2(dz,dx));
  }
 }
 const counts=[Math.round(n*(exact?.5671:.5)),0];counts[1]=n-counts[0];
 const teams=counts.map((size,k)=>{
  const color=k?0xd54230:0x176ac6;
  return {size,trim:instances(cube,0x282537,size*4),hands:instances(cyl,0xf7b638,size*2),body:instances(cube,color,size),hat:instances(cyl,color,size),head:instances(cyl,0xffb532,size),limbs:instances(cube,k?0x9b3329:0x194984,size*4),foot:instances(cyl,0x867956,size),flag:instances(cube,color,8)};
 });
 const project=(x,y,z)=>{const v=new T.Vector3(x,y,z).project(C);return [(v.x+1)*640,(1-v.y)*360];};
 function tag(c,at,text,bg,offset){
  let [x,y]=at;
  if(x<0||x>1280||y<78||y>580)return;
  c.font='bold 18px Arial';const w=Math.min(300,c.measureText(text).width+28),left=Math.min(1260-w,Math.max(20,x-w/2)),top=Math.min(505,Math.max(78,y+offset));
  c.strokeStyle='#1c2e33';c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(left+w/2,top+18);c.stroke();
  c.fillStyle=bg;c.fillRect(left,top,w,36);c.strokeRect(left,top,w,36);
  c.fillStyle=sand;c.textAlign='center';c.fillText(text,left+w/2,top+24,w-14);c.textAlign='left';
 }
 return {draw(c,shot,u,part,index){
  const day=Number(part.heading.match(/July (\d)/)?.[1])||0;
  const z0=exact?(day===1?-20:day===2?18:day===3?-3:0):0;
  const focusX=exact?(day===1?5:0):0;
  const t=ease(u),v=index%5,centres=[],angle=(index*.77)%1-.5;
  for(const [k,m] of teams.entries()){
   for(const mesh of Object.values(m))if(mesh.isInstancedMesh)mesh.count=0;
   const dir=k?1:-1,rows=shot==='column'?9:shot==='fan'?4:6,cols=Math.ceil(m.size/rows);
   const move=shot==='hold'?0:shot==='withdraw'?-t*4:shot==='column'?t*5:t*(k?3.1:1.2);
   const cx=focusX-dir*((k?10:6.2)-move),cz=z0+(k?-1:1)*(shot==='split'?4*t:1.3);
   centres.push([cx,cz]);
   for(let j=0;j<m.size;j++){
    const row=j%rows,col=Math.floor(j/rows),spread=col-(cols-1)/2;
    const phase=(6+index%5)*Math.PI*u+j*.34+index,step=shot==='hold'?0:Math.sin(phase)*Math.min(1,u*9,(1-u)*9);
    let x=cx-dir*(row-rows/2)*.87,z=cz+spread*(.8+12/cols*.19)+Math.floor(spread/6)*.66;
    if(shot==='fan')x-=dir*Math.abs(spread)*.12*t;
    if(shot==='column')z+=Math.sin(x*.32)*1.6;
    if(shot==='split')x+=dir*Math.sin(spread*.4)*1.5;
    if(shot==='orbit')z+=dir*2*u;
    const y=H(x,z),bob=.038*Math.abs(step),headY=y+.88+bob;
    put(m.foot,x+.08,y+.025,z,.66,.025,.55);
    put(m.body,x,y+.53+bob,z,.32,.4,.48);
    put(m.head,x,headY,z,.35,.28,.35);put(m.hat,x,headY+.17,z,.43,.14,.43);
    put(m.trim,x,y+.407+bob,z,.35,.062,.494);
    put(m.trim,x+dir*.137,headY+.116,z,.245,.034,.37);
    for(const a of [-1,1]){
     put(m.trim,x+step*a*.17+dir*.031,y+.069+bob,z+a*.116,.27,.116,.207);
     put(m.hands,x-step*a*.15,y+.317+bob,z+a*.296,.146,.119,.146);
     put(m.limbs,x+step*a*.089,y+.18+bob,z+a*.116,.19,.37,.195,0,a*step*.52);
     put(m.limbs,x-step*a*.075,y+.51+bob,z+a*.296,.16,.38,.12,0,-a*step*.42);
    }
    if(j===0||j===Math.floor(m.size/2)){
     put(m.flag,x,y+1.1,z+.37,.052,2.25,.052);
     put(m.flag,x-.47,y+2.03,z+.37,.95,.53,.045,Math.sin(u*12)*.21);
    }
   }
   for(const mesh of Object.values(m))if(mesh.isInstancedMesh)mesh.instanceMatrix.needsUpdate=true;
  }
  let tx=focusX-1,tz=z0,az=angle*.6+t*.27,r=32,h=21;
  if(shot==='orbit'){az=-1.12+t*1.55;r=30;h=15+8*t;}
  if(shot==='top'){az=.01+t*.09;r=3;h=35+8*t;}
  if(shot==='wide'){r=38-t*10;h=25-7*t;}
  if(shot==='fan'){az=-.62+t*.24;r=23;h=22;tz+=3;}
  if(shot==='split'){r=27-6*t;h=28-9*t;az=.71-t*.32;}
  if(shot==='column'||shot==='track'||shot==='hold'){
   const side=shot==='hold'?0:shot==='column'?1:index%2;
   [tx,tz]=centres[side];tz+=(u-.5)*6;
   az=(side?1:-1)*(1.17+.55*t);r=shot==='track'?8.3:12;h=shot==='hold'?3.1:4.5+t*2;
  }
  if(shot==='withdraw'){r=21+u*15;h=11+u*18;}
  az+=.045*v;C.position.set(tx+r*Math.sin(az),h+H(tx,tz),tz+r*Math.cos(az));
  C.lookAt(tx,H(tx,tz)+.66,tz);C.updateMatrixWorld();R.render(S,C);
  c.drawImage(R.domElement,0,0,1280,720);
  if(r>=18||h>25){
   centres.forEach(([x,z],k)=>tag(c,project(x,H(x,z)+1,z),d.sides.names[k],k?B:A,k?-85:-65));
   if(exact){
    const [name,x,z]=day===1?['GETTYSBURG',8.28,-29.13]:day===2?['LITTLE ROUND TOP',.89,27.9]:['CEMETERY RIDGE',1.45,-.5];
    tag(c,project(x,H(x,z),z),name,'#183944',50);
   }
  }
  c.fillStyle='#112b37ea';c.fillRect(38,536,664,36);c.font='bold 16px Arial';c.fillStyle=sand;
  c.fillText((exact?'RELIEF 3D':'SCHEMATIC')+'   /   '+n+' SYMBOLIC FIGURES    •    POSITIONS APPROXIMATE',54,560,630);
 },dispose(){S.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});R.dispose();}};
}
