import * as T from '../vendor/three.module.js';

export const ease=(t,a,b)=>T.MathUtils.smootherstep(t,a,b);
export function hinge(object,pivot,axis,angle){
  object.quaternion.setFromAxisAngle(axis,angle);
  object.position.copy(pivot).applyQuaternion(object.quaternion).negate().add(pivot);
}
export function lighting(m){
  const sun=new T.DirectionalLight(0xfffaf1,2.1);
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
