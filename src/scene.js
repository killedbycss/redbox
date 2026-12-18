import {handCamera} from './hand-camera.js?v=product-33';
import {createRoomIntro} from './room-intro.js?v=product-35';
import { smooth } from './story.js?v=product-3';
import {createLandingTimeline} from './landing-timeline.js?v=product-6';
import { createGestures } from './gestures.js?v=product-21';
import { createHeadMotion } from './head-motion.js?v=product-20';
import { createFacets } from './facets.js?v=product-6';
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import {headCenter,boxGeometry,boxWidth,boxHeight} from './head-box.js?v=product-3';
import { createAcrylic, textureClay } from './materials.js?v=product-6';
import { createMotion } from './motion.js?v=product-20';
import {ui} from './interface.js?v=product-33';
import {budget,frameBudget} from './quality.js?v=product-23';
import {createWhiteSands} from './white-sands.js?v=product-5';


const root = document.querySelector('#experience');
const reviewMetrics=new URLSearchParams(location.search).has('review')?{frames:[],cpu:[]}:null;
const canvas = document.querySelector('#scene');
let opening = 0;

let storyState={phase:'waiting',unfolding:0,orbit:0,finale:0};
let gestures;
const faceAngle = -.227;
const transmittedShadow = {value: 0};
const replay = document.querySelector('#replay');
const motionMedia=matchMedia('(prefers-reduced-motion: reduce)');
const reduced={get matches(){return ui.reduced;},addEventListener:(...args)=>motionMedia.addEventListener(...args)};
let renderer;
try{renderer=new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });}
catch(error){ui.fail(error);throw error;}

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
if(new URLSearchParams(location.search).get('perf')==='1'){
  (await import('./performance.js?v=scroll-story-2')).monitor(renderer);
}

// Section 3 remains archived and can be restored without deleting its scene.
const ROOM_INTRO_ENABLED=false;
const timeline=createLandingTimeline(ROOM_INTRO_ENABLED);
let selectedSection=1;
let pendingSection;
// Keep iOS browser chrome out of the story's scroll range.
const touchScroll=matchMedia('(pointer:coarse)').matches;
const scroller=touchScroll?document.createElement('div'):window;
if(touchScroll){
  scroller.id='story-scroll';
  root.before(scroller);
  scroller.append(root);
}
const scrollPosition=()=>touchScroll?scroller.scrollTop:window.scrollY;
let displayedPosition=scrollPosition();
let activeMode;
const scrollTrack=document.createElement('div');
scrollTrack.id='scroll-track';scrollTrack.setAttribute('aria-hidden','true');
scrollTrack.style.height=`${(touchScroll?0:window.innerHeight)+timeline.length}px`;
(touchScroll?scroller:document.body).append(scrollTrack);
history.scrollRestoration='manual';
let loading=true,loadTime=0,auto,arriving=false,touchStart=-Infinity;
const orbitPart=timeline.parts.find(p=>p.name==='orbit');
const finalPart=timeline.parts.find(p=>p.name==='finale');
const seatedAt=seconds=>timeline.anchors[4]+seconds*100;
const atMemory=i=>seatedAt(29+i*8);
const deliveryPart=timeline.parts.find(p=>p.name==='delivery');
const seatedOptions={scrub:true,shortWalk:true,shadowBox(amount,position){transmittedShadow.value=amount;if(position)cube.position.copy(position);}};

const wave=document.querySelector('#pixel-wave');
const scene = new THREE.Scene();
const openingSands=createWhiteSands();scene.add(openingSands.root);
const camera = new THREE.PerspectiveCamera(20.3, 1, .1, 100);
scene.add(new THREE.HemisphereLight(0xf7eeea, 0x91878a, .98));

function light(color, power, position) {
  const source = new THREE.DirectionalLight(color, power);
  source.position.set(...position);
  scene.add(source);
  return source;
}
const keyLight = light(0xffeee5, 2.48, [-3.5, 5.3, 4.5]);
keyLight.target.position.set(-.1, 1.6, 0);
scene.add(keyLight.target);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
Object.assign(keyLight.shadow.camera, { left: -2.2, right: 2.2, top: 2.3, bottom: -2.4, far: 13 });
keyLight.shadow.camera.updateProjectionMatrix();
keyLight.shadow.intensity = .12;
keyLight.shadow.bias = -.00025;
keyLight.shadow.normalBias = .014;
light(0xf1ecff, .41, [4, 2, 4]);
light(0xffffff, 1.4, [2, 4, -4]);
const portraitSources=scene.children.filter(n=>n.isLight).map(n=>({light:n,color:n.color.clone(),power:n.intensity}));
function warmPortrait(amount){
  for(const [i,{light,color,power}] of portraitSources.entries()){
    light.color.copy(color).lerp(new THREE.Color(i===1?0xffd39b:0xffe6c6),amount);
    light.intensity=lerp(power,i===0?.34:i===1?5.8:i===2?.24:2.1,amount);
  }
}

