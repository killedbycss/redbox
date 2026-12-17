import { createGallery } from './portrait-gallery.js?v=product-5';
import * as THREE from '../vendor/three.module.js';
import { createAcrylic } from './materials.js?v=product-6';
import { smooth } from './story.js?v=product-3';

export function createFacets(center,width,height,acrylic,figureTexture,faceAngle,figureFrame=new THREE.Vector4(.5,.5,1,1)) {
  const group = new THREE.Group();
  group.position.copy(center);
  group.visible = false;
  const geometry = new THREE.PlaneGeometry(width,height);
  const palette = [0xb76a16,0x007664,0x000000,0x642a85,0x981636,0x144f90,0x19616d,0x413593];
  const stacks = [];
  const ring = [];
  const radial = new THREE.Vector3();
  const destination = new THREE.Vector3();
  const unfoldingFrost={value:0};
  function pane(color) {
    const material = createAcrylic(acrylic.uniforms.backdrop.value,{
      figureImage:{value:figureTexture},
      figureFrame:{value:figureFrame},unfoldingFrost,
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
      sheet.renderOrder=j===7 ? 2 : 0;
      sheets.push(sheet);
    }
    stacks.push(sheets);
    // Each stack contributes its collapsed leading sheet and one extracted sheet.
    ring.push({mesh:sheets[7],slot:2*i});
    ring.push({mesh:sheets[6],slot:2*i+1});
  }
  const gallery=createGallery(ring,center,acrylic.uniforms.resolution.value,faceAngle);
  const lid = pane(0xb51b23);
  lid.geometry = new THREE.PlaneGeometry(width,width);
  lid.rotation.x = -Math.PI/2;
  const ringRadius=2.34;
  const orbitPosition=progress=>THREE.MathUtils.clamp(progress,0,1);
  function draw(state,camera,renderer) {
    const {unfolding:u,orbit,finale}=state;
    group.visible=u>0 && state.phase!=='complete';
    if(!group.visible)return;
    unfoldingFrost.value=1-smooth((u-.72)/.28);
    lid.position.y=height/2+smooth(u/.24)*8;
    lid.visible=u<.3;
    const launch=smooth(u/.22);
    const expansion=smooth((u-.20)/.25);
    const collapse=smooth((u-.58)/.24);
    const extracted=smooth((u-.44)/.29);
    // Start centred on slot one and traverse seven intervals to the black lens.
    const rotation=(faceAngle-Math.PI/4)*smooth((u-.76)/.24)-Math.PI/4*orbitPosition(orbit);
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
          } else if(u>.76) {
            mesh.position.copy(destination);
            mesh.rotation.y=angle;
          }
          mesh.visible=appear>0;
        } else mesh.visible=collapse<1;
      });
    });
    // Expand the black pane after the finger releases.
    // The figure texture uses the same warm studio throughout this expansion.
    const black=ring.find(lens=>lens.slot===2).mesh;
    const expansionToRoom=smooth((finale-.43)/.17);
    if(expansionToRoom>0){
      black.scale.setScalar(1+95*expansionToRoom);
      black.renderOrder=8;
    }else black.renderOrder=2;
    if(u>.30 && finale<.60) {
      group.updateMatrixWorld(true);
      gallery.draw(renderer,camera,group.position);
    }
  }
  return {group,draw,preload:gallery.preload,pose:gallery.pose,orbitPosition};
}
