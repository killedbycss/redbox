import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

// Model coordinates are expressed in the 1600 × 900 plate's camera space.
// The projector stays put while the viewing camera travels a few pixels.
const urls=['ouroboros','eraser','past'].map(name=>new URL('../assets/'+name+'.png',import.meta.url));
const V=(x,y,z)=>new T.Vector3(x-800,450-y,z);
export function createSet(index,texture){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-800,800,450,-450,1,3000);
  camera.position.z=1200;
  const surface=new T.ShaderMaterial({
    uniforms:{plate:{value:texture}},
    vertexShader:`varying vec2 uvPlate;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        uvPlate=world.xy/vec2(1600.,900.)+.5;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`uniform sampler2D plate; varying vec2 uvPlate;
      void main(){
        vec2 uv=clamp(uvPlate,0.,1.);
        vec3 color=texture2D(plate,uv).rgb;
        float outside=length(uvPlate-uv);
        float fade=smoothstep(0.,.36,outside);
        gl_FragColor=vec4(mix(color,vec3(.012),fade),1.);
        #include <colorspace_fragment>
      }`,side:T.DoubleSide,toneMapped:false
  });
  function add(geometry,x,y,z){
    const object=new T.Mesh(geometry,surface);
    object.position.copy(V(x,y,z));scene.add(object);return object;
  }
  function block(x,y,z,w,h,d,r=0){
    return add(r?new RoundedBoxGeometry(w,h,d,5,r):new T.BoxGeometry(w,h,d),x,y,z);
  }
  function curve(points,r){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    scene.add(new T.Mesh(new T.TubeGeometry(path,140,r,24),surface));
  }
  function sphere(x,y,z,r){return add(new T.SphereGeometry(r,64,40),x,y,z);}
  add(new T.PlaneGeometry(9000,9000),800,450,-320);
  if(index===0){
    // Separate the front crossing from the far loop and taper the tail.
    const spine=new T.CatmullRomCurve3([
      [750,375,5],[529,366,-28],[394,418,-16],[510,517,73],[775,576,132],
      [1032,535,108],[1185,359,48],[1139,224,5],[959,152,-40],
      [749,203,-74],[621,361,-97],[641,520,-105],[749,654,-56],
      [942,704,-13],[1074,656,0],[1091,548,0],[984,448,0]
    ].map(p=>V(...p)));
    const body=new T.TubeGeometry(spine,440,1,56),pos=body.attributes.position;
    for(let i=0;i<=440;i++){
      const center=spine.getPointAt(i/440),t=i/440;
      const radius=(42+17*Math.sin(Math.min(1,t*1.8)*Math.PI))*(1-T.MathUtils.smoothstep(t,.66,1));
      for(let j=0;j<=56;j++){
        const k=i*57+j,scale=radius*(1+.035*Math.sin(i*.65+j*Math.PI/4)+.022*Math.cos(i*1.8));
        const p=new T.Vector3().fromBufferAttribute(pos,k).sub(center).multiplyScalar(scale).add(center);
        pos.setXYZ(k,p.x,p.y,p.z);
      }
    }
    body.computeVertexNormals();scene.add(new T.Mesh(body,surface));
    sphere(763,354,37,56).scale.set(1.7,.49,.85);
    sphere(794,419,36,37).scale.set(1.45,.4,.7);
    sphere(898,395,80,42);
    add(new T.TorusGeometry(95,4,14,128),898,395,80).rotation.set(1.35,0,-.3,'ZXY');
    const terrain=new T.PlaneGeometry(2400,500,240,64),a=terrain.attributes.position;
    for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i);a.setZ(i,100-y*.8+Math.sin(x*.027)*14+Math.cos(y*.11+x*.033)*5);}
    add(terrain,800,990,0);
    sphere(271,785,221,69).scale.set(1.3,.7,1);
    sphere(1360,806,251,65).scale.set(1.38,.69,1);
  }else if(index===1){
    block(600,442,22,214,476,124,57).rotation.z=.15;
    for(let j=0;j<4;j++)block(538,139+j*125,-156,549,110,110,12).rotation.z=-.13;
    for(const y of [216,535]){
      const stack=block(120,y,42,780,180,185,10);stack.rotation.z=y===216?-.62:-.08;
      for(let i=0;i<13;i++){
        const x=30+i*35;
        const ring=add(new T.TorusGeometry(98-i*4,5,12,64),x,y+(i-5)*(y===216?25:5),106);
        ring.rotation.y=1.08;ring.rotation.z=.35;
      }
    }
    block(1190,632,163,490,102,100,24).rotation.z=-.15;
    sphere(1398,516,28,122);
    curve([[1140,542,-85],[1160,373,-65],[1204,238,-61]],11);
    curve([[1204,238,-61],[1113,149,-57],[1022,59,-42]],10);
    sphere(949,124,0,108).scale.y=.86;
    block(800,830,75,2400,320,40);
  }else{
    block(236,389,-168,588,396,136);
    block(763,281,-193,420,452,140);
    block(560,316,-39,188,517,114);
    block(997,349,-68,142,448,102);
    for(let i=0;i<6;i++)curve([[640,215+i*11,36],[1090,118+i*22,90],[1610,-65+i*63,133]],5);
    curve([[1040,372,-69],[1478,316,-42],[1572,275,-30],[1440,244,-20],[800,250,-2]],4);
    for(const [x,y,w,h,z] of [[255,679,347,145,145],[525,623,232,95,84],[828,750,299,182,242],[1430,660,390,166,130],[1090,615,154,75,56]]){
      block(x,y,z,w,h,100,19);
      for(const sign of [-1,1])sphere(x+sign*w*.34,y+h*.45,z+30,h*.23);
    }
    block(800,873,14,2200,270,64);
  }
  return {scene,camera,fit(aspect,drift=0){
    const height=Math.max(900,1600/aspect);
    camera.top=height/2;camera.bottom=-height/2;
    camera.left=-height*aspect/2;camera.right=-camera.left;
    camera.position.set(drift,Math.max(0,height-900)*-.14,1200);
    camera.lookAt(0,camera.position.y,0);
    camera.updateProjectionMatrix();
  }};
}

export function loadSets(){
  const loader=new T.TextureLoader();
  return urls.map((url,i)=>{
    const texture=loader.load(url.href);
    texture.colorSpace=T.SRGBColorSpace;
    return createSet(i,texture);
  });
}