function portraitLights(){
  const group=new THREE.Group();
  for(const [i,light] of scene.children.filter(n=>n.isDirectionalLight||n.isHemisphereLight).entries()){
    const copy=light.clone();
    copy.color.setHex(i===1?0xffd39b:0xffe6c6);
    copy.intensity=i===0?.34:i===1?5.8:i===2?.24:2.1;
    group.add(copy);
    if(copy.target)group.add(copy.target);
  }
  return group;
}
const roomIntro=createRoomIntro(renderer,portraitLights,ROOM_INTRO_ENABLED);
const pivot = headCenter.clone();
const studioMode=new URLSearchParams(location.search).get('portraits')==='studio';
const restRotation=new THREE.Quaternion(),turnAxis=new THREE.Vector3(0,1,0);
function poseStudio(orbit){
  // The camera and ring retain their full trajectories. Let the whole sitter
  // turn between panes so that head, neck and shoulders share one pivot.
  const angle=-2*Math.PI*orbit+.43*Math.sin(3*Math.PI*orbit);
  sculpture.quaternion.setFromAxisAngle(turnAxis,angle);
  sculpture.position.copy(pivot).applyQuaternion(sculpture.quaternion).negate().add(pivot);
  sculpture.quaternion.multiply(restRotation);
  facets.pose(angle);
}
const cubeSize = boxWidth;
const cubeHeight = boxHeight;
const tileY = pivot.y + cubeHeight / 2;
const innerLight = new THREE.PointLight(0xff301d, 0, .97, 2);
innerLight.position.copy(pivot).add(new THREE.Vector3(.51, .47, .29));
scene.add(innerLight);
const backdrop = new THREE.WebGLRenderTarget(1, 1, {
  type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  samples: 0,
});
const endingLink=document.querySelector('#box-ending');
const ownedLabel=document.querySelector('#box-owned');
const boxType=document.querySelector('#box-type');
const boxTypeGroup=boxType.querySelector('g');
const typeCorners=Array.from({length:3},()=>new THREE.Vector3());
function placeBoxType(box,view,ending=false,alpha=1){
  if(boxTypeGroup.firstElementChild.hasAttribute('transform'))boxTypeGroup.firstElementChild.removeAttribute('transform');
  boxType.style.opacity=alpha;
  if(alpha<=0)return;
  box.updateWorldMatrix(true,false);view.updateMatrixWorld(true);
  const half=boxWidth/2;
  const near=typeCorners[0].copy(view.position);
  box.worldToLocal(near);
  const sign=ending&&near.z<0?-1:1;
  if(sign*near.z<=half){boxType.style.opacity=0;return;}
  for(const [i,p] of typeCorners.entries()){
    p.set((i===1?half:-half)*sign,i===2?-half:half,sign*half)
      .applyMatrix4(box.matrixWorld).project(view);
    p.set((p.x+1)*width/2,(1-p.y)*height/2,0);
  }
  const [a,b,c]=typeCorners;
  if(ending){
    const label=endingLink.hidden?ownedLabel:endingLink;
    label.style.left=(a.x+b.x)/2+.635*(c.x-a.x)+'px';
    label.style.top=(a.y+b.y)/2+.635*(c.y-a.y)+'px';
    label.style.fontSize=(.75*Math.max(15,Math.abs(b.x-a.x)*.057))+'px';
  }
  boxTypeGroup.setAttribute('transform',`matrix(${(b.x-a.x)/100} ${(b.y-a.y)/100} ${(c.x-a.x)/100} ${(c.y-a.y)/100} ${a.x} ${a.y})`);
  if(boxType.dataset.ending!==String(ending)){
    boxType.dataset.ending=String(ending);
    const title=boxTypeGroup.firstElementChild;
    title.style.fontSize='100px';
    const length=title.getComputedTextLength();
    if(!length){delete boxType.dataset.ending;return;}
    title.style.fontSize=8800/length+'px';
    const bounds=title.getBBox();
    const baseline=Number(title.getAttribute('y'))-bounds.y;
    title.setAttribute('y',baseline+(ending?44-bounds.height/2:5));
  }
}
seatedOptions.boxType=placeBoxType;
const ruby = createAcrylic(backdrop.texture);
const cube = new THREE.Mesh(boxGeometry(), ruby);
cube.position.copy(pivot);
scene.add(cube);
const figureImage = new THREE.WebGLRenderTarget(1, 1, {
  type: backdrop.texture.type, samples: Math.min(budget.samples, renderer.capabilities.maxSamples),
});

let eyeHeight = pivot.y;
const openingTips = [];
const figureFrame=new THREE.Vector4(.5,.5,1,1);
let portraitTargetSize=1;
const figureCamera=new THREE.PerspectiveCamera(),figureCrop=new THREE.Matrix4(),figurePoint=new THREE.Vector3();
const facets = createFacets(pivot, cubeSize, cubeHeight, ruby, figureImage.texture, faceAngle,figureFrame);

scene.add(facets.group);
const cubeVertices = cube.geometry.getAttribute('position');
const projected = new THREE.Vector3();
const screenTransform = new THREE.Matrix4();
let sculpture;
let openingFloor=-7;
let headMotion;
let shadowPrepared = false;

let rows = 0;
let columns = 0;
let pitch;
let overheadDistance;
const tiles = [];
const tileGroup = new THREE.Group();
scene.add(tileGroup);
const tileGeometry = new THREE.PlaneGeometry(1,1);
const iconGeometry=new THREE.PlaneGeometry(.3932,.3932);
let tileBatch,iconBatch;
const paper = new THREE.MeshBasicMaterial({
  color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false,
});

function profileIcon(color) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 128;
  const context = surface.getContext('2d');
  const gradient=context.createLinearGradient(0,20,0,110);
  gradient.addColorStop(0,color==='#000'?'#080808':'#fff5ed');
  gradient.addColorStop(1,color==='#000'?'#595959':'#e7b0aa');
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(64, 39, 19, 0, Math.PI*2);
  context.fill();
  context.beginPath();
  context.moveTo(25, 108);
  context.bezierCurveTo(25, 62, 103, 62, 103, 108);
  context.closePath();
  context.fill();
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:texture, transparent:true, depthWrite:false, toneMapped:false});
}
const blackProfile = profileIcon('#000');
const whiteProfile = profileIcon('#fff');
const redProfile = new THREE.Mesh(new THREE.PlaneGeometry(cubeSize*.453,cubeSize*.453), whiteProfile);
redProfile.rotation.x = -Math.PI/2;
scene.add(redProfile);

function planGrid() {
  const {cols,rows:countY,gap,size}=wave.layout(width,height);
  pitch=cubeSize*gap;
  overheadDistance = height*cubeSize/size/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  if(cols===columns&&rows===countY)return;
  columns=cols;rows=countY;
  const middle = (columns - 1) / 2;
  tileBatch?.dispose();iconBatch?.dispose();
  tileGroup.clear();
  tiles.length = 0;
  const count=rows*columns-1;
  tileBatch=new THREE.InstancedMesh(tileGeometry,paper,count);
  iconBatch=new THREE.InstancedMesh(iconGeometry,blackProfile,count);
  tileBatch.frustumCulled=iconBatch.frustumCulled=false;
  tileGroup.add(tileBatch,iconBatch);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (row === (rows-1)/2 && column === middle) continue;
      const tile = new THREE.Object3D();
      const icon = new THREE.Object3D();
      icon.position.z = .002;
      tile.add(icon);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(pivot.x + (column - middle) * pitch, tileY, pivot.z + (row - (rows-1)/2) * pitch);
      tiles.push({ tile, icon, diagonal: row + column });
    }
  }
}

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = THREE.MathUtils.lerp;
function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
// Smooth acceleration and braking with a steady middle section.
function flightProgress(t){
  const ramp=.31;
  const start=u=>ramp*u*u*u*(1-.5*u)/(1-ramp);
  if(t<ramp)return start(t/ramp);
  if(t>1-ramp)return 1-start((1-t)/ramp);
  return (t-.5*ramp)/(1-ramp);
}

const waveStart = 90;
const waveLength = 1800;
const waveGrow = 245;
const joinStart = waveStart + waveLength + waveGrow + 120;
const joinEnd = joinStart + 490;
const flightStart = joinEnd + 130;
const flightDuration = 2340;
const flightEnd = flightStart + flightDuration;
let frame = 0;
let motionTime = 0;
let ready = false, galleryReady=false, preparedWorlds=0;
let deferredNavigation;

let hoverTime=0,pointerRoom=false;
const motion = createMotion(canvas, ()=>{
  if(!ui.reduced&&(activeMode==='portrait'||pointerRoom))requestSway();
});

