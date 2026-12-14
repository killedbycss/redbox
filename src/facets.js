import * as THREE from '../vendor/three.module.js';
import { createAcrylic } from './materials.js?v=18';
import { smooth } from './story.js';

export function createFacets(center,width,height,acrylic,figureTexture) {
  const group = new THREE.Group();
  group.position.copy(center);
  group.visible = false;
  const geometry = new THREE.PlaneGeometry(width,height);
  const palette = [0xc3a15e,0x679e8d,0x030605,0x9786ab,0xb5757d,0x5b8d9f,0xb0a274,0x887b9e];
  const blackPane = palette[2];
  const stacks = [];
  const ring = [];
  const radial = new THREE.Vector3();
  const destination = new THREE.Vector3();
  const projected = new THREE.Vector3();
  // One screen-space registration for the whole ring. The pane only clips the view.
  const portraitFrame=new THREE.Vector4();

  function pane(color) {
    const material = createAcrylic(acrylic.uniforms.backdrop.value,{
      figureImage:{value:figureTexture},figureTint:{value:new THREE.Color(color)},
      reveal:{value:0},paneColor:{value:new THREE.Color(color)},
      naturalColor:{value:color===blackPane ? 1 : 0},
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
  const portraits=['tsoi','aster',null,'socrates','musk','dostoevsky','pasternak','kojima'];
  const loader=new THREE.TextureLoader();
  for(const {mesh,slot} of ring){
    const name=portraits[slot];
    if(!name)continue;
    const material=mesh.material;
    material.defines.PORTRAIT=1;
    const texture=loader.load(new URL('../assets/gallery/'+name+'.webp?v=3',import.meta.url).href);
    texture.colorSpace=THREE.SRGBColorSpace;
    material.uniforms.portrait={value:texture};
    material.uniforms.portraitFrame={value:portraitFrame};
    mesh.name=name;
  }
  const lid = pane(0xb51b23);
  lid.geometry = new THREE.PlaneGeometry(width,width);
  lid.rotation.x = -Math.PI/2;
  const cover = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms:{figureImage:{value:figureTexture},resolution:acrylic.uniforms.resolution,opacity:{value:0}},
    side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false,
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

  const ringRadius=2.34;
  const orbitPosition=progress=>THREE.MathUtils.clamp(progress,0,1);
  const prepareOrbit=()=>false;

  function draw(state,faceAngle,coverScale,camera) {
    const {unfolding:u,orbit,finale}=state;
    group.visible=u>0 && state.phase!=='complete';
    if(!group.visible) return;
    projected.copy(group.position).applyMatrix4(camera.matrixWorldInverse);
    const halfScale=.5/Math.max(.01,-projected.z);
    const sx=camera.projectionMatrix.elements[0]*halfScale;
    const sy=camera.projectionMatrix.elements[5]*halfScale;
    projected.applyMatrix4(camera.projectionMatrix);
    portraitFrame.set(.5+.5*projected.x,.5+.5*projected.y,1/(1.83*sx),1/(1.952*sy));
    lid.position.y=height/2+smooth(u/.24)*8;
    lid.visible=u<.3;
    const launch=smooth(u/.22);
    const expansion=smooth((u-.20)/.25);
    const collapse=smooth((u-.58)/.24);
    const extracted=smooth((u-.44)/.29);
    // Start centred on slot one and traverse seven intervals to the black lens.
    const rotation=(faceAngle-Math.PI/4)*smooth((u-.76)/.24)+7*Math.PI/4*orbitPosition(orbit);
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
          // Preserve every pane in place; the expanding final cover occludes the ring.
          mesh.visible=appear>0;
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
