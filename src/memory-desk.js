import {ease,debris,hinge as pivotMesh} from './memory-motion.js';
import * as T from '../vendor/three.module.js';

export function desk(m){
  const {w,h,portrait:p,point,depth,add,place,batch,ball,rod,path,box,solid,floor,random}=m;
  const edge=p?854:947;
  floor(()=>edge,0);
  // Walls, ceiling and window recess behind the desk.
  const corner=p?455:1660,ceiling=p?510:334;
  box(corner*.5,edge*.5,5.25,corner+80,edge+100,42);
  box((w+corner)*.5,edge*.5,5.14,w-corner+44,edge+100,34,0,0,-.55);
  solid([[-60,-80],[w+60,-80],[w+60,ceiling-178],[corner,ceiling],[-60,ceiling-151]],4.65,64);
  const win=p?[[547,484],[747,382],[747,695],[547,734]]:[[1908,226],[2461,0],[2461,606],[1908,746]];
  solid(win,4.12,47);
  for(let i=0;i<4;i++){
    const a=win[i],b=win[(i+1)%4];
    rod([...a,4.08],[...b,4.08],p?7:15,undefined,4);
  }
  for(const s of [.0,.5,1]){
    const x=T.MathUtils.lerp(win[0][0],win[1][0],s);
    box(x,(win[0][1]+win[3][1])/2,4.05,p?7:17,win[3][1]-win[1][1],18);
  }
  for(let i=0;i<10;i++)box(win[0][0]+i*(p?14:38),edge-40,4,p?11:29,130,38,5);
  const bx=p?412:1540,by=p?779:827;
  box(bx,by+56,3.98,p?243:643,77,190,10);
  box(bx,by,3.94,p?235:628,64,178,27);
  ball(bx+(p?65:193),by-36,3.91,p?46:115,26,52);
  box(p?383:1496,p?755:754,3.4,p?24:50,p?254:450,44,3,-.05);
  box(p?422:1600,by+44,3.41,p?142:315,18,140,5);
  batch('Bedroom, ceiling and window');
  function bookStack(x,right,bottom,heights,d,slant){
    for(const [i,height] of heights.entries()){
      const y=bottom-height,offset=Math.sin(i*3.1)*12;
      const front=right+offset-i*5;
      const corners=[[x,y+slant],[front,y],[front+4,bottom],[x,bottom+slant]];
      solid(corners,d,215,5);
      for(const Y of [y,bottom])rod([x,Y+slant,d-.006],[front+11,Y,d-.006],5,5,6);
      bottom=y-7;
    }
  }
  if(p){
    bookStack(-107,363,886,[128,116,112,103],1.74,-92);
    bookStack(658,983,809,[120,104],1.79,-108);
  }else{
    bookStack(367,1416,990,[244,161,134,168],1.82,-165);
    bookStack(2284,2910,1009,[271,221,225],1.71,-214);
  }
  batch('Hardcover books');
  for(const top of [false,true]){
    const [x,y,ex,ey,r]=p?(top?[-68,631,160,842,101]:[-57,1004,174,912,125]):
      (top?[-165,-32,818,703,286]:[-90,940,808,917,294]);
    const d=p?1.19:1.13;
    solid([[x-220,y-r],[ex,ey-r*.34],[ex,ey+r*.44],[x-220,y+r]],d+.12,300,6);
    for(let i=0;i<19;i++){
      const t=1-(1-i/19)**1.6;
      const scale=r*(1-.63*t),z=d+t*.34;
      const ring=new T.TorusGeometry(scale*z,scale*z*.036,8,56);
      ring.rotateY(1.02).rotateZ(top?.58:.10);
      place(ring,point(T.MathUtils.lerp(x,ex,t),T.MathUtils.lerp(y,ey,t),z));
    }
  }
  batch('Wire bound notebooks');
  const [x,y,b,a,angle]=p?[245,841,148,392,-.174]:[1024,739,364,831,-.187];
  const d=depth(y+a/2);
  box(x,y,d,b,a,b*.61,b*.265,angle,.30);
  const eraser=batch('Rubber eraser');
  const rubber=new T.MeshStandardMaterial({color:0xb6b4b1,roughness:1});
  rubber.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 local;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n local=position;');
    shader.fragmentShader='varying vec3 local;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 cell=floor(local*.29);
      float pits=fract(4581.2*sin(dot(cell,vec3(18.4,91.2,45.8))));
      diffuseColor.rgb*=.975+.05*pits-.32*step(.988,pits);
    `);
  };
  eraser.material=rubber;
  // Keep the movable prop ahead of the wire binding at every tilt.
  eraser.renderOrder=2;eraser.material.depthTest=false;
  const [base,elbow,hinge,shade]=p?[[539,866,2.1],[623,482,2.13],[488,243,1.96],[370,294,1.7]]:
    [[1935,927,2.45],[2025,409,2.36],[1736,104,2.18],[1582,259,1.89]];
  const k=p?.62:1;
  ball(...base,161*k,42*k,155*k);
  for(const [a,b] of [[base,elbow],[elbow,hinge]]){
    for(const side of [-1,1]){
      const offset=side*17*k;
      rod([a[0]+offset,a[1],a[2]],[b[0]+offset,b[1],b[2]],9*k,9*k,4);
    }
    ball(...b,30*k,36*k,22*k);
  }
  path([hinge,[hinge[0]-27*k,hinge[1]-62*k,hinge[2]],[shade[0]+62*k,shade[1]-167*k,shade[2]]],5*k);
  const profile=[[0,0],[165,0],[169,8],[160,56],[139,109],[97,154],[67,166],[65,231],[51,252],[0,255]];
  const g=new T.LatheGeometry(profile.slice(1).map(([r,v])=>new T.Vector2(r*k*shade[2],v*k*shade[2])),64);
  place(g.rotateX(-.72).rotateZ(-.39),point(...shade));
  ball(shade[0]+16*k,shade[1]-34*k,shade[2]+.025,50*k);
  batch('Articulated lamp');
  // The pencil rests on a face and rolls about its long axis in front of the stack.
  const pencil=new T.Group();
  const radius=p?22:43,length=p?295:855;
  function section(start,end,r1,r2,color,facets){
    const shape=new T.CylinderGeometry(r2,r1,end-start,facets).rotateZ(-Math.PI/2);
    const part=new T.Mesh(shape,new T.MeshStandardMaterial({color,flatShading:facets===6}));
    part.position.x=(start+end)*.5;pencil.add(part);
  }
  section(0,.78*length,radius,radius,0xaaa9a7,6);
  section(.78*length,.957*length,radius,radius*.21,0xd3cec6,6);
  section(.957*length,length,radius*.21,.5,0x454444,12);
  m.scene.add(pencil);
  const paper=new T.IcosahedronGeometry(p?99:241,3),pos=paper.attributes.position;
  for(let i=0;i<pos.count;i++){
    const q=new T.Vector3().fromBufferAttribute(pos,i);
    q.multiplyScalar(1.83*(.98+.11*Math.sin(q.x*.092)*Math.cos(q.z*.08)+.12*Math.sin(q.y*.17+q.x*.13)));
    pos.setXYZ(i,q.x,q.y,q.z);
  }
  paper.computeVertexNormals();
  place(paper,point(p?654:2370,p?865:860,1.83));batch('Crumpled paper');

  const axis=new T.Vector3(0,0,1);
  const cornerPoint=point(x+.55*b,y+a*.47,d);
  const rubberVertices=eraser.geometry.attributes.position;
  const vertex=new T.Vector3();
  const lamp=new T.PointLight(0xfff4db,0,0,2);
  lamp.position.copy(point(...shade));lamp.position.z+=h*.38;m.scene.add(lamp);
  const stripe=new T.Mesh(new T.BoxGeometry(length*.7,radius*.14,radius*.18),
    new T.MeshStandardMaterial({color:0x76746e}));
  stripe.position.set(length*.394,radius*.49,radius*.824);pencil.add(stripe);
  const slope=p?-.316:-.099;
  const shadow=(width,height)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.ShaderMaterial({
      transparent:true,depthWrite:false,depthTest:false,uniforms:{opacity:{value:.48}},
      vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform float opacity;void main(){
        gl_FragColor=vec4(.035,.031,.028,opacity*exp(-18.*dot(v,v)));}`
    }));
    m.scene.add(mesh);return mesh;
  };
  const penShade=shadow(w*.56,h*.12),contact=shadow(b*2.7*d,b*.54*d);
  const crumbs=debris(m,86,0x9d9992,()=>{
    const u=random(),speed=random(),delay=random()*.22,r=b*(.012+random()**2*.042);
    return (o,t)=>{
      const age=Math.max(0,t-5.93-delay);
      const spread=1-Math.exp(-age*4);
      const lift=Math.abs(Math.sin(age*10))*Math.exp(-age*3.9);
      o.position.copy(cornerPoint);
      o.position.x+=a*d*(-.19+.85*u+.20*spread*speed);
      o.position.y+=b*d*(.47*lift*speed+.15*(u-speed)-.055);
      o.position.z+=b*d*(.45+speed);
      o.rotation.set(8*speed,6*spread,7*u);
      o.scale.setScalar(age>0?r*d:0);
    };
  });
  m.animate=t=>{
    const power=ease(t,1.76,2.08);
    lamp.intensity=power*h*h*.72;
    m.material.uniforms.power.value=power;
    const roll=1.72*ease(t,2.24,4.24)-.31*ease(t,4.24,4.98)+.14*ease(t,5.93,6.68);
    const rollAngle=roll*Math.PI/3;
    const contactHeight=radius*(1-Math.cos(rollAngle));
    const px=p?115:355,py=(p?1075:1219)+radius*roll*1.22;
    const z=.73;
    pencil.position.copy(point(px,py-contactHeight*.25,z));
    pencil.rotation.set(rollAngle,p?-.19:-.24,slope,'ZYX');
    pencil.scale.setScalar(z);
    penShade.position.copy(point(px+length*.43,py+radius+length*.46*Math.sin(-slope),1));
    penShade.rotation.z=slope;
    const anticipation=.142*Math.sin((t-2.95)*4.17)*ease(t,2.95,3.72)*(1-ease(t,4.23,4.73));
    const elapsed=Math.max(0,t-5.93);
    const fall=Math.min(1,Math.max(0,(t-4.26)/1.67))**2.14;
    const tilt=anticipation-(Math.PI/2-angle)*fall+.18*Math.abs(Math.sin(12*elapsed))*Math.exp(-4.2*elapsed);
    pivotMesh(eraser,cornerPoint,axis,tilt);
    // Let the rounded rubber settle onto its long side around the contact edge.
    const floor=y+a*.5;
    let correction=-Infinity;
    for(let i=0;i<rubberVertices.count;i++){
      vertex.fromBufferAttribute(rubberVertices,i).applyQuaternion(eraser.quaternion).add(eraser.position);
      correction=Math.max(correction,(floor-m.horizon)*vertex.z/m.f-vertex.y);
    }
    eraser.position.y+=correction;
    contact.position.copy(cornerPoint);
    contact.position.x+=d*(-.48*b+fall*(a*.44+.46*b));
    contact.position.y-=d*(a*.03+.004*b);
    contact.position.z+=d*2;
    contact.scale.x=1+1.48*fall;
    contact.material.uniforms.opacity.value=.59+.18*power;
    crumbs(t);
  };
}