function centerCubeSilhouette() {
  camera.projectionMatrix.elements[8] = 0;
  camera.updateMatrixWorld();
  cube.updateMatrixWorld();
  screenTransform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(cube.matrixWorld);
  let left = Infinity;
  let right = -Infinity;
  for (let i = 0; i < cubeVertices.count; i++) {
    projected.fromBufferAttribute(cubeVertices, i).applyMatrix4(screenTransform);
    left = Math.min(left, projected.x);
    right = Math.max(right, projected.x);
  }
  // Shift the projection by the silhouette centre, independent of the cube's perspective.
  camera.projectionMatrix.elements[8] = (left + right) * .5;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function sizeAndCamera(progress) {
  const descent = smooth((storyState.unfolding-.12)/.65);
  const cameraResponse = 1-smooth(storyState.unfolding/.65);
  const elevation = lerp(Math.PI / 2 - .0001, .1914*(1-descent), progress) - .008 * motion.current.y*cameraResponse;
  const azimuth = THREE.MathUtils.lerp(.6252,faceAngle,smooth((storyState.unfolding-.74)/.26)) * progress
    - 2*Math.PI*facets.orbitPosition(storyState.orbit) + .017*motion.current.x*cameraResponse;
  const startRadius = overheadDistance + cubeHeight / 2;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  // Keep the original three-quarter portrait. On narrow screens allow room for both hands.
  // Keep the feet above the shortcut rows at the bottom of the hover cycle.
  const compact=camera.aspect<.8||width<=760;
  const headY=compact?.365:.325;
  const footer=compact?Math.max(.17,134/height):Math.max(.13,88/height);
  const roomBelow=Math.max(.30,1-headY-footer);
  const fullHeight=8.75/(2*halfFov*roomBelow)-1.2;
  let figureRadius = lerp(13.9,fullHeight,1-smooth(storyState.unfolding/.65));
  for (const tip of openingTips) {
    figureRadius = Math.max(figureRadius,tip.depth+Math.abs(tip.x)/(.90*halfFov*camera.aspect),
      tip.depth-tip.y/(1.12*halfFov));
  }
  seatedOptions.portraitRadius=figureRadius;
  const orbitRadius = Math.max(13.7, 2.34+7.65/camera.aspect);
  const accordion = smooth((storyState.unfolding-.20)/.22)*(1-smooth((storyState.unfolding-.79)/.21));
  const endRadius = lerp(figureRadius,orbitRadius,descent) + accordion*3.2/camera.aspect;
  const radius = startRadius * (endRadius / startRadius) ** progress;
  const horizontal = radius * Math.cos(elevation);
  camera.position.set(
    pivot.x + horizontal * Math.sin(azimuth),
    pivot.y + radius * Math.sin(elevation),
    pivot.z + horizontal * Math.cos(azimuth),
  );
  const eyeOffset = (eyeHeight-pivot.y)*descent;
  camera.position.y += eyeOffset;
  camera.lookAt(pivot.x, lerp(tileY, pivot.y + eyeOffset, progress), pivot.z);
  camera.projectionMatrix.elements[9] = progress*lerp(lerp(2*headY-1,-.213,smooth(storyState.unfolding/.65)), .045 + .15*(1-smooth((camera.aspect-.58)/.5)), descent);
  centerCubeSilhouette();
  if (descent > 0) camera.projectionMatrix.elements[8] *= 1-descent;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function render(glass) {
  if(storyState.finale>=.60||(storyState.finale>=.51&&camera.aspect<=4&&camera.aspect>=.30)){
    // Once the black facet fills the viewport, draw its warm studio directly.
    // The lens uses unfiltered hero colour, so this removes an HDR/MSAA
    // round-trip without changing the hero's lighting at the hand-off.
    facets.group.visible=cube.visible=tileGroup.visible=false;
    warmPortrait(1);scene.background=new THREE.Color(0x000000);
    renderer.setRenderTarget(null);renderer.render(scene,camera);
    scene.background=null;warmPortrait(0);
    return;
  }
  if (sculpture?.visible && !shadowPrepared) {
    renderer.shadowMap.needsUpdate = true;
    shadowPrepared = true;
  }
  innerLight.intensity=.026*glass*(1-smooth(opening/.63));
  transmittedShadow.value = glass * (1 - ease(opening/.63));
  if (glass > 0) {
    // The acrylic samples the sculpture before the box and white squares are drawn.
    const hasPaper = tileGroup.visible;
    facets.group.visible = false;
    tileGroup.visible = cube.visible = false;
    if(opening<.82){
      // Only the box samples this pass while its faces are closed.
      // Keep screen-space UVs unchanged and allow for the diffusion taps.
      backdrop.scissorTest=opening===0;
      if(backdrop.scissorTest){
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld();
        screenTransform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(cube.matrixWorld);
        let x0=1,y0=1,x1=-1,y1=-1;
        for(let i=0;i<cubeVertices.count;i++){
          projected.fromBufferAttribute(cubeVertices,i).applyMatrix4(screenTransform);
          x0=Math.min(x0,projected.x); y0=Math.min(y0,projected.y);
          x1=Math.max(x1,projected.x); y1=Math.max(y1,projected.y);
        }
        const pad=14;
        const lo=(value,size)=>Math.max(0,Math.floor((value*.5+.5)*size)-pad);
        const hi=(value,size)=>Math.min(size,Math.ceil((value*.5+.5)*size)+pad);
        const x=lo(x0,backdrop.width),y=lo(y0,backdrop.height);
        backdrop.scissor.set(x,y,Math.max(0,hi(x1,backdrop.width)-x),Math.max(0,hi(y1,backdrop.height)-y));
      }
      renderer.setRenderTarget(backdrop);
      renderer.setClearColor(0xffffff, 1);
      // The closed box only samples the head and the white background.
      const terrain=openingSands.root.visible;
      if(opening===0)openingSands.root.visible=false;
      renderer.render(scene, camera);
      openingSands.root.visible=terrain;
    }
    if (opening > .30) {
      // In the closed ring every lens is inside a band around the eyes.
      // Preserve the exact multisampled projection, shading only that band.
      const resolution=ruby.uniforms.resolution.value;
      let view=camera;
      if(storyState.finale===0){
        // Preserve the exact screen-pixel density while allocating only the
        // head/neck window. This also limits the multisample resolve rectangle.
        camera.updateMatrixWorld();
        figurePoint.copy(facets.group.position).applyMatrix4(camera.matrixWorldInverse);
        const scale=-2*figurePoint.z/2.2;
        const x=scale/camera.projectionMatrix.elements[0],y=scale/camera.projectionMatrix.elements[5];
        figurePoint.applyMatrix4(camera.projectionMatrix);
        figureFrame.set(.5+.5*figurePoint.x,.5+.5*figurePoint.y,x,y);
        figureCrop.set(x,0,0,-figurePoint.x*x,0,y,0,-figurePoint.y*y,0,0,1,0,0,0,0,1);
        figureCamera.copy(camera);figureCamera.projectionMatrix.premultiply(figureCrop);
        figureCamera.projectionMatrixInverse.copy(figureCamera.projectionMatrix).invert();
        figureImage.setSize(portraitTargetSize,portraitTargetSize);
        view=figureCamera;
      }else{
        figureFrame.set(.5,.5,1,1);figureImage.setSize(resolution.x,resolution.y);
      }
      renderer.setRenderTarget(figureImage);
      renderer.setClearColor(0x000000, 0);
      warmPortrait(1);
      renderer.render(scene, view);
      warmPortrait(0);
      figureImage.scissorTest=false;
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    tileGroup.visible = hasPaper;
    cube.visible = opening === 0;
    facets.draw(storyState,camera,renderer);
  }
  renderer.setClearColor(root.style.backgroundColor||'#fff',1);
  renderer.render(scene, camera);

}

function draw(time) {
  facets.group.visible=false;
  const joined = ease((time - joinStart) / (joinEnd - joinStart));
  const edgeFill = ease((time - joinStart - 235) / (joinEnd - joinStart - 235));
  const channel = Math.round(edgeFill * 255);
  root.style.backgroundColor = `rgb(${channel},${channel},${channel})`;
  const flight = clamp((time - flightStart) / flightDuration);
  const waveStep = waveLength / (columns + rows - 2);
  const collapseStep=Math.min(28,280/(columns+rows-2));
  const reveal = diagonal => ease((time - waveStart - diagonal * waveStep) / waveGrow);

  paper.opacity = 1 - ease((flight - .04) / .38);
  tileGroup.visible = paper.opacity > 0;
  if (tileGroup.visible) {
    for (const [index,{ tile, icon, diagonal }] of tiles.entries()) {
      const growth = reveal(diagonal);
      tile.visible = growth > 0;
      const width = growth * lerp(cubeSize, pitch + .006, joined);
      tile.scale.set(width, width, 1);
      const reverse=columns+rows-2-diagonal;
      icon.scale.setScalar(1-ease((time-joinStart-reverse*collapseStep)/210));
      tile.updateMatrixWorld(true);
      tileBatch.setMatrixAt(index,tile.matrixWorld);iconBatch.setMatrixAt(index,icon.matrixWorld);
    }
    tileBatch.instanceMatrix.needsUpdate=iconBatch.instanceMatrix.needsUpdate=true;
  }
  blackProfile.opacity = 1;
  whiteProfile.opacity = 1-ease((time-joinStart-((columns+rows-2)/2)*collapseStep)/210);
  const redGrowth = reveal((rows+columns-2)/2);
  redProfile.visible = paper.opacity > 0 && redGrowth > 0;
  redProfile.position.set(pivot.x,tileY+.003,pivot.z);
  redProfile.scale.setScalar(redGrowth);
  if (sculpture) sculpture.visible = time >= joinEnd;
  cube.visible = redGrowth > 0;
  cube.scale.setScalar(redGrowth);
  // Grow from the top surface to keep the red square on the same plane as its neighbours.
  cube.position.y = tileY - cubeHeight * redGrowth / 2;
  ruby.uniforms.glass.value = ease((flight - .12) / .66);
  if(sculpture && time>=joinEnd){
    updateCharacter(Math.max(0,(time-flightStart)/1000),flight);
    renderer.shadowMap.needsUpdate=true;
  }
  sizeAndCamera(flightProgress(flight));
  render(ruby.uniforms.glass.value);
  const ink=smooth((flight-.30)/.70);
  placeBoxType(cube,camera,false,ink);
  // Move within the face coordinate system so the type stays pinned during flight.
  if(ink>0&&ink<1)boxTypeGroup.firstElementChild.setAttribute('transform',`translate(0 ${4*(1-ink)})`);
}

const nameStop=finalPart.start;
const screenStop=timeline.parts.find(part=>part.name==='approach').start+154;
const whiteEntry=timeline.parts.find(part=>part.name==='white-walk').start;
const clapStop=seatedAt(19.65);
const visitorName=document.querySelector('#visitor-name');
let idleName,focusedAtName=false;
function focusOnArrival(){
  if(!touchScroll||focusedAtName||playing||auto||ui.reading||loading||
    Math.abs(displayedPosition-nameStop)>1||Math.abs(scrollPosition()-nameStop)>1||
    !root.hasAttribute('data-naming')||!document.querySelector('#settings-panel').hidden)return;
  focusedAtName=true;
  visitorName.focus({preventScroll:true});
  navigator.virtualKeyboard?.show?.();
}
// A trusted tap can open the keyboard on browsers that block scripted focus.
if(touchScroll)canvas.addEventListener('touchend',event=>{
  if(!root.hasAttribute('data-naming')||Math.abs(displayedPosition-nameStop)>1||
    !swipe||Math.abs(swipe.clientY-event.changedTouches[0].clientY)>10||
    Math.abs(swipe.clientX-event.changedTouches[0].clientX)>10)return;
  visitorName.focus({preventScroll:true});
},{passive:true});
visitorName.addEventListener('input',()=>{
  if(playing)playback(false);
  emptyNameHold=0;
  clearTimeout(idleName);
  idleName=setTimeout(()=>{
    if(visitorName.value.trim())visitorName.classList.add('settled');
  },1250);
  visitorName.classList.remove('settled');
});
visitorName.addEventListener('focus',()=>visitorName.classList.remove('settled'));
visitorName.addEventListener('pointerdown',()=>visitorName.classList.remove('settled'));
let namePassed=false,scrollAtName=0;
visitorName.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing)return;
  if(visitorName.value.trim()){event.preventDefault();visitorName.blur();seat();}
});
function context(){
  if(!ready||loading)return '';
  const s=timeline.sample(displayedPosition);
  if(auto?.locked)return '';
  if(s.name==='delivery'&&s.progress>=.755&&s.progress<.945&&touchStart===-Infinity)return 'box';
  if(s.name==='unfolding'&&s.progress<.65)return 'unfold';
  if(!namePassed&&s.position>=nameStop-(orbitPart.end-orbitPart.start)/14&&s.position<=nameStop+4&&visitorName.value.trim())return 'snap';
  if(s.position>=screenStop-2&&s.position<whiteEntry)return 'screen-spread';
  if(s.name==='seated'&&s.seconds>=19.62&&s.seconds<22.2&&!auto)return 'clap';
  return s.position>=timeline.length?'end':'scroll';
}
let palmSpeed=0,palmFrame=-Infinity,emptyNameHold=0;
handCamera(command,()=>{
  palmSpeed=0;emptyNameHold=0;
  touchStart=-Infinity;
},context,{drive(direction,now){
  palmFrame=now;
  palmSpeed=auto||playing||(direction<0&&displayedPosition<=0)?0:direction;
  if(palmSpeed)requestSway();
  else emptyNameHold=0;
}});
function go(to,duration=680){
  if(!auto)motionTime=performance.now();
  const requested=Math.round(THREE.MathUtils.clamp(to,0,timeline.length));
  const end=Math.min(requested,availablePosition());
  if(end<requested)deferredNavigation={to:requested,duration};
  auto={from:displayedPosition,to:end,last:performance.now()-(ui.paused?2:0),elapsed:0,duration:reduced.matches||ui.paused?1:duration};
  requestSway();
}
// Keep shader uploads out of the opening flight. Release each chapter
// independently, including a queued navigation to a particular memory.
let memoryPreparation;
function prepareLaterScenes(){
  memoryPreparation??=roomIntro.prepareMemories(camera.aspect,count=>{
    preparedWorlds=count;
    resumeNavigation();
  }).catch(error=>ui.fail(error));
}
function availablePosition(){
  if(root.hasAttribute('data-order')&&ready)return timeline.length;
  if(!galleryReady)return 520;
  if(preparedWorlds<3)return seatedAt(26.45+preparedWorlds*8);
  return timeline.length;
}
function resumeNavigation(){
  if(deferredNavigation&&deferredNavigation.to<=availablePosition()){
    const {to,duration}=deferredNavigation;
    deferredNavigation=undefined;
    go(to,duration);
  }
  requestSway();
}
function seat(){
  if(displayedPosition>=finalPart.end||auto?.snap)return;
  if(displayedPosition<nameStop)displayedPosition=nameStop;
  emptyNameHold=0;
  namePassed=true;visitorName.blur();
  go(finalPart.end,4150);
  auto.locked=true;auto.snap=true;
}
function horizontal(dir){
  if(loading||arriving)return false;
  const pos=auto?.to??displayedPosition;
  const s=timeline.sample(pos);
  if(s.name==='unfolding'){
    go(dir>0?orbitPart.start:0,1550);return true;
  }
  if(s.name==='orbit'||s.name==='finale'){
    const step=(orbitPart.end-orbitPart.start)/7;
    const slot=Math.round((pos-orbitPart.start)/step);
    if(slot>=7&&dir>0)return false;
    go(orbitPart.start+THREE.MathUtils.clamp(slot+dir,0,7)*step,760);
    return true;
  }
  if(s.name==='seated'&&s.seconds>=19&&s.seconds<53){
    const index=s.seconds<26.5?(dir>0?-1:0):Math.min(2,Math.floor((s.seconds-26.5)/8));
    go(atMemory(THREE.MathUtils.clamp(index+dir,0,2)),dir>0&&index<2?1500:1200);
    return true;
  }
  return false;
}
function command(action){
  const stage=context();
  if(!stage||auto?.locked)return false;
  palmSpeed=0;
  if(action==='spread'){
    if(stage==='unfold')go(1020,960);
    else if(stage==='screen-spread'){go(whiteEntry,3100);auto.locked=true;}
    else return false;
    return true;
  }
  if(action==='touch'&&stage==='box'){touchStart=performance.now();go(timeline.length,3100);return true;}
  if(action==='snap'&&stage==='snap'){seat();return true;}
  if(action==='clap'&&stage==='clap'){
    go(atMemory(0),Math.max(4200,(atMemory(0)-displayedPosition)*5.8));return true;
  }
  return false;
}
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||loading||ui.reading)return;
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){
    e.preventDefault();
    return;
  }
  if(auto?.locked){e.preventDefault();return;}
  if(!namePassed&&displayedPosition>=nameStop-2&&displayedPosition<finalPart.end&&e.deltaY>0){
    e.preventDefault();
    scrollAtName+=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*innerHeight:e.deltaY;
    if(visitorName.value.trim()||scrollAtName>=1300){visitorName.blur();seat();}
    return;
  }
  if(arriving&&e.deltaY>0){
    e.preventDefault();
    if(auto)auto.elapsed+=Math.min(300,e.deltaY*2.8);
  }else if(Math.abs(e.deltaY)>2){auto=null;arriving=false;deferredNavigation=undefined;}
},{passive:false});
let swipe;
canvas.addEventListener('touchstart',e=>{
  swipe=e.touches.length===1?e.touches[0]:null;
},{passive:true});
canvas.addEventListener('touchend',e=>{
  if(!swipe)return;
  const x=swipe.clientX-e.changedTouches[0].clientX,y=swipe.clientY-e.changedTouches[0].clientY;
  if(Math.abs(x)>Math.max(44,1.5*Math.abs(y)))horizontal(Math.sign(x));
  swipe=null;
},{passive:true});
window.addEventListener('touchmove',()=>{if(!auto?.locked){auto=null;arriving=false;}},{passive:true});
scroller.addEventListener('scroll',requestSway,{passive:true});
function requestSway(){
  if(!frame)frame=requestAnimationFrame(animateLanding);
}

