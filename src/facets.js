import * as THREE from '../vendor/three.module.js';
import { createAcrylic } from './materials.js';
import { smooth } from './story.js';

export function createFacets(center,width,height,acrylic,figureTexture) {
  const group = new THREE.Group();
  group.position.copy(center);
  group.visible = false;
  const geometry = new THREE.PlaneGeometry(width,height);
  const palette = [0xc3a15e,0x679e8d,0x030605,0x9786ab,0xb5757d,0x5b8d9f,0xb0a274,0x887b9e];
  const stacks = [];
  const ring = [];
  const radial = new THREE.Vector3();
  const destination = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const cameraPoint = new THREE.Vector3();

  function pane(color) {
    const material = createAcrylic(acrylic.uniforms.backdrop.value,{
      figureImage:{value:figureTexture},figureTint:{value:new THREE.Color(color)},
      reveal:{value:0},paneColor:{value:new THREE.Color(color)},
    });
    material.side = THREE.DoubleSide;
    material.uniforms.resolution = acrylic.uniforms.resolution;
    material.uniforms.glass.value = 1;
    const mesh = new THREE.Mesh(geometry,material);
    group.add(mesh);
    return mesh;
  }
  for(let i=0;i<4;i++) {
    const sheets = [];
    for(let j=0;j<8;j++) {
      const color=j===0 ? 0xb51b23 : palette[j===7 ? 2*i : j===6 ? 2*i+1 : (i+j)%8];
      const sheet=pane(color);
      sheet.material.uniforms.reveal.value=j===0 ? 0 : 1;
      if(j===7 && i===1) {
        sheet.material.uniforms.paneColor.value.setHex(0x030605);
        sheet.material.uniforms.figureTint.value.setHex(0xb8c1bf);
      }
      sheet.renderOrder=j===7 ? 2 : 0;
      sheets.push(sheet);
    }
    stacks.push(sheets);
    // Each stack contributes its collapsed leading sheet and one extracted sheet.
    ring.push({mesh:sheets[7],slot:2*i});
    ring.push({mesh:sheets[6],slot:2*i+1});
  }
  const lid = pane(0xb51b23);
  lid.geometry = new THREE.PlaneGeometry(width,width);
  lid.rotation.x = -Math.PI/2;
  const cover = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{figureImage:{value:figureTexture},resolution:acrylic.uniforms.resolution,opacity:{value:0}},
    side:THREE.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`
      uniform sampler2D figureImage;
      uniform vec2 resolution;
      uniform float opacity;
      void main(){
        gl_FragColor=vec4(texture2D(figureImage,gl_FragCoord.xy/resolution).rgb,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  cover.renderOrder = 20;
  group.add(cover);

  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  const planningFootprints=ring.map(entry=>({...entry,polygon:Array.from({length:4},()=>new THREE.Vector2()),depth:0}));
  function footprint(mesh,camera,output) {
    mesh.updateWorldMatrix(true,false);
    for(let i=0;i<4;i++) {
      const [x,y]=corners[i];
      corner.set(x*width/2,y*height/2,0).applyMatrix4(mesh.matrixWorld);
      projected.copy(corner).project(camera);
      output.polygon[i].set(projected.x,projected.y);
    }
    mesh.getWorldPosition(cameraPoint).applyMatrix4(camera.matrixWorldInverse);
    output.depth=-cameraPoint.z;
    return output;
  }
  function contains(outer,point) {
    let sign = 0;
    for(let i=0;i<4;i++) {
      const a=outer[i],b=outer[(i+1)%4];
      const cross=(b.x-a.x)*(point.y-a.y)-(b.y-a.y)*(point.x-a.x);
      if(Math.abs(cross)<1e-7) continue;
      const next=Math.sign(cross);
      if(sign && next!==sign) return false;
      sign=next;
    }
    return sign!==0;
  }
  const ringRadius=2.34;
  const planningCamera=new THREE.PerspectiveCamera();
  const planningCenter=new THREE.Vector3();
  const planningRotation=new THREE.Quaternion();
  const vertical=new THREE.Vector3(0,1,0);
  let planKey='';
  let events=[];
  let knots=[{progress:0,angle:0},{progress:1,angle:1}];
  let slopes=[1,1];

  function poseRing(angle,faceAngle) {
    for(const entry of ring) {
      const azimuth=entry.slot*Math.PI/4+(faceAngle-Math.PI/2)*angle;
      entry.mesh.position.set(ringRadius*Math.sin(azimuth),0,ringRadius*Math.cos(azimuth));
      entry.mesh.rotation.set(0,azimuth,0);
    }
  }

  function orbitPosition(progress) {
    const value=THREE.MathUtils.clamp(progress,0,1);
    let segment=0;
    while(segment<knots.length-2 && value>knots[segment+1].progress) segment++;
    const a=knots[segment],b=knots[segment+1];
    const span=b.progress-a.progress;
    const t=(value-a.progress)/span;
    return (2*t*t*t-3*t*t+1)*a.angle+(t*t*t-2*t*t+t)*span*slopes[segment]
      +(-2*t*t*t+3*t*t)*b.angle+(t*t*t-t*t)*span*slopes[segment+1];
  }

  function prepareOrbit(camera,faceAngle,progress) {
    group.getWorldPosition(planningCenter);
    const horizontal=Number(Math.hypot(camera.position.x-planningCenter.x,camera.position.z-planningCenter.z).toFixed(5));
    const key=[horizontal,camera.position.y-planningCenter.y,faceAngle]
      .map(value=>value.toFixed(5)).join('/');
    if(key===planKey) return false;
    const startCamera=camera.clone();
    startCamera.position.set(planningCenter.x+horizontal*Math.sin(faceAngle),camera.position.y,
      planningCenter.z+horizontal*Math.cos(faceAngle));
    startCamera.lookAt(planningCenter.x,camera.position.y,planningCenter.z);
    startCamera.updateMatrixWorld(true);

    function findEvents(samples) {
      const removed=new Set();
      const found=[];
      for(let sample=1;sample<=samples && found.length<7;sample++) {
        const angle=sample/samples;
        poseRing(angle,faceAngle);
        planningCamera.copy(startCamera);
        planningRotation.setFromAxisAngle(vertical,-angle*2*Math.PI);
        planningCamera.position.sub(planningCenter).applyQuaternion(planningRotation).add(planningCenter);
        planningCamera.quaternion.premultiply(planningRotation);
        planningCamera.updateMatrixWorld(true);
        const active=planningFootprints.filter(entry=>!removed.has(entry.slot));
        for(const entry of active) footprint(entry.mesh,planningCamera,entry);
        const target=active.find(far=>far.slot!==2 && active.some(near=>
          near.slot!==far.slot && near.depth<far.depth-.002 &&
          far.polygon.every(point=>contains(near.polygon,point))));
        if(target) {
          removed.add(target.slot);
          found.push({slot:target.slot,angle});
        }
      }
      return found;
    }
    let found=findEvents(4096);
    if(found.length!==7) found=findEvents(16384);
    if(found.length!==7) throw new Error('Unable to stage all seven facet occlusions');
    events=found.map((event,index)=>({...event,progress:(12+index*14)/100}));
    knots=[{progress:0,angle:0},...events,{progress:1,angle:1}];
    const secants=knots.slice(1).map((point,index)=>
      (point.angle-knots[index].angle)/(point.progress-knots[index].progress));
    slopes=knots.map((point,index)=>{
      if(index===0) return secants[0];
      if(index===knots.length-1) return secants.at(-1);
      const left=point.progress-knots[index-1].progress;
      const right=knots[index+1].progress-point.progress;
      const a=2*right+left,b=right+2*left;
      return (a+b)/(a/secants[index-1]+b/secants[index]);
    });
    planKey=key;
    poseRing(orbitPosition(progress),faceAngle);
    return true;
  }

  function draw(state,faceAngle,coverScale,camera) {
    const {unfolding:u,orbit,finale}=state;
    group.visible=u>0 && state.phase!=='complete';
    if(!group.visible) return;
    lid.position.y=height/2+smooth(u/.24)*8;
    lid.visible=u<.3;
    const launch=smooth(u/.22);
    const expansion=smooth((u-.20)/.25);
    const collapse=smooth((u-.58)/.24);
    const extracted=smooth((u-.44)/.29);
    const rotation=(faceAngle-Math.PI/2)*orbitPosition(orbit);
    stacks.forEach((sheets,i)=>{
      const axisAngle=i*Math.PI/2;
      radial.set(Math.sin(axisAngle),0,Math.cos(axisAngle));
      const origin=width/2+.36*launch;
      sheets.forEach((mesh,j)=>{
        const selected=j===6;
        const terminal=j===7;
        const appear=j===0 ? 1 : smooth((u-.20-j*.012)/.10);
        mesh.visible=appear>0;
        if(!mesh.visible)return;
        const streamRadius=origin+(ringRadius-origin)*expansion*j/7;
        const collapsedRadius=THREE.MathUtils.lerp(streamRadius,ringRadius,collapse);
        mesh.position.copy(radial).multiplyScalar(collapsedRadius);
        mesh.rotation.set(0,axisAngle,0);
        mesh.scale.setScalar(appear);
        if(selected || terminal) {
          const slot=2*i+(selected ? 1 : 0);
          const angle=slot*Math.PI/4+rotation;
          destination.set(ringRadius*Math.sin(angle),0,ringRadius*Math.cos(angle));
          if(selected) {
            mesh.position.lerp(destination,extracted);
            mesh.rotation.y=THREE.MathUtils.lerp(axisAngle,angle,extracted);
          } else if(u===1) {
            mesh.position.copy(destination);
            mesh.rotation.y=angle;
          }
          // Terminal sheets stay on their original radial trajectories through collapse.
          const entry=ring[slot];
          const event=events.find(event=>event.slot===entry.slot);
          mesh.visible=appear>0 && (u<1 || !event || orbit<event.progress);
        } else mesh.visible=collapse<1;
      });
    });
    cover.visible=orbit===1;
    cover.position.set((ringRadius+.006)*Math.sin(faceAngle),0,(ringRadius+.006)*Math.cos(faceAngle));
    cover.rotation.y=faceAngle;
    cover.material.uniforms.opacity.value=smooth((finale-.35)/.09);
    cover.scale.setScalar(THREE.MathUtils.lerp(1,coverScale,smooth((finale-.43)/.48)));
  }
  return {group,draw,prepareOrbit,orbitPosition};
}
