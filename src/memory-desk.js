import {stationery,tabletop,rubberFinish,finish} from './memory-stationery.js?v=product-3';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {ease,debris} from './memory-motion.js?v=product-3';
import * as T from '../vendor/three.module.js';

export function desk(m){
  const {w,h,portrait:p,point,depth,place,batch,ball,rod,path,box,solid,random}=m;
  const edge=p?849:900;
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
  stationery(m);
  const [x,y,b,a,angle]=p?[245,841,148,392,-.174]:[1024,739,364,831,-.187];
  const d=depth(y+a/2);
  const shape=new RoundedBoxGeometry(b*d,a*d,b*.61*d,12,b*.257*d);
  // Shallow irregular wear along the bevels, in the eraser's own space.
  const surface=shape.attributes.position;
  for(let i=0;i<surface.count;i++){
    const v=new T.Vector3().fromBufferAttribute(surface,i);
    const wear=.004*Math.sin(.071*v.y+.02*v.z)*Math.cos(.045*v.x)+.006*Math.cos(.024*v.x+.018*v.y);
    const ends=Math.abs(v.y)/(a*d*.5);
    v.x*=1-.054*ends**4;
    v.y-=.039*b*d*Math.cos(v.x/(b*d)*3.7+.28)*ends**4;
    v.multiplyScalar(1+wear*1.36);
    surface.setXYZ(i,v.x,v.y,v.z);
  }
  shape.computeVertexNormals();
  const eraser=new T.Mesh(shape,rubberFinish());
  eraser.name='Rubber eraser';
  m.scene.add(eraser);
  const [base,elbow,hinge,shade]=p?[[541,866,2.1],[603,472,2.13],[468,249,1.96],[361,334,1.7]]:
    [[1935,927,2.45],[2025,409,2.36],[1736,104,2.18],[1582,259,1.89]];
  const k=p?.62:1;
  base[1]-=p?41:49;
  // The portrait projection includes the brass foot at the desk edge.
  if(!p){
    const baseShape=new RoundedBoxGeometry(378*k,66*k,298*k,6,32*k);
    const foot=new T.Mesh(baseShape,finish(0x434745,
      'diffuseColor.rgb*=.89+.10*noise3(local*.17)+.055*hash(floor(local*3.));'));
    foot.position.copy(point(base[0],edge,2.72));
    foot.position.y=m.ground+33*k*2.5;
    foot.scale.setScalar(2.5);
    foot.material.roughness=.38;
    foot.material.metalness=.33;
    m.scene.add(foot);
    const post=new T.Mesh(new T.CylinderGeometry(k*16,k*21,k*211,20),foot.material);
    post.position.copy(foot.position);
    post.position.y+=k*135;
    m.scene.add(post);
  }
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
  const radius=p?39:86,length=p?386:1220;
  function section(start,end,r1,r2,color,facets,detail=''){
    const shape=new T.CylinderGeometry(r2,r1,end-start,facets).rotateZ(-Math.PI/2);
    const mat=finish(color,detail);mat.flatShading=facets===6;
    if(facets===32){mat.roughness=.31;mat.metalness=.41;}
    const part=new T.Mesh(shape,mat);
    part.position.x=(start+end)*.5;pencil.add(part);
  }
  const R=radius;
  section(0,.78*length,R,R,0xb77b46,6,`
    float scratches=noise3(local*vec3(.31,.018,.019));
    float polish=noise3(local*vec3(.012,.18,.18));
    float raw=smoothstep(.73,.9,noise3(local*.039)+.18*polish);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.32,.18),raw);
    diffuseColor.rgb*=.44+.82*polish+.26*noise3(local*.4)-.62*smoothstep(.75,.94,scratches);
  `);
  section(.78*length,.933*length,R,R*.32,0xc29470,6,'diffuseColor.rgb*=.54+.65*noise3(local*vec3(.023,.32,.32));');
  section(.933*length,length,R*.32,R*.09,0x28272a,12);
  section(0,.065*length,R*1.007,R*1.007,0x857a6a,32);
  for(const i of [.006,.02,.048,.06])section(length*i,length*i+R*.057,R*1.026,R*1.026,0xbbb2a3,32);
  section(-R*.51,0,R*.86,R*.89,0x977250,32);
  m.scene.add(pencil);
  const shadows=tabletop(m,edge,eraser,pencil,b,a,d,radius,length);
  const paper=new T.IcosahedronGeometry(1,12),pos=paper.attributes.position;
  const value=[];
  for(let i=0;i<pos.count;i++){
    const q=new T.Vector3().fromBufferAttribute(pos,i);
    const seed=Math.sin(Math.round(q.x*300)*4.37+Math.round(q.y*300)*9.1+Math.round(q.z*300)*5.4)*443.17;
    const fold=.04*(seed-Math.floor(seed)-.5)+.087*Math.sin(q.x*11+q.y*9)*Math.cos(q.z*9-q.x*4);
    q.multiplyScalar(1+fold);
    pos.setXYZ(i,q.x,q.y,q.z);
    const occlusion=.82+fold*1.65;
    value.push(occlusion,occlusion,occlusion);
  }
  paper.setAttribute('color',new T.Float32BufferAttribute(value,3));
  paper.computeVertexNormals();
  const crumple=new T.Mesh(paper,new T.MeshStandardMaterial({color:0xccc7c2,vertexColors:true,roughness:.75}));
  crumple.material.onBeforeCompile=s=>{
    s.uniforms.fibres=m.surfaceAtlas;
    s.vertexShader='varying vec3 paperPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n paperPoint=position;');
    s.fragmentShader='varying vec3 paperPoint;uniform sampler2D fibres;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 face=paperPoint.xy*vec2(.085,.126)+vec2(.877,.437);
      vec3 folds=texture2D(fibres,face).rgb;
      diffuseColor.rgb*=.08+folds*.64;
      totalEmissiveRadiance+=folds*(.63+.31*paperPoint.y);
    `);
  };
  const paperSize=p?106:231;
  crumple.position.copy(point(p?657:2341,p?851:860,2.05));
  crumple.scale.setScalar(paperSize*2.05);
  paper.computeBoundingBox();
  crumple.position.y=m.ground-(paper.boundingBox.min.y+.067)*crumple.scale.y;
  m.scene.add(crumple);
  m.scene.traverse(obj=>{
    if(obj.material?.isMeshStandardMaterial)obj.castShadow=obj.receiveShadow=true;
  });
  const cornerPoint=point(x+.55*b,y+a*.5,d);
  const rubberVertices=eraser.geometry.attributes.position;
  const vertex=new T.Vector3(),axis=new T.Vector3(0,0,1);
  const lamp=new T.PointLight(0xffdfb7,0,0,2);
  lamp.position.copy(point(...shade));lamp.position.z+=h*.54;m.scene.add(lamp);
  const crumbs=debris(m,62,0x877563,()=>{
    const u=random(),speed=random(),delay=random()*.22,r=b*(.006+random()**2*.023);
    return (o,t)=>{
      const age=Math.max(0,t-5.93-delay);
      const spread=1-Math.exp(-age*4);
      const lift=Math.abs(Math.sin(age*10))*Math.exp(-age*3.9);
      o.position.copy(cornerPoint);
      o.position.x+=a*d*(-.19+.85*u+.20*spread*speed);
      o.position.y+=d*(b*.36*lift*speed+r*.82);
      o.position.z+=b*d*(.36+.89*speed);
      o.rotation.set(8*speed,6*spread,7*u);
      o.scale.setScalar(age>0?r*d:0);
      o.scale.y*=.68;
    };
  });
  m.animate=t=>{
    const power=ease(t,1.76,2.08);
    lamp.intensity=power*h*h*.64;
    m.material.uniforms.power.value=power;
    const roll=1.72*ease(t,2.24,4.24)-.31*ease(t,4.24,4.98)+.14*ease(t,5.93,6.68);
    const rollAngle=roll*Math.PI/3;
    const yaw=p?-.79:-.40;
    const lift=radius*Math.cos(rollAngle%(Math.PI/3)-Math.PI/6);
    // Preserve the rolling pencil when a wide phone crops the table.
    const py=p?1126:1334-106*ease(m.camera.aspect,1.86,2.42);
    pencil.position.copy(point(p?143:443,py,depth(py)));
    pencil.position.y+=lift;
    pencil.position.z+=radius*rollAngle*Math.cos(yaw);
    pencil.position.x+=radius*rollAngle*Math.sin(yaw);
    pencil.rotation.set(rollAngle,yaw,0,'YXZ');
    const anticipation=.142*Math.sin((t-2.95)*4.17)*ease(t,2.95,3.72)*(1-ease(t,4.23,4.73));
    const elapsed=Math.max(0,t-5.93);
    const fall=Math.min(1,Math.max(0,(t-4.26)/1.67))**2.14;
    const tilt=anticipation-(Math.PI/2-angle)*fall+.18*Math.abs(Math.sin(12*elapsed))*Math.exp(-4.2*elapsed);
    eraser.rotation.set(0,.45,tilt-angle,'ZYX');
    eraser.position.set(-.41*b*d,(a*.5-.21*b)*d,0).applyAxisAngle(axis,tilt).add(cornerPoint);
    let bottom=Infinity;
    for(let i=0;i<rubberVertices.count;i++){
      vertex.fromBufferAttribute(rubberVertices,i).applyQuaternion(eraser.quaternion);
      bottom=Math.min(bottom,vertex.y);
    }
    eraser.position.y=m.ground-bottom;
    shadows();crumbs(t);
  };
  m.animate(0);
}
