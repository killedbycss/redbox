import * as T from '../vendor/three.module.js';
import {miniature} from './miniature.js?v=product-3';
import {ease} from './memory-motion.js?v=product-3';
import {surface,pageSurface,pencilSurface,rubberSurface} from './desk-materials.js?v=product-3';

let maps;
export function deskReady(){
  if(!maps){
    const loader=new T.TextureLoader();
    maps=['practice-room','railway-sketch','rubber-grain'].map(name=>{
      const tex=loader.load(new URL('../assets/memories/'+name+'.jpg',import.meta.url).href);
      tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=8;
      return tex;
    });
  }
  return maps.every(tex=>tex.image);
}

// Subdivide the flat faces as well as the chamfers. A used eraser is tapered
// where the drawing end has been rubbed away, with small nicks on the edges.
function wornRubber(){
  const geo=new T.BoxGeometry(1.54,3.32,1.18,34,70,26);
  const pos=geo.attributes.position;
  const p=new T.Vector3(),core=new T.Vector3(),n=new T.Vector3();
  const half=new T.Vector3(.77,1.66,.59),inner=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);
    const {x,y,z}=p,wear=ease(y,.76,1.66);
    const radius=.155+.15*wear+.047*ease(-y,1.15,1.66);
    inner.copy(half).addScalar(-radius);
    core.copy(p).clamp(inner.clone().negate(),inner);
    n.subVectors(p,core).normalize();
    const edge=1-Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z));
    const chips=Math.sin(x*91+y*23)*Math.cos(z*62+y*83);
    const dents=Math.sin(x*11-y*5)*Math.sin(z*13+y*9);
    p.copy(core).addScaledVector(n,radius+(.045*edge+.003)*(chips+dents));
    p.y-=wear*(.111+.137*x-.048*z);
    p.x+=.019*Math.sin(2*y)-wear*.055*x;
    p.z*=1-.049*wear-.02*x*x;
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function pencilShape(){
  // Rings share the same axis so the graphite, cedar, lacquer, crimped
  // ferrule and the small pink plug roll as one object.
  const rings=[[-3.01,.001],[-3.01,.11],[-2.99,.132],[-2.76,.138],[-2.755,.153],
    [-2.74,.157],[-2.26,.157],[-2.24,.15],[-2.233,.144,1],[2.44,.144,1],
    [2.55,.136],[3.04,.042],[3.18,.017],[3.205,.003]];
  const points=[],index=[];
  for(const [i,[x,r,hex]] of rings.entries()){
    for(let j=0;j<48;j++){
      const a=j*Math.PI/24;
      const radius=hex?r*Math.cos(Math.PI/6)/Math.cos((j%8-4)*Math.PI/24):r;
      const k=points.length/3,next=k+(j===47?-47:1);
      points.push(x,radius*Math.cos(a),radius*Math.sin(a));
      if(i)index.push(k-48,next-48,k,k,next-48,next);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(index);geo.computeVertexNormals();
  return geo;
}

function sheet(){
  const geo=new T.PlaneGeometry(12.1,7.85,96,64);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const lift=ease(Math.abs(x),4.9,6.1)*(.046+.035*Math.sin(z*1.85+x))+
      ease(Math.abs(z),3.48,3.94)*(.053+.035*Math.cos(x*2.2))+.19*ease(z-x,8,10);
    pos.setY(i,lift);
  }
  geo.computeVertexNormals();
  return geo;
}

function shavings(set){
  const {scene,rand}=set;
  const count=114;
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),set.paint(0xc1a68d),count);
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,9),
    new T.MeshBasicMaterial({color:0x301a0e,transparent:true,opacity:.43,depthWrite:false}),count);
  scene.add(chips,shadows);
  chips.frustumCulled=shadows.frustumCulled=false;
  const o=new T.Object3D(),color=new T.Color();
  const seeds=Array.from({length:count},(_,i)=>{
    chips.setColorAt(i,color.setScalar(.28+rand()*.67));
    return {u:rand(),z:(rand()-.5)*1.46,phase:rand()*6.28,r:.007+.018*rand()**2};
  });
  return (t,origin,distance)=>{
    for(const [i,{u,z,phase,r}] of seeds.entries()){
      const age=t-4.14-2.78*u,spread=1-Math.exp(-5*Math.max(age,0));
      const x=origin+distance*ease(u,0,1)-1.28+.23*Math.sin(phase)*spread;
      const lift=.18*Math.abs(Math.sin(age*12))*Math.exp(-5*Math.max(0,age));
      const size=age>0?r:0;
      o.position.set(x,.9*size+lift,.79+z*(.74+spread*.59));
      o.rotation.set(0,phase+spread,.26*Math.cos(phase));
      o.scale.set(size*(1.3+u*2),size,size*.8);
      o.updateMatrix();chips.setMatrixAt(i,o.matrix);
      o.position.y=.003;o.position.x-=lift;
      o.rotation.set(-Math.PI/2,phase+spread,0,'YXZ');
      o.scale.set(size*(1.9+u*2),size*1.32,1);
      o.updateMatrix();shadows.setMatrixAt(i,o.matrix);
    }
    chips.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
  };
}