function updateCharacter(seconds,flight){
  headMotion.update(seconds,!reduced.matches,storyState,motion.current);
  if(flight===undefined)gestures.update(storyState);
  else gestures.opening((flight-.08)/.86);
  const takeoffTime=seconds-flightDuration/1000+.65;
  const takeoff=smooth(takeoffTime/1.8);
  const lift=reduced.matches?0:(.22+.055*Math.sin(takeoffTime*1.18))*takeoff*(1-smooth(storyState.unfolding/.55));
  if(studioMode)poseStudio(storyState.orbit);
  sculpture.position.y=lift;cube.position.y=pivot.y+lift;facets.group.position.y=pivot.y+lift;
}
function canonicalPortrait(){
  roomIntro.reset(sculpture);scene.add(sculpture);sculpture.visible=true;
  if(studioMode)poseStudio(0);
  sculpture.position.y=0;headMotion.update(0,false);
  transmittedShadow.value=0;innerLight.intensity=0;
  cube.position.copy(pivot);cube.scale.setScalar(1);
  storyState={phase:'complete',unfolding:1,orbit:1,finale:1};
  opening=1;gestures.update(storyState);
  tileGroup.visible=redProfile.visible=cube.visible=facets.group.visible=false;
  facets.group.position.y=pivot.y;sizeAndCamera(1);
}
const adaptive=frameBudget(1);
let stationTimer,settleTimer;
let width=0,height=0,raster=0;
function resolutionFor(scale){
  const ratio=budget.ratio(width,height)*scale;
  if(!width||!height||raster===ratio)return;
  raster=ratio;
  renderer.setDrawingBufferSize(width,height,ratio);
  const resolution=renderer.getDrawingBufferSize(ruby.uniforms.resolution.value);
  portraitTargetSize=Math.max(64,Math.ceil(Math.min(budget.portraitMax,resolution.y*.54)/64)*64);
  backdrop.setSize(Math.max(1,Math.round(resolution.x*.65)),Math.max(1,Math.round(resolution.y*.65)));
}
const playButton=document.querySelector('#autoplay');
let playing=false,playhead=0;
function playback(enabled){
  playing=enabled;
  playhead=displayedPosition;
  playButton.setAttribute('aria-pressed',String(enabled));

  if(enabled)requestSway();
}
playButton.onclick=()=>{
  if(!playing&&displayedPosition>=timeline.length-1)selectSection(1);
  playback(!playing);
  if(!document.querySelector('#settings-panel').hidden)document.querySelector('#settings-toggle').click();
};
for(const type of ['wheel','pointerdown','keydown']){
  window.addEventListener(type,e=>{
    if(playing&&!e.target.closest?.('#settings,#shortcuts')&&e.key!=='Tab')playback(false);
  },{passive:true,capture:true});
}
document.querySelector('#accessibility').addEventListener('click',()=>playback(false));
function animateLanding(now){
  clearTimeout(stationTimer);
  frame=0;

  const elapsed=motionTime?Math.max(0,now-motionTime):16;
  const delta=Math.min(64,elapsed);
  motionTime=now;
  if(!ready||ui.reading||document.hidden)return;
  const renderStarted=reviewMetrics?performance.now():0;
  clearTimeout(settleTimer);
  // Keep the buffers allocated during warm-up throughout the camera move.
  if(!loading&&(displayedPosition>0||playing||auto)){
    const changed=adaptive.observe(elapsed);
    if(changed||elapsed<=330)resolutionFor(adaptive.scale);
  }
  const handoff=wave?.isConnected;
  if(handoff){
    if(loading)loadTime=joinStart;
    wave.done();
  }
  if(loading){
    hoverTime=0;
    if(scrollPosition())scroller.scrollTo({top:0,behavior:'instant'});
    if(!activeMode){canonicalPortrait();activeMode='portrait';motion.begin();shadowPrepared=false;}
    loadTime=reduced.matches?flightEnd:Math.min(flightEnd,loadTime+(handoff?0:Math.min(delta,36)));
    storyState={phase:'waiting',unfolding:0,orbit:0,finale:0};opening=0;
    draw(loadTime);
    root.dataset.phase='pixels';
    if(loadTime===flightEnd){
      motion.finish();loading=false;document.documentElement.removeAttribute('data-opening');
      if(pendingSection===6){pendingSection=undefined;document.querySelector('#order').click();}
      else if(pendingSection){selectSection(pendingSection);pendingSection=undefined;}
    }
    if(!root.hasAttribute('data-loading'))ui.render({loading:true});
    requestSway();return;
  }
  const moving=motion.step(delta,ui.reduced);
  if(!memoryPreparation)prepareLaterScenes();
  let target=Math.max(0,Math.min(availablePosition(),scrollPosition()));
  const handStage=palmSpeed&&!playing&&!auto&&now-palmFrame<260&&context();
  const driving=handStage&&(palmSpeed<0||handStage==='scroll'||handStage==='unfold');
  if(driving){
    const step=Math.min(delta,65);
    let next=displayedPosition+palmSpeed*step*.092;
    if(palmSpeed>0){
      const giftStop=deliveryPart.start+.76*(deliveryPart.end-deliveryPart.start);
      for(const stop of [nameStop,clapStop,screenStop,giftStop]){
        if(displayedPosition<stop)next=Math.min(next,stop);
      }
      if(!namePassed&&displayedPosition===nameStop){
        next=nameStop;
        if(!visitorName.value.trim()){
          emptyNameHold+=step;
          if(emptyNameHold>=4500)seat();
        }
      }
    }else emptyNameHold=0;
    target=displayedPosition=THREE.MathUtils.clamp(next,0,availablePosition());
    scroller.scrollTo({top:target,behavior:'instant'});
  }
  if(playing&&!auto){
    playhead=Math.min(availablePosition(),playhead+Math.min(delta,80)*.105);
    target=playhead;
    scroller.scrollTo({top:target,behavior:'instant'});
    if(target>=timeline.length)playback(false);
  }
  if(!playing&&!auto&&!namePassed&&displayedPosition<=nameStop&&target>nameStop){
    const excess=target-nameStop;
    target=nameStop;
    if(displayedPosition>=nameStop-2)scrollAtName+=excess;
    scroller.scrollTo({top:nameStop,behavior:'instant'});
    if((displayedPosition>=nameStop-2&&visitorName.value.trim())||scrollAtName>=1300)seat();
  }
  if(auto){
    auto.elapsed+=Math.min(64,Math.max(0,now-auto.last));
    auto.last=now;
    const f=Math.min(1,auto.elapsed/auto.duration);
    const blend=auto.snap?(f<.23?.60*smooth(f/.23):.60+.40*(f-.23)/.77):
      arriving&&auto.to===seatedAt(8)?f:smooth(f);
    displayedPosition=target=lerp(auto.from,auto.to,blend);
    scroller.scrollTo({top:target,behavior:'instant'});
    if(f>=1){
      auto=null;
      if(arriving&&target===orbitPart.end)seat();
      else if(arriving&&target===finalPart.end)go(seatedAt(8),7200);
      else arriving=false;
    }
  }else{
    if(!reduced.matches&&target-displayedPosition>1250&&target>=whiteEntry&&
      displayedPosition>=seatedAt(48)&&displayedPosition<screenStop-300)displayedPosition=screenStop-300;
    const walking=displayedPosition>=screenStop-300&&displayedPosition<deliveryPart.end&&target>=screenStop;
    const shift=lerp(displayedPosition,target,1-Math.exp(-delta/110))-displayedPosition;
    const speed=displayedPosition>=deliveryPart.start&&displayedPosition<deliveryPart.start+720?.28:.48;
    displayedPosition=reduced.matches||ui.paused?target:walking?
      displayedPosition+THREE.MathUtils.clamp(shift,-delta*speed,delta*speed):
      Math.abs(target-displayedPosition)>950?target:displayedPosition+shift;
    if(Math.abs(target-displayedPosition)<.15)displayedPosition=target;
  }
  const state=timeline.sample(displayedPosition);
  // Preserve the order path through deferred loading and the hand-off.
  if(root.hasAttribute('data-order')&&state.position<deliveryPart.start&&
     !orderTimer&&!auto&&!deferredNavigation)root.removeAttribute('data-order');
  ui.render(state);
  if(!root.hasAttribute('data-naming'))focusedAtName=false;
  else if(target===displayedPosition)focusOnArrival();
  if(state.name!=='delivery'||state.progress<.42)touchStart=-Infinity;
  if(state.position<=nameStop&&!auto?.snap)namePassed=false;
  if(state.position<nameStop-2){scrollAtName=0;emptyNameHold=0;}
  boxType.style.opacity=0;
  if(state.section!==selectedSection)markSection(state.section);

  root.classList.add('finished');
  replay.disabled=false;

  if(state.mode!==activeMode){
    canonicalPortrait();
    activeMode=state.mode;
    if(activeMode==='intro')roomIntro.begin(camera);
    motion.finish();
  }
  const floating=state.mode==='portrait'&&state.story.unfolding<.55&&!ui.reduced;
  pointerRoom=state.mode==='seated'&&state.seconds>4&&state.seconds<24;
  if(state.mode==='portrait'){
    if(sculpture.parent!==scene)scene.add(sculpture);
    root.style.backgroundColor='#fff';
    storyState=state.story;opening=storyState.unfolding;
    ruby.uniforms.glass.value=1;
    tileGroup.visible=redProfile.visible=false;
    cube.scale.setScalar(1);cube.visible=opening===0;sculpture.visible=true;
    if(floating)hoverTime+=delta/1000;
    updateCharacter(flightDuration/1000+hoverTime+(displayedPosition-timeline.anchors[2])/600);
    openingSands.update(new THREE.Vector3(0,openingFloor,0),new THREE.Vector3(0,0,-1),18,(1-smooth(storyState.unfolding/.2))*.15);
    renderer.shadowMap.needsUpdate=true;sizeAndCamera(1);render(1);
    placeBoxType(cube,camera,false,1-smooth(state.position/370));

  }else if(state.mode==='intro'){
    root.style.backgroundColor='#fff';
    roomIntro.render(state.introTime,sculpture,camera.aspect,motion.current);
  }else{
    root.style.backgroundColor='#000';
    seatedOptions.pointer=pointerRoom?motion.current:null;
    roomIntro.showSeated((state.seconds-8)*1000,sculpture,camera,camera.aspect,state.route,state.release,seatedOptions);
  }
  if(root.dataset.phase!==state.name)root.dataset.phase=state.name;
  if(root.dataset.section!==String(state.section))root.dataset.section=state.section;
  root.dataset.scrollProgress=(displayedPosition/timeline.length).toFixed(4);
  if(reviewMetrics){reviewMetrics.frames.push(now);reviewMetrics.cpu.push(performance.now()-renderStarted);if(reviewMetrics.frames.length>1200){reviewMetrics.frames.shift();reviewMetrics.cpu.shift();}}
  // At rest only the station needs an occasional frame. Align to wall time
  // so scrolling, background tabs and slow frames cannot accumulate drift.
  if(state.name==='seated'&&state.seconds>=42.5&&state.seconds<52){
    stationTimer=setTimeout(requestSway,1005-Date.now()%1000);
  }
  if((driving||playing||auto||displayedPosition!==target||floating||(moving&&(state.mode==='portrait'||pointerRoom)))&&!ui.paused)requestSway();
  else {
    window.redboxPerf?.idle?.();
    if(raster<budget.ratio(width,height))settleTimer=setTimeout(()=>{
      if(document.hidden||ui.reading)return;
      resolutionFor(1);requestSway();
    },340);
  }
}
const previousLoad=THREE.DefaultLoadingManager.onLoad;
THREE.DefaultLoadingManager.onLoad=(...args)=>{previousLoad?.(...args);requestSway();};


