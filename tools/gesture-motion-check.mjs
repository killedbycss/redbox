import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {Vector3} from '../vendor/three.module.js';
import {createGestures} from '../src/gestures.js';
const bytes=await readFile(new URL('../assets/bust.glb',import.meta.url));
const {scene:figure}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
// Measure the fingertips on the skin, not the last phalanx pivots.
figure.updateMatrixWorld(true);
function tip(digit){
  const joint=figure.getObjectByName('finger'+digit+'-3L');
  const start=joint.getWorldPosition(new Vector3());
  const axis=start.clone().sub(joint.parent.getWorldPosition(new Vector3())).normalize();
  let far=-Infinity,end;
  figure.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      if(skinWeight.getX(i)<.6||mesh.skeleton.bones[skinIndex.getX(i)]!==joint)continue;
      const point=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      const d=point.clone().sub(start).dot(axis);
      if(d>far){far=d;end=joint.worldToLocal(point);}
    }
  });
  return ()=>joint.localToWorld(end.clone());
}
const thumb=tip(1),middle=tip(3);
const gestures=createGestures(figure);
const pos=name=>figure.getObjectByName(name).getWorldPosition(new Vector3());
const points=()=>['L','R'].map(side=>pos('wrist'+side));

const rest=points();
let previous,previousSpan=0;
for(let i=0;i<=100;i++){
  gestures.opening(i/100);
  const frame=points();
  const span=frame[0].x-frame[1].x;
  assert.ok(span>=previousSpan-.003,'Wrists cross or turn back during the opening');
  previousSpan=span;
  if(previous)for(let j=0;j<2;j++)assert.ok(previous[j].distanceTo(frame[j])<.17,'Unstable wrist');
  previous=frame;
}
gestures.update({unfolding:0,finale:0});
for(const [i,side] of ['L','R'].entries()){
  const wrist=pos('wrist'+side);
  assert.ok(previous[i].distanceTo(wrist)<1e-4,'Pose jumps after flight');
  assert.ok(wrist.distanceTo(rest[i])<1e-4,'Opening arms must match the original pose');
}
gestures.update({unfolding:1,finale:.36});
const pinch=middle().distanceTo(thumb());
gestures.update({unfolding:1,finale:.42});
assert.ok(middle().distanceTo(thumb())>pinch);
gestures.update({unfolding:1,finale:.36});
assert.ok(Math.abs(middle().distanceTo(thumb())-pinch)<1e-6);
console.log('Opening joint continuity and reversible snap OK');
