import * as THREE from './vendor/three.module.js';

export async function createTopicGraphics(record,{width=960,height=540}={}) {
  if (record.style === 'hanoi') {
    try {
      const images = await Promise.all([1,2,3,4].map(index => {
        const image = new Image();
        image.src = 'topic-scenes/0'+index+'-hanoi.jpg';
        return image.decode().then(()=>image);
      }));
      return {
        draw(ctx,t,_,duration) {
          const index = Math.min(3,Math.floor(t/duration*images.length));
          const image = images[index];
          const zoom = 1+((t/duration*4)%1)*.10;
          const scale = Math.max(width/image.width,height/image.height)*zoom;
          const w=image.width*scale,h=image.height*scale;
          ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
          drawLabels(ctx,record,width);
        },
        dispose() {}
      };
    } catch {
      // The general 3D set is also usable if an illustration could not load.
    }
  }

  const moon = record.style === 'moon';
  const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(width,height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(moon ? '#11192e' : '#263a44');
  const camera = new THREE.PerspectiveCamera(width<height ? 58 : 45,width/height,.1,100);
  scene.add(new THREE.HemisphereLight(0xfff4d8,0x657c9f,2.5));
  const light = new THREE.DirectionalLight(0xffdfae,3);
  light.position.set(-3,6,5);
  scene.add(light);
  const fill = new THREE.DirectionalLight(0x88aeea,1.1);
  fill.position.set(5,3,-4);
  scene.add(fill);
  const materials = new Map();
  const geometries = new Map();
  function piece(kind,dimensions,color,pos,parent=scene) {
    const key=kind+dimensions.join(',');
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.52}));
    if (!geometries.has(key)) {
      let geometry;
      if(kind==='cylinder') geometry=new THREE.CylinderGeometry(dimensions[0],dimensions[0],dimensions[1],20);
      else if(kind==='rock') geometry=new THREE.IcosahedronGeometry(dimensions[0],0);
      else geometry=new THREE.BoxGeometry(...dimensions);
      geometries.set(key,geometry);
    }
    const mesh = new THREE.Mesh(geometries.get(key),materials.get(color));
    mesh.position.set(...pos);
    parent.add(mesh);
    return mesh;
  }
  function box(w,h,d,color,x,y,z,parent) {return piece('box',[w,h,d],color,[x,y,z],parent);}
  function cyl(r,h,color,x,y,z,parent) {return piece('cylinder',[r,h],color,[x,y,z],parent);}
  function figure(x,z,accent) {
    const group = new THREE.Group();
    group.position.set(x,0,z);
    scene.add(group);
    const lite=moon ? '#ebebe0' : accent;
    const dark=moon ? '#b9c0be' : '#183646';
    box(.8,.85,.47,lite,0,1.36,0,group);
    box(.36,.22,.04,moon?'#cb8a46':'#e0b067',.02,1.37,.26,group);
    cyl(.31,.49,moon?'#e6e8de':'#edb748',0,2.04,0,group);
    cyl(.16,.09,dark,0,2.32,0,group);
    box(.44,.19,.06,moon?'#453847':'#27323a',0,2.065,.28,group);
    const arms=[],legs=[];
    for(const side of [-1,1]) {
      const arm=new THREE.Group();
      group.add(arm);
      arm.position.set(side*.51,1.67,0);
      arm.rotation.z=side*.15;
      box(.24,.62,.27,lite,0,-.29,0,arm);
      cyl(.116,.18,moon?'#e8e6d8':'#edb748',0,-.64,.035,arm);
      arms.push(arm);
      const leg=new THREE.Group();
      group.add(leg);
      leg.position.set(side*.21,.93,0);
      box(.33,.66,.32,dark,0,-.34,0,leg);
      box(.37,.20,.53,lite,0,-.81,.09,leg);
      legs.push(leg);
    }
    return {group,arms,legs,x};
  }
  box(34,.3,24,moon?'#8e8999':'#76857e',0,-.24,0);
  const cast=[figure(-.9,.4,'#b96845'),figure(1.05,-.3,'#4b9293')];
  for(let x=-6;x<=6;x+=.7) for(let z=-4;z<2;z+=.7) {
    cyl(.11,.055,moon?'#9b95a1':'#89998d',x,-.063,z);
  }
  if (moon) {
    const earth=piece('rock',[.92],'#557ba7',[3.6,4,-7]);
    earth.rotation.z=.2;
    box(1.55,.64,1.43,'#b18251',.0,.42,-3.45);
    box(1.19,.86,1.10,'#d0cebe',0,1.09,-3.45);
    box(.52,.31,.065,'#353e4c',0,1.27,-2.885);
    for(const x of [-1,1]) {
      box(.16,.74,.18,'#b19c7d',x,.32,-3.4).rotation.z=x*.34;
      cyl(.25,.10,'#c0ad8f',x*1.08,.02,-3.4);
    }
    for(let i=0;i<15;i++) {
      const k=i*.72;
      const stone=piece('rock',[.14+(i%4)*.045],'#6e687a',[Math.sin(k)*6.5,.05,-2+Math.cos(k)*5.2]);
      stone.rotation.set(i,.23*k,k);
    }
  } else {
    for(let i=0;i<6;i++) {
      box(.75,2.85,.43,i%2?'#566d6e':'#526165',i*1.25-3.15,1.34,-4.7);
      box(.78,.12,.55,'#9a9e7d',i*1.25-3.15,1.15,-4.43);
    }
    box(3.2,.57,.87,'#315661',0,.28,-2);
    box(3.45,.13,1.08,'#bd8f57',0,.61,-2);
    for(let i=0;i<7;i++) {
      box(.31,.084,.34,i%2?'#d6ccab':'#c78746',i*.33-.9,.72,-2);
    }
  }
  return {
    draw(ctx,t,index,duration) {
      for(const [i,actor] of cast.entries()) {
        const phase=t*4.6+i*1.8;
        actor.group.position.x=actor.x+Math.sin(t*.7+i)*.17;
        actor.group.position.y=.035*Math.abs(Math.sin(phase));
        actor.group.rotation.y=.28*Math.sin(t*.50+i);
        actor.arms.forEach((arm,j)=>{arm.rotation.x=.32*Math.sin(phase+j*Math.PI);});
        actor.legs.forEach((leg,j)=>{leg.rotation.x=.09*Math.sin(phase+j*Math.PI);});
      }
      const pan=Math.min(t/Math.max(duration,1),1);
      camera.position.set(3.9-6.9*pan,2.8+.33*Math.sin(pan*5),7.0-.48*Math.sin(pan*3));
      camera.lookAt(0,1.12,-.25);
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0);
      drawLabels(ctx,record,width);
    },
    dispose() {
      materials.forEach(value=>value.dispose());
      geometries.forEach(value=>value.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

function drawLabels(ctx,record,width) {
  ctx.fillStyle='rgba(15,31,34,.92)';
  ctx.fillRect(0,0,width,77);
  ctx.fillStyle='#ecc38e';
  ctx.fillRect(26,17,5,44);
  ctx.textAlign='left';
  ctx.font='bold 27px system-ui';
  ctx.fillStyle='#fff1d6';
  ctx.fillText(record.title,46,38,width-95);
  ctx.font='bold 13px system-ui';
  ctx.fillStyle='#c6dfd7';
  ctx.fillText('ILLUSTRATIVE RECONSTRUCTION  •  SOURCE: '+record.credit,46,60,width-95);
}
