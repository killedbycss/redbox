import * as T from '../vendor/three.module.js';

export const ease=(t,a,b)=>T.MathUtils.smootherstep(t,a,b);
export function hinge(object,pivot,axis,angle){
  object.quaternion.setFromAxisAngle(axis,angle);
  object.position.copy(pivot).applyQuaternion(object.quaternion).negate().add(pivot);
}
export function lighting(m,index){
  const sun=new T.DirectionalLight(0xfffaf1,2.1);
  if(index===0){
    sun.position.set(-7,4,-2);sun.intensity=3.9;sun.color.setHex(0xe1ebff);
    m.scene.add(sun,new T.HemisphereLight(0xb0bfd3,0x646675,.19));
    return;
  }
  if(index===1){
    const width=m.portrait?2050:3060;
    sun.target.position.set(0,m.ground*.35,-m.f*1.92);
    sun.position.copy(sun.target.position).add(new T.Vector3(7200,5300,-1950));
    sun.intensity=3.68;sun.color.setHex(0xfffcf7);
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-width,right:width,top:width,bottom:-width,near:100,far:16500});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(1536,1536);
    sun.shadow.bias=-.00018;sun.shadow.normalBias=3.2;
    sun.shadow.intensity=.73;
    m.scene.add(sun,sun.target,new T.HemisphereLight(0xfaf7f0,0xb49a85,.97));
    return;
  }
  sun.position.set(4,7,3);
  m.scene.add(sun,new T.HemisphereLight(0xffffff,0x928e89,1.56));
}
export function debris(m,count,color,spawn){
  const particles=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color}),count);
  particles.frustumCulled=false;
  m.scene.add(particles);
  const dummy=new T.Object3D();
  const seeds=Array.from({length:count},(_,i)=>spawn(i));
  return time=>{
    seeds.forEach((update,i)=>{
      update(dummy,time);
      dummy.updateMatrix();
      particles.setMatrixAt(i,dummy.matrix);
    });
    particles.instanceMatrix.needsUpdate=true;
  };
}