// Some in-app browsers report a changing svh while their bars retract.
// Keep the smallest unobscured shot until rotation or a real window resize.
let shotWidth=0,shotHeight=0;
function resize() {
  if(touchScroll&&scroller.clientWidth&&scroller.clientHeight&&document.activeElement!==visitorName){
    const w=scroller.clientWidth,h=scroller.clientHeight;
    if(w!==shotWidth||Math.abs(h-shotHeight)>Math.max(160,shotHeight*.26)){
      scroller.style.removeProperty('--shot-height');
      shotWidth=w;shotHeight=canvas.clientHeight;
    }
    shotHeight=Math.min(h,shotHeight);
    if(shotHeight)scroller.style.setProperty('--shot-height',shotHeight+'px');
  }
  scrollTrack.style.height=`${(touchScroll?0:window.innerHeight)+timeline.length}px`;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||w===width&&h===height)return;
  width=w;height=h;
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  planGrid();
  raster=0;resolutionFor(adaptive.scale);
  if(ready){
    if(activeMode==='intro'||activeMode==='seated')roomIntro.reframe(camera);
    requestSway();
  }
}
window.addEventListener('resize',resize,{passive:true});
new ResizeObserver(resize).observe(canvas);
resize();
endingLink.onclick=e=>{
  e.preventDefault();playback(false);selectSection(1);
  document.querySelector('#settings-toggle').focus({preventScroll:true});
};
replay.addEventListener('click',()=>selectSection(1));
reduced.addEventListener('change',requestSway);