export function paperDesk(){
  deskReady();
  const set=miniature(31.5);
  const {scene,camera,mesh,place}=set;
  const [room,railway,rubber]=maps;
  scene.background=room;
  const lamp=place(new T.PointLight(0xffcc90,81),2.9,5.9,-2.1);
  scene.add(new T.HemisphereLight(0xffdfae,0xf1ae6d,.53));
  const uniforms={lamp:{value:lamp.position},power:{value:1},railway:{value:railway},rubber:{value:rubber},
    inverseRubber:{value:new T.Matrix4()},inversePencil:{value:new T.Matrix4()},
    erase:{value:0},pressure:{value:0},motion:{value:0}};
  const page=mesh(sheet(),surface(uniforms,pageSurface),-.54,0,-.05);
  page.rotation.y=.059;
  // The tiny gap at the leading edge is visible in the raking light.
  const contact=mesh(new T.PlaneGeometry(12.22,8.02),new T.MeshBasicMaterial({
    color:0x100802,transparent:true,opacity:.74,depthWrite:false}),-.6,-.023,.01);
  contact.rotation.set(-Math.PI/2,page.rotation.y,0,'YXZ');
  const eraser=mesh(wornRubber(),surface(uniforms,rubberSurface),0,0,0);
  const pencil=mesh(pencilShape(),surface(uniforms,pencilSurface),-2.42,.157,2.87);
  const dust=set.motes(185,15,0xb48956,r=>[r()*6-2.9,r()*4.7+.14,-r()*5]);
  const crumbs=shavings(set);
  const vertices=eraser.geometry.attributes.position;
  set.animate=t=>{
    const aspect=camera.aspect;
    const narrow=1-ease(aspect,.51,1.42);
    const framing=Math.max(1,1.45/aspect);
    const focus=-1.32*narrow;
    camera.fov=2*Math.atan(.282*Math.min(2.03,framing**.64))*180/Math.PI;
    camera.position.set(focus,4.15,13);camera.lookAt(focus,1.65,0);
    camera.updateProjectionMatrix();
    const width=Math.min(1,aspect*941/1672);
    const height=Math.min(1,1672/(941*aspect));
    room.repeat.set(width,height);
    room.offset.set((1-width)*.564,(1-height)*.77);
    uniforms.power.value=.76+.24*ease(t,.32,1.29);
    uniforms.motion.value=ease(t,.3,3.5);
    dust.value=t*.32;
    const fall=T.MathUtils.clamp((t-2.91)/1.23,0,1);
    const rebound=Math.max(0,t-4.14);
    const angle=(-.117+.057*Math.sin(t*4.9))*(1-fall)+Math.PI*.5*fall**2.16
      -.094*Math.abs(Math.sin(rebound*14))*Math.exp(-5.7*rebound);
    const drag=ease(t,4.16,7.08);
    const start=-3.02+.62*narrow;
    const travel=2.28-.22*narrow;
    const pivot=1.44*Math.sin(angle)+.574*(1-Math.cos(angle));
    eraser.rotation.set(0,-.31+.17*fall+.073*drag,-angle,'YXZ');
    eraser.position.set(start+pivot+travel*drag,0,.79+.1*Math.sin(13*drag));
    // Find the actual supporting point, including during the rebound.
    let bottom=Infinity;
    // In YXZ order the final yaw leaves the supporting height unchanged.
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<vertices.count;i++){
      bottom=Math.min(bottom,c*vertices.getY(i)-s*vertices.getX(i));
    }
    eraser.position.y=-bottom;
    const roll=2.08*ease(t,1.72,3.28)-.31*ease(t,3.28,3.82)+.19*ease(t,4.14,4.57);
    pencil.rotation.set(roll,-.137,0,'YXZ');
    pencil.position.z=2.71+.157*roll;
    for(const [object,uniform] of [[eraser,uniforms.inverseRubber],[pencil,uniforms.inversePencil]]){
      object.updateMatrix();uniform.value.copy(object.matrix).invert();
    }
    uniforms.pressure.value=ease(t,4.08,4.44);
    uniforms.erase.value=eraser.position.x+1.18;
    crumbs(t,start+2.014,travel);
  };
  return set;
}
