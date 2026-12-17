import {registerPortrait} from './portrait-registration.js?v=product-3';
import {finishPortrait} from './portrait-finish.js?v=product-3';
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import {budget} from './quality.js?v=product-4';

export const portraitSlots=['tsoi','aster',null,'socrates','musk','dostoevsky','pasternak','kojima'];
const span=2.2;

// Fixed studio positions for each sculpture. Azimuth and elevation are
// measured from the centre of its viewing interval, never from the live camera.
// The eighth pane uses the sitter's original studio and continuous shadows.
const lighting={
  // Sky intensity, then [azimuth, elevation, intensity] for key, fill and rim.
  aster:      [1.02, [-32, 32,2.45], [ 49, 12,.60], [ 138,33,1.35]],
  tsoi:       [ .77, [ 58, 18,3.10], [-35, 21,.67], [-129,24,2.36]],
  kojima:     [ .92, [ 34, 45,2.95], [-55,  2,.59], [-108,17,1.92]],
  pasternak:  [ .83, [-61, 51,3.21], [ 37, 14,.71], [ 121,12,2.58]],
  dostoevsky: [ .72, [ 64, 23,2.83], [-16, 64,.93], [-116,13,2.26]],
  musk:       [1.03, [-24, 41,2.68], [ 41, -5,.43], [ 140,40,1.91]],
  socrates:   [ .76, [-48, 55,3.36], [ 19,  8,.63], [ 112,28,1.93]],
};

// The first pane is slot 1. The camera travels a full circle while
// the panes rotate by one eighth, hence seven stops before the black pane.
export function portraitAzimuth(slot,offset=0){
  return -2*Math.PI*T.MathUtils.clamp(((9-slot)%8+offset)/7,0,1);
}

export function portraitStudio(name,slot,heading) {
  const [ambient,...spots]=lighting[name];
  const rig=new T.Group();
  const angle=heading+portraitAzimuth(slot);
  rig.add(new T.HemisphereLight(0xf7eeea,0x91878a,ambient));
  spots.forEach(([azimuth,elevation,power],i)=>{
    const lamp=new T.DirectionalLight([0xffeee5,0xf1ecff,0xffffff][i],power);
    lamp.position.setFromSphericalCoords(1,T.MathUtils.degToRad(90-elevation),
      angle+T.MathUtils.degToRad(azimuth));
    rig.add(lamp);
  });
  rig.visible=false;
  return rig;
}

