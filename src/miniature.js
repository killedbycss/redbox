import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

// Build repeated structural parts into instance buffers once, in parent space.
export function miniature(fov,near=.05){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(fov,1,near,240);
  const batches=new Map(),shapes=new Map(),dummy=new T.Object3D();
  let seed=72471;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const paint=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const place=(object,x,y,z,parent=scene)=>{
    object.position.set(x,y,z);parent.add(object);return object;
  };
  const group=(x,y,z,parent)=>place(new T.Group(),x,y,z,parent);
  const mesh=(geometry,material,x,y,z,parent)=>place(new T.Mesh(geometry,material),x,y,z,parent);
  const rounded=(m,x,y,z,w,h,d,r,parent)=>mesh(new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z,parent);
  function part(type,m,x,y,z,w,h,d,parent=scene,rx=0,ry=0,rz=0){
    const key=type+'-'+m.id+'-'+parent.id;
    if(!batches.has(key))batches.set(key,{type,m,parent,matrices:[]});
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();batches.get(key).matrices.push(dummy.matrix.clone());
  }
  const box=(...args)=>part('box',...args);
  const rod=(m,a,b,r,parent)=>{
    const A=new T.Vector3(...a),B=new T.Vector3(...b),C=A.clone().lerp(B,.5);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());
    const e=new T.Euler().setFromQuaternion(q);
    part('rod',m,C.x,C.y,C.z,r,A.distanceTo(B),r,parent,e.x,e.y,e.z);
  };
  function prepare(){
    for(const {type,m,parent,matrices} of batches.values()){
      if(!shapes.has(type))shapes.set(type,type==='box'?new T.BoxGeometry():new T.CylinderGeometry(1,1,1,10));
      const instances=new T.InstancedMesh(shapes.get(type),m,matrices.length);
      matrices.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));
      parent.add(instances);
    }
    batches.clear();
  }
  const textures=new Set();
  function canvasTexture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;textures.add(tex);return tex;
  }
  let halo;
  function glow(x,y,z,r,color,opacity=.6,parent){
    halo??=canvasTexture(128,128,ctx=>{
      const g=ctx.createRadialGradient(64,64,0,64,64,64);
      for(const [u,a] of [[0,1],[.09,.7],[.3,.23],[.65,.05],[1,0]])g.addColorStop(u,'rgba(255,255,255,'+a+')');
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    });
    const material=new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const sprite=place(new T.Sprite(material),x,y,z,parent);sprite.scale.setScalar(r);return sprite;
  }
  function motes(count,size,color,spread){
    const geo=new T.BufferGeometry(),positions=new Float32Array(count*3);
    for(let i=0;i<count;i++)positions.set(spread(rand,i),3*i);
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    const clock={value:0};
    const mat=new T.ShaderMaterial({uniforms:{clock,tint:{value:new T.Color(color)},size:{value:size}},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`uniform float clock,size; varying float intensity;
      void main(){
        vec3 p=position;
        float key=fract(7.86*p.x+4.51*p.z);
        p.y-=clock*(.42+.45*key);
        p.x+=.22*sin(key*72.+clock*1.3);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*(.32+key)/max(.1,-eye.z),1.,14.);
        intensity=.24+.61*key;
      }`,
      fragmentShader:`uniform vec3 tint;varying float intensity;void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,intensity*(1.-smoothstep(.04,.5,r)));
        #include <colorspace_fragment>
      }`});
    scene.add(new T.Points(geo,mat));
    return clock;
  }
  function dispose(){
    const assets=new Set(textures);
    scene.traverse(n=>{if(n.isInstancedMesh)n.dispose();assets.add(n.shadow);assets.add(n.geometry);assets.add(n.material);});
    for(const asset of assets)asset?.dispose();
  }
  function fit(aspect){
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(fov*.5))*Math.max(1,Math.min(1.5,1.07/aspect))));
    camera.updateProjectionMatrix();
  }
  return {scene,camera,fit,prepare,dispose,rand,paint,lit,place,mesh,group,part,box,rod,rounded,glow,motes,canvasTexture};
}