function markSection(section){
  selectedSection=section;
}
function selectSection(section){
  const at=timeline.anchors[section];
  if(at===null||at===undefined)return;
  if(!ready){pendingSection=section;return;}
  if(at>availablePosition()){go(at,1200);return;}

  arriving=false;auto=null;loading=section===1;loadTime=0;touchStart=-Infinity;
  document.documentElement.toggleAttribute('data-opening',loading);
  activeMode=undefined;displayedPosition=at;
  scroller.scrollTo({top:at,behavior:'instant'});
  if(section===1){
    visitorName.value='';visitorName.dispatchEvent(new Event('input'));namePassed=false;scrollAtName=0;
    root.dataset.section='1';
    markSection(1);root.classList.remove('finished');replay.disabled=true;
  }
  if(section===4){arriving=true;go(seatedAt(8),7200);}
  requestSway();
}
window.addEventListener('keydown',e=>{
  if(e.target?.closest?.('button,a,input,select,textarea,[contenteditable]')||ui.reading||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();horizontal(e.key==='ArrowRight'?1:-1);return;}
  if(!auto?.locked&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End','Escape'].includes(e.key)){
    arriving=false;auto=null;
  }
});

markSection(1);
const stops=[0,115,1330,1400,1829,2257,2686,3114,3543,3971,4400,4850,5300,6100,6500,6900,7300,7600,8200,9000,9800,10700,11200,12100,13300,14400,15340,timeline.length];
let orderTimer;
ui.connect({
  select:selectSection,go,invalidate:requestSway,
  pause(value){if(value){auto=null;arriving=false;}else requestSway();},
  memory(index){go(atMemory(index),1100);},
  route(index){if(loading){pendingSection=[2,4,5][index];return;}go([0,seatedAt(8),12600][index],950);},
  step(direction){if(direction>0&&displayedPosition>=nameStop-2&&displayedPosition<finalPart.end){scrollAtName+=450;if(visitorName.value.trim()||scrollAtName>=1300)seat();return;}const p=auto?.to??displayedPosition;go(direction>0?(stops.find(x=>x>p+10)??timeline.length):([...stops].reverse().find(x=>x<p-10)??0),850);},
  order(){
    if(loading){pendingSection=6;return;}
    if(orderTimer)return;
    root.setAttribute('data-order','');
    if(playing)playback(false);
    deferredNavigation=undefined;
    auto=null;arriving=false;root.classList.add('order-transition');
    orderTimer=setTimeout(()=>{
      touchStart=-Infinity;
      displayedPosition=deliveryPart.start+.78*(deliveryPart.end-deliveryPart.start);
      scroller.scrollTo({top:displayedPosition,behavior:'instant'});requestSway();
      setTimeout(()=>root.classList.remove('order-transition'),100);orderTimer=undefined;
    },ui.reduced?0:560);
  }
});
if(new URLSearchParams(location.search).has('review'))window.redboxReview={
  seek(position){playback(false);loading=false;auto=null;arriving=false;displayedPosition=Math.max(0,Math.min(timeline.length,position));document.documentElement.removeAttribute('data-opening');scroller.scrollTo(0,displayedPosition);requestSway();},
  get ready(){return ready&&galleryReady&&preparedWorlds===3;},
  get heroReady(){return ready;},get renderer(){return renderer;},get timeline(){return timeline;},
  reset(){reviewMetrics.frames.length=reviewMetrics.cpu.length=0;},
  stats(){
    const frames=reviewMetrics.frames,intervals=frames.slice(1).map((time,i)=>time-frames[i]);
    const percentile=values=>values.length?values.slice().sort((a,b)=>a-b)[Math.floor((values.length-1)*.95)]:null;
    return {renderedFrames:frames.length,renderFPS:intervals.length?1000/(intervals.reduce((a,b)=>a+b)/intervals.length):null,frameP95:percentile(intervals),cpuP95:percentile(reviewMetrics.cpu)};
  },
};
document.addEventListener('visibilitychange',()=>{motionTime=0;if(!document.hidden)requestSway();});
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();ui.fail(new Error('WebGL context lost'));});
requestSway();
// Allow a paint before starting another synchronous geometry or shader batch.
const yieldPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
async function prepare(){
  wave.progress(.06);
  const hero=wave.bust.then(bytes=>{
    delete wave.bust;
    wave.progress(.26);
    return new GLTFLoader().parseAsync(bytes,'');
  });
  const {scene:bust}=await hero;
  facets.preload().then(()=>{galleryReady=true;if(ready)resumeNavigation();},error=>ui.fail(error));
  wave.progress(.38);
  await yieldPaint();
  sculpture = bust;
  restRotation.copy(sculpture.quaternion);
  sculpture.updateMatrixWorld(true);
  // Measure the opening hands in the portrait camera frame, including fingertip length.
  const forward = new THREE.Vector3(Math.sin(.6252)*Math.cos(.1914),Math.sin(.1914),Math.cos(.6252)*Math.cos(.1914));
  const right = new THREE.Vector3(Math.cos(.6252),0,-Math.sin(.6252));
  const up = forward.clone().cross(right);
  sculpture.traverse(node => {
    if (!node.isBone || !/^finger[1-5]-3[LR]$/.test(node.name)) return;
    const tip = node.getWorldPosition(new THREE.Vector3());
    const end = tip.clone().sub(node.parent.getWorldPosition(new THREE.Vector3()));
    tip.addScaledVector(end,.85).sub(pivot);
    openingTips.push({x:tip.dot(right),y:tip.dot(up),depth:tip.dot(forward)});
  });
  const eyes = new THREE.Box3();
  sculpture.traverse(object => {
    if (/^Eye[ _]aperture/.test(object.name)) eyes.expandByObject(object, true);
  });
  if (!eyes.isEmpty()) eyeHeight = (eyes.min.y+eyes.max.y)/2;
  sculpture.traverse(object => {
    if (!object.isMesh) return;
    object.receiveShadow = true;
    const isPortrait = object.material.name === 'Portrait clay';
    object.castShadow = isPortrait || object.material.name === 'Warm grey clay';
  });
  headMotion = createHeadMotion(sculpture,{gpu:new URLSearchParams(location.search).get('head')!=='cpu'});
  wave.progress(.46);
  await yieldPaint();
  gestures = createGestures(sculpture);
  // The pointed toes extend below the exported standing pose.
  gestures.update({unfolding:0,finale:0});
  sculpture.updateMatrixWorld(true);
  openingFloor=new THREE.Box3().setFromObject(sculpture,true).min.y-.32;
  gestures.update({unfolding:1,finale:0});
  seatedOptions.gestures=gestures;
  textureClay(sculpture, transmittedShadow, cube.position);
  scene.add(sculpture);
  wave.progress(.52);
  await yieldPaint();
  // Prime the shared character and room before the opening flight.
  canonicalPortrait();
  document.addEventListener('redbox:language',()=>{delete boxType.dataset.ending;requestSway();});
  // Include the stacked sheets, black lens, sand and unlit opening box.
  // Keep downloads and shader compilation outside the scroll path.
  // Compile on the real framebuffer and upload the full meshes. The grid
  // hides this pass, so only shade a small tile on the default surface.
  renderer.setScissor(0,0,24,24);
  renderer.setScissorTest(true);
  const samples=[0,460,810,1240,4860];
  for(const [i,position] of samples.entries()){
    storyState=timeline.sample(position).story;opening=storyState.unfolding;
    openingSands.update(new THREE.Vector3(0,openingFloor,0),new THREE.Vector3(0,0,-1),position?0:18,position?0:.8);
    cube.visible=opening===0;gestures.update(storyState);sizeAndCamera(1);render(1);
    wave?.progress(.52+.14*(i+1)/samples.length);
    await yieldPaint();
  }
  canonicalPortrait();
  seatedOptions.onPrepare=value=>wave?.progress?.(.66+.31*value);
  await roomIntro.preload(4,sculpture,camera,{...seatedOptions,skipMemories:true});
  renderer.setScissorTest(false);
  canonicalPortrait();activeMode=undefined;
  // Upload the tile grid and draw the exact handoff frame under the loader.
  if(loading&&!reduced.matches){
    activeMode='portrait';motion.begin();shadowPrepared=false;
    storyState={phase:'waiting',unfolding:0,orbit:0,finale:0};opening=0;
    draw(joinStart);
    await yieldPaint();
  }
  await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1200))]);
  await wave.finish();
  ready=true;
  if(galleryReady)resumeNavigation();
  const shortcut=new URLSearchParams(location.search).get('memory');
  const at={ouroboros:18250,eraser:26250,past:34250}[shortcut];
  if(Number.isFinite(at)&&!pendingSection){deferredNavigation={to:seatedAt(8+at/1000+2.5),duration:1};loading=false;document.documentElement.removeAttribute('data-opening');requestSway();return;}
  if(pendingSection&&pendingSection!==6){selectSection(pendingSection);pendingSection=undefined;return;}
  requestSway();
}
prepare().catch(error=>{
  renderer.setScissorTest(false);
  console.error(error);
  wave?.fail?.();
});