// A pane is a mask. Each sculpture occupies the same world coordinates as the
// sitter and is viewed through the exact projection of the main camera.
export function createGallery(ring,center,resolution,heading) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera();
  const frame=new T.Vector4(), crop=new T.Matrix4(), point=new T.Vector3();
  const loader=new GLTFLoader(new T.LoadingManager());
  const lenses=ring.filter(({slot})=>portraitSlots[slot]);
  const turntable=new T.Group();
  turntable.position.copy(center);scene.add(turntable);
  const modelScale=.48;
  const anchor=new T.Vector3(0,8.245,.55);
  for(const lens of lenses) {
    const {mesh,slot}=lens;
    lens.rig=portraitStudio(portraitSlots[slot],slot,heading);
    scene.add(lens.rig);
    mesh.name=portraitSlots[slot];
    mesh.material.defines.PORTRAIT=1;
    const bearded=mesh.name==='socrates'||mesh.name==='dostoevsky';
    if(bearded)mesh.material.defines.BEARD=1;
    Object.assign(mesh.material.uniforms,{
      portrait:{value:null},portraitFrame:{value:frame},hasPortrait:{value:false},
      beardDirection:{value:new T.Vector2()}
    });
  }

  let pending;
  function preload(onProgress) {
    // Follow the orbit in viewing order. Limit concurrent decoding on integrated GPUs.
    const order=[1,0,7,6,5,4,3].map(slot=>lenses.find(l=>l.slot===slot)).filter(Boolean);
    return pending ??= (async()=>{
      let cursor=0,done=0;
      async function decode(){
        while(cursor<order.length){
          await load(order[cursor++]);
          onProgress?.(++done/order.length);
          await new Promise(resolve=>requestAnimationFrame(resolve));
        }
      }
      await Promise.all(Array.from({length:budget.low?2:3},decode));
    })();
    async function load(lens){
      const url=new URL('../assets/gallery/'+lens.mesh.name+'.glb?v=11',import.meta.url);
      try {
        const [{scene:model},detail]=await Promise.all([
          loader.loadAsync(url.href),registerPortrait(lens.mesh.name)
        ]);
        model.scale.setScalar(modelScale);
        model.rotation.y=heading;
        model.position.copy(anchor).applyQuaternion(model.quaternion).multiplyScalar(-modelScale);
        finishPortrait(model,detail);
        model.visible=false;
        turntable.add(model);
        lens.model=model;
      } catch(error) {
        throw new Error('Portrait unavailable: '+lens.mesh.name,{cause:error});
      }
    }
  }

  function intersects(mesh,sceneCenterZ) {
    // Only glass between the camera and sitter can replace the head.
    point.setFromMatrixPosition(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    if(point.z<sceneCenterZ)return false;
    const pos=mesh.geometry.attributes.position;
    let left=Infinity,right=-Infinity;
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).project(camera);
      left=Math.min(left,point.x);
      right=Math.max(right,point.x);
    }
    return left<.68 && right>-.68;
  }

  // Panes outside the projected head can share their buffers with later
  // portraits. A buffer is owned by exactly one visible pane during a draw.
  const pool=[];
  function draw(renderer,view,origin) {
    let used=0;
    // Crop in clip space, preserving perspective even when the centre is off-axis.
    point.copy(origin).applyMatrix4(view.matrixWorldInverse);
    const sceneCenterZ=point.z;
    const scale=-2*sceneCenterZ/span;
    point.applyMatrix4(view.projectionMatrix);
    const x=scale/view.projectionMatrix.elements[0],y=scale/view.projectionMatrix.elements[5];
    frame.set(.5+.5*point.x,.5+.5*point.y,x,y);
    crop.set(x,0,0,-point.x*x, 0,y,0,-point.y*y, 0,0,1,0, 0,0,0,1);
    camera.copy(view,false);
    camera.projectionMatrix.premultiply(crop);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // Project the sitter's forward axis onto the screen. The beard can
    // overlap the pane rim, but the exposed nape must still join the body.
    const facing=heading+turntable.rotation.y-Math.atan2(view.position.x-origin.x,view.position.z-origin.z);
    const size=T.MathUtils.clamp(Math.ceil(resolution.y/y/64)*64,256,budget.portraitMax);
    const previous=renderer.getRenderTarget();
    for(const lens of lenses) {
      const {mesh,model}=lens;
      const {uniforms}=mesh.material;
      uniforms.hasPortrait.value=false;
      if(!mesh.visible || !model || !intersects(mesh,sceneCenterZ))continue;
      const buffer=pool[used++]??= {
        target:new T.WebGLRenderTarget(size,size,{samples:Math.min(budget.samples,renderer.capabilities.maxSamples)}),
        view:new T.Matrix4(),projection:new T.Matrix4()
      };
      uniforms.portrait.value=buffer.target.texture;
      uniforms.hasPortrait.value=true;
      if(mesh.material.defines.BEARD)uniforms.beardDirection.value.set(Math.sin(facing),Math.cos(facing));
      if(buffer.owner===lens && buffer.angle===turntable.rotation.y && buffer.view.equals(camera.matrixWorldInverse) && buffer.projection.equals(camera.projectionMatrix)
        && size===buffer.target.width)continue;
      buffer.owner=lens;buffer.angle=turntable.rotation.y;
      buffer.view.copy(camera.matrixWorldInverse);
      buffer.projection.copy(camera.projectionMatrix);
      buffer.target.setSize(size,size);
      renderer.setRenderTarget(buffer.target);
      lens.rig.visible=model.visible=true;
      renderer.render(scene,camera);
      lens.rig.visible=model.visible=false;
    }
    renderer.setRenderTarget(previous);
  }
  return {draw,preload,pose(angle){turntable.rotation.y=angle;}};
}
