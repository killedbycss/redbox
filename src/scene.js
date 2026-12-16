import {liveHand} from './live-hand.js';
import {handCamera} from './hand-camera.js?v=night-2';
import {createRoomIntro} from './room-intro.js?v=night-2';
import { smooth } from './story.js?v=room-5';
import {createLandingTimeline} from './landing-timeline.js?v=night-2';
import { createGestures } from './gestures.js';
import { createHeadMotion } from './head-motion.js?v=20';
import { createFacets } from './facets.js?v=portraits-8';
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import {headCenter,boxGeometry,boxWidth,boxHeight} from './head-box.js';
import { createAcrylic, textureClay } from './materials.js?v=portraits-8';
import { createMotion } from './motion.js';
const bustAsset = fetch(new URL('../assets/bust.glb', import.meta.url)).then(response=>{if(!response.ok)throw new Error('Model load failed');return response.arrayBuffer();});

const root = document.querySelector('#experience');
const canvas = document.querySelector('#scene');
let opening = 0;
let galleryRequested=false;
let storyState={phase:'waiting',unfolding:0,orbit:0,finale:0};
let gestures;
const faceAngle = -.227;
const transmittedShadow = {value: 0};
const replay = document.querySelector('#replay');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
let displayedPosition=window.scrollY;
let activeMode;
const scrollTrack=document.createElement('div');
scrollTrack.id='scroll-track';scrollTrack.setAttribute('aria-hidden','true');
scrollTrack.style.height=`${window.innerHeight+timeline.length}px`;
document.body.append(scrollTrack);
history.scrollRestoration='manual';
let loading=true,loadTime=0,auto,arriving=false,touchStart=-Infinity;
const orbitPart=timeline.parts.find(p=>p.name==='orbit');
const finalPart=timeline.parts.find(p=>p.name==='finale');
const seatedAt=seconds=>timeline.anchors[4]+seconds*100;
const atMemory=i=>seatedAt(29+i*8);
const deliveryPart=timeline.parts.find(p=>p.name==='delivery');
const seatedOptions={scrub:true,shortWalk:true};

const wave=document.querySelector('#pixel-wave');
const scene = new THREE.Scene();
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

function portraitLights(){
  const group=new THREE.Group();
  for(const light of scene.children.filter(n=>n.isDirectionalLight||n.isHemisphereLight)){
    const copy=light.clone();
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
const ruby = createAcrylic(backdrop.texture);
const cube = new THREE.Mesh(boxGeometry(), ruby);
cube.position.copy(pivot);
scene.add(cube);
const figureImage = new THREE.WebGLRenderTarget(1, 1, {
  type: backdrop.texture.type, samples: Math.min(4, renderer.capabilities.maxSamples),
});

let eyeHeight = pivot.y;
const openingTips = [];
const facets = createFacets(pivot, cubeSize, cubeHeight, ruby, figureImage.texture, faceAngle);

scene.add(facets.group);
const cubeVertices = cube.geometry.getAttribute('position');
const projected = new THREE.Vector3();
const screenTransform = new THREE.Matrix4();
let sculpture;
let headMotion;
let shadowPrepared = false;

const rows = 5;
let columns = 0;
let pitch;
let overheadDistance;
const tiles = [];
const tileGroup = new THREE.Group();
scene.add(tileGroup);
const tileGeometry = new THREE.PlaneGeometry(1, 1);
const paper = new THREE.MeshBasicMaterial({
  color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false,
});

function profileIcon(color) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 128;
  const context = surface.getContext('2d');
  context.fillStyle = color;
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
const redProfile = new THREE.Mesh(new THREE.PlaneGeometry(.53,.53), whiteProfile);
redProfile.rotation.x = -Math.PI/2;
scene.add(redProfile);

function planGrid(aspect) {
  const next = aspect < .77 ? 3 : aspect < 1.17 ? 5 : aspect < 1.52 ? 7 : 9;
  const compact = next === 3;
  pitch = cubeSize * (compact ? 1.105 : 1.157);
  const fieldWidth = (next - 1) * pitch + cubeSize;
  const fieldHeight = (rows - 1) * pitch + cubeSize;
  const fittedHeight = Math.max(fieldHeight / (compact ? .79 : .93),
    fieldWidth / (aspect * (compact ? .845 : .952)));
  overheadDistance = fittedHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  if (next === columns) return;

  columns = next;
  const middle = (columns - 1) / 2;
  tileGroup.clear();
  tiles.length = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (row === 2 && column === middle) continue;
      const tile = new THREE.Mesh(tileGeometry, paper);
      const icon = new THREE.Mesh(new THREE.PlaneGeometry(.46,.46), blackProfile);
      icon.position.z = .002;
      tile.add(icon);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(pivot.x + (column - middle) * pitch, tileY, pivot.z + (row - 2) * pitch);
      tileGroup.add(tile);
      tiles.push({ tile, diagonal: row + column });
    }
  }
}

const clamp = value => Math.max(0, Math.min(1, value));
const lerp = THREE.MathUtils.lerp;
function ease(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
function inOut(value) {
  const t = clamp(value);
  return t * t * t * (t * (6 * t - 15) + 10);
}

const waveStart = 90;
const waveLength = 1800;
const waveGrow = 245;
const joinStart = waveStart + waveLength + waveGrow + 120;
const joinEnd = joinStart + 670;
const flightStart = joinEnd + 310;
const flightDuration = 2950;
const flightEnd = flightStart + flightDuration;
let frame = 0;
let motionTime = 0;
let ready = false;

const motion = createMotion(canvas, document.querySelector('#tilt'), ()=>{
  if(activeMode==='portrait')requestSway();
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
  const cameraResponse = 1-smooth(storyState.unfolding/.12);
  const elevation = lerp(Math.PI / 2 - .0001, .1914*(1-descent), progress) - .040 * motion.current.y*cameraResponse;
  const azimuth = THREE.MathUtils.lerp(.6252,faceAngle,smooth((storyState.unfolding-.74)/.26)) * progress
    - 2*Math.PI*facets.orbitPosition(storyState.orbit) + .025*motion.current.x*cameraResponse;
  const startRadius = overheadDistance + cubeHeight / 2;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  // Keep the original three-quarter portrait. On narrow screens allow room for both hands.
  let figureRadius = 13;
  for (const tip of openingTips) {
    figureRadius = Math.max(figureRadius,tip.depth+Math.abs(tip.x)/(.90*halfFov*camera.aspect),
      tip.depth-tip.y/(1.12*halfFov));
  }
  const orbitRadius = (13 + Math.max(0,7/camera.aspect-4))*Math.max(1,.78/camera.aspect);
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
  camera.projectionMatrix.elements[9] = -.2624 * progress*(1-descent);
  centerCubeSilhouette();
  if (descent > 0) camera.projectionMatrix.elements[8] *= 1-descent;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function render(glass) {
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
      renderer.setRenderTarget(backdrop);
      renderer.setClearColor(0xffffff, 1);
      renderer.render(scene, camera);
    }
    if (opening > .30) {
      // In the closed ring every lens is inside a band around the eyes.
      // Preserve the exact multisampled projection, shading only that band.
      if(opening===1){
        const h=figureImage.height;
        figureImage.scissor.set(0,Math.floor(.25*h),figureImage.width,Math.ceil(.50*h)+1);
        figureImage.scissorTest=true;
      }
      renderer.setRenderTarget(figureImage);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
      figureImage.scissorTest=false;
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    tileGroup.visible = hasPaper;
    cube.visible = opening === 0;
    facets.draw(storyState,camera,renderer);
  }
  renderer.render(scene, camera);
  root.dataset.phase = storyState.phase;
}

function draw(time) {
  facets.group.visible=false;
  const joined = ease((time - joinStart) / (joinEnd - joinStart));
  const edgeFill = ease((time - joinStart - 235) / (joinEnd - joinStart - 235));
  const channel = Math.round(edgeFill * 255);
  root.style.backgroundColor = `rgb(${channel},${channel},${channel})`;
  const flight = clamp((time - flightStart) / flightDuration);
  const waveStep = waveLength / (columns + rows - 2);
  const reveal = diagonal => ease((time - waveStart - diagonal * waveStep) / waveGrow);

  paper.opacity = 1 - ease((flight - .04) / .38);
  tileGroup.visible = paper.opacity > 0;
  if (tileGroup.visible) {
    for (const { tile, diagonal } of tiles) {
      const growth = reveal(diagonal);
      tile.visible = growth > 0;
      const width = growth * lerp(cubeSize, pitch + .006, joined);
      tile.scale.set(width, width, 1);
    }
  }
  blackProfile.opacity = paper.opacity;
  whiteProfile.opacity = paper.opacity;
  const redGrowth = reveal(2 + (columns - 1) / 2);
  redProfile.visible = paper.opacity > 0 && redGrowth > 0;
  redProfile.position.set(pivot.x,tileY+.003,pivot.z);
  redProfile.scale.setScalar(redGrowth);
  if (sculpture) sculpture.visible = time >= joinEnd;
  cube.visible = redGrowth > 0;
  cube.scale.setScalar(redGrowth);
  // Grow from the top surface to keep the red square on the same plane as its neighbours.
  cube.position.y = tileY - cubeHeight * redGrowth / 2;
  ruby.uniforms.glass.value = ease((flight - .12) / .66);
  if(sculpture && time>=flightStart) updateCharacter(Math.max(0,(time-flightStart)/1000));
  sizeAndCamera(inOut(flight));
  render(ruby.uniforms.glass.value);
}

function context(){
  if(!ready||loading)return '';
  const s=timeline.sample(auto?.to??displayedPosition);
  if(s.name==='unfolding')return 'unfold';
  if(s.name==='delivery'&&s.progress>=.755&&s.progress<.945&&touchStart===-Infinity)return 'box';
  if(s.name==='orbit')return s.progress>.975?'snap':'orbit';
  if(s.name==='finale')return 'snap';
  if(s.name==='seated'){
    if(s.seconds<8)return 'scroll';
    if(s.seconds<21)return 'clap';
    if(s.seconds<52)return 'memory';
  }
  return s.position>=timeline.length?'':'scroll';
}
handCamera(command,()=>{
  touchStart=-Infinity;
  seatedOptions.mirror?.reset();
  requestSway();
},context,(hands,now)=>{
  if(seatedOptions.mirror?.sample(hands,now))requestSway();
});
function go(to,duration=680){
  if(!auto)motionTime=performance.now();
  const end=Math.round(THREE.MathUtils.clamp(to,0,timeline.length));
  auto={from:displayedPosition,to:end,last:performance.now(),elapsed:0,duration:reduced.matches?1:duration};
  requestSway();
}
function seat(){
  arriving=true;
  go(finalPart.end,Math.max(50,(finalPart.end-displayedPosition)*1.5));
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
    if(slot>=7&&dir>0){seat();return true;}
    go(orbitPart.start+THREE.MathUtils.clamp(slot+dir,0,7)*step,760);
    return true;
  }
  if(s.name==='seated'&&s.seconds>=19&&s.seconds<53){
    const index=s.seconds<26.5?(dir>0?-1:0):Math.min(2,Math.floor((s.seconds-26.5)/8));
    go(atMemory((index+dir+3)%3),dir>0&&index<2?1500:1200);
    return true;
  }
  return false;
}
function command(action){
  const stage=context();
  if(!stage||arriving)return false;
  if(action==='spread'&&stage==='unfold'){go(orbitPart.start,1250);return true;}
  if(action==='next'||action==='previous'){
    const handled=horizontal(action==='next'?1:-1);
    if(handled&&auto){
      auto.palm=action==='next'?1:-1;
      if(stage==='memory'&&!reduced.matches)auto.duration=1250;
    }
    return handled;
  }
  if(action==='touch'&&stage==='box'){touchStart=performance.now();go(deliveryPart.end,1700);return true;}
  if(action==='snap'&&['orbit','snap'].includes(stage)){
    if(displayedPosition<orbitPart.end-5){arriving=true;go(orbitPart.end,1050);}
    else seat();
    return true;
  }
  if(action==='clap'&&stage==='clap'){
    go(seatedAt(23),Math.max(1400,(seatedAt(23)-displayedPosition)*2.2));return true;
  }
  if(action!=='up')return false;
  const position=auto?.to??displayedPosition;
  const s=timeline.sample(position);
  if(stage==='snap')seat();
  else if(s.name==='unfolding')go(orbitPart.start,1250);
  else if(stage==='orbit')return horizontal(1);
  else if(s.name==='seated'&&s.seconds<8)go(seatedAt(8),1900);
  else if(stage==="clap")go(position>=seatedAt(19)?seatedAt(23):Math.min(seatedAt(19.3),position+420),900);
  else if(stage==='memory'&&s.seconds<26)go(atMemory(0),1450);
  else if(s.name==='delivery'&&s.progress<.755)go(deliveryPart.start+1540,2100);
  else if(stage==='box')return command('touch');
  else if(s.name==='delivery')go(deliveryPart.end,600);
  else go(Math.min(deliveryPart.start+1540,position+(s.name==='seated'?800:500)),900);
  return true;
}
let lastWheel=-Infinity,wheelX=0,consumed=false;
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||loading)return;
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)*1.15){
    e.preventDefault();
    if(e.timeStamp-lastWheel>160){wheelX=0;consumed=false;}
    lastWheel=e.timeStamp;
    wheelX+=e.deltaX*(e.deltaMode===1?16:1);
    if(!consumed&&Math.abs(wheelX)>32)consumed=horizontal(Math.sign(wheelX));
  }else if(consumed&&e.timeStamp-lastWheel<145&&Math.abs(e.deltaY)<8){
    e.preventDefault();
  }else if(arriving&&e.deltaY>0){
    e.preventDefault();
    if(auto)auto.elapsed+=Math.min(300,e.deltaY*2.8);
  }
  else if(Math.abs(e.deltaY)>2&&e.timeStamp-lastWheel>160){auto=null;arriving=false;}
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
window.addEventListener('touchmove',()=>{auto=null;arriving=false;},{passive:true});
window.addEventListener('scroll',requestSway,{passive:true});
function requestSway(){if(!frame)frame=requestAnimationFrame(animateLanding);}

function updateCharacter(seconds){
  headMotion.update(seconds,!reduced.matches,storyState,motion.current);
  gestures.update(storyState);
  const mirrorWeight=(.31+.69*smooth(storyState.unfolding))*(1-smooth(storyState.finale/.09));
  seatedOptions.mirror?.apply(mirrorWeight);
  if(auto?.palm&&storyState.phase==='orbit'){
    // One restrained, reversible response, independent of tracking jitter.
    const weight=Math.sin(Math.PI*auto.elapsed/auto.duration)**2;
    const side=auto.palm>0?'L':'R';
    sculpture.getObjectByName('upperarm01'+side).rotateX(-.115*weight);
    sculpture.getObjectByName('lowerarm01'+side).rotateX(-.21*weight);
    sculpture.getObjectByName('wrist'+side).rotateZ(.12*weight*auto.palm);
  }
  const takeoffTime=seconds-flightDuration/1000+.65;
  const takeoff=smooth(takeoffTime/1.8);
  const lift=reduced.matches?0:.46*takeoff*(1-smooth(storyState.unfolding/.8));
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
function animateLanding(now){
  frame=0;
  const elapsed=motionTime?Math.max(0,now-motionTime):16;
  const delta=Math.min(250,elapsed);
  motionTime=now;
  if(!ready)return;
  if(wave?.isConnected){
    if(loading&&!reduced.matches&&now-wave.start<joinStart){
      requestSway();return;
    }
    if(loading)loadTime=joinStart;
    wave.done();
  }
  if(loading){
    if(window.scrollY)window.scrollTo({top:0,behavior:'instant'});
    if(!activeMode){canonicalPortrait();activeMode='portrait';motion.begin();}
    loadTime=reduced.matches?flightEnd:Math.min(flightEnd,loadTime+delta);
    storyState={phase:'waiting',unfolding:0,orbit:0,finale:0};opening=0;
    gestures.update(storyState);
    draw(loadTime);
    root.dataset.phase='pixels';
    if(loadTime===flightEnd){
      motion.finish();loading=false;document.documentElement.removeAttribute('data-opening');
      if(pendingSection){selectSection(pendingSection);pendingSection=undefined;}
    }
    requestSway();return;
  }
  const moving=motion.step(delta);
  let target=Math.max(0,Math.min(timeline.length,window.scrollY));
  if(!auto&&!reduced.matches&&displayedPosition>=orbitPart.start&&displayedPosition<=finalPart.start+6&&target>finalPart.start+6&&target<seatedAt(8)){
    seat();
  }
  if(!auto&&!reduced.matches&&displayedPosition>=seatedAt(57)&&displayedPosition<=timeline.anchors[5]+5&&target>timeline.anchors[5]+5&&target<timeline.anchors[5]+700){
    go(timeline.anchors[5]+700,1150);
  }
  // A cold jump can beat the idle warmup. Give the GPU a bounded
  // dissolve while the browser still accepts a newer scroll destination.
  const cold=!reduced.matches&&!roomReady&&(auto?.to??target)>=timeline.anchors[4];
  if(cold){
    coldStart??=now;
    if(now-coldStart<560){
      if(auto)auto.last=now;
      root.classList.add('priming');
      if(!preparingRoom)queueWarmup(4);
      if(kickWarmup)setTimeout(kickWarmup,0);
      requestSway();return;
    }
  }else coldStart=undefined;
  root.classList.remove('priming');
  if(auto){
    auto.elapsed+=Math.max(0,now-auto.last);
    auto.last=now;
    const f=Math.min(1,auto.elapsed/auto.duration);
    displayedPosition=target=lerp(auto.from,auto.to,arriving&&auto.to===seatedAt(8)?f:smooth(f));
    window.scrollTo({top:target,behavior:'instant'});
    if(f>=1){
      auto=null;
      if(arriving&&target===orbitPart.end)seat();
      else if(arriving&&target===finalPart.end)go(seatedAt(8),7200);
      else arriving=false;
    }
  }else{
    displayedPosition=reduced.matches||Math.abs(target-displayedPosition)>950?target:lerp(displayedPosition,target,1-Math.exp(-delta/110));
    if(Math.abs(target-displayedPosition)<.15)displayedPosition=target;
  }
  const state=timeline.sample(displayedPosition);
  if(state.name!=='delivery'||state.progress<.42)touchStart=-Infinity;
  if(state.section!==selectedSection)markSection(state.section);
  if(!preparingRoom)queueWarmup(state.section);
  root.classList.add('finished');
  replay.disabled=false;

  if(state.mode!==activeMode){
    if(state.mode==='seated'){
      figureImage.dispose();
      backdrop.dispose();
    }
    canonicalPortrait();
    activeMode=state.mode;
    if(activeMode==='intro')roomIntro.begin(camera);
    motion.finish();
  }
  if(state.mode==='portrait'){
    if(sculpture.parent!==scene)scene.add(sculpture);
    root.style.backgroundColor='#fff';
    storyState=state.story;opening=storyState.unfolding;
    ruby.uniforms.glass.value=1;
    tileGroup.visible=redProfile.visible=false;
    cube.scale.setScalar(1);cube.visible=opening===0;sculpture.visible=true;
    if(!galleryRequested){
      galleryRequested=true;
      requestAnimationFrame(()=>facets.preload(()=>{if(activeMode==="portrait"&&opening>0)requestSway();}));
    }
    updateCharacter(flightDuration/1000+(displayedPosition-timeline.anchors[2])/600);
    renderer.shadowMap.needsUpdate=true;sizeAndCamera(1);render(1);
    motion.setCameraEnabled(state.position<1);
  }else if(state.mode==='intro'){
    root.style.backgroundColor='#fff';
    roomIntro.render(state.introTime,sculpture,camera.aspect,motion.current);
  }else{
    root.style.backgroundColor='#000';motion.setCameraEnabled(false);
    roomIntro.showSeated((state.seconds-8)*1000,sculpture,camera,root.clientWidth/root.clientHeight,state.route,state.release,seatedOptions);
  }
  root.dataset.phase=state.name;root.dataset.section=String(state.section);
  root.dataset.scrollProgress=(displayedPosition/timeline.length).toFixed(4);
  if(auto||displayedPosition!==target||(moving&&state.mode==='portrait'))requestSway();
  else window.redboxPerf?.idle?.();
}
const previousLoad=THREE.DefaultLoadingManager.onLoad;
THREE.DefaultLoadingManager.onLoad=(...args)=>{previousLoad?.(...args);requestSway();};


function resize() {
  scrollTrack.style.height=`${window.innerHeight+timeline.length}px`;
  const width = root.clientWidth;
  const height = root.clientHeight;
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  planGrid(camera.aspect);
  renderer.setSize(width, height, false);
  const resolution = renderer.getDrawingBufferSize(ruby.uniforms.resolution.value);
  figureImage.setSize(resolution.x, resolution.y);
  backdrop.setSize(Math.max(1, Math.round(resolution.x * .72)), Math.max(1, Math.round(resolution.y * .72)));
  if(ready){
    if(activeMode==='intro'||activeMode==='seated')roomIntro.reframe(camera);
    requestSway();
  }
}
window.addEventListener('resize', resize);
resize();
replay.addEventListener('click',()=>selectSection(1));
reduced.addEventListener('change',requestSway);

let preparingRoom,coldStart,roomReady=false,kickWarmup;
function queueWarmup(active){
  if(active<2||preparingRoom)return;
  // Leave the first portrait frame and the loading wave free of set construction.
  const prepare=kickWarmup=()=>{
    if(kickWarmup!==prepare)return;
    kickWarmup=undefined;
    if(loading){preparingRoom=null;return;}
    preparingRoom=roomIntro.preload(4).then(()=>{roomReady=true;}).catch(error=>{
      preparingRoom=null;console.warn('Room preparation failed',error);
    });
  };
  preparingRoom=true;
  if(window.requestIdleCallback)requestIdleCallback(prepare,{timeout:1100});
  else setTimeout(prepare,150);
}

const routeNav=document.createElement('nav');routeNav.id='route-nav';routeNav.setAttribute('aria-label','Разделы истории');root.append(routeNav);
const sectionNames=['Загрузка','Грани в круг','После щелчка','Комната с креслом','Белая комната'];
function markSection(section){
  selectedSection=section;
  for(const button of routeNav.children)
    button.setAttribute('aria-current',Number(button.dataset.section)===section?'step':'false');
}
function selectSection(section){
  const at=timeline.anchors[section];
  if(at===null||at===undefined)return;
  if(!ready){pendingSection=section;return;}
  root.classList.remove('priming');
  coldStart=undefined;
  arriving=false;auto=null;loading=section===1;loadTime=0;touchStart=-Infinity;
  document.documentElement.toggleAttribute('data-opening',loading);
  activeMode=undefined;displayedPosition=at;
  window.scrollTo({top:at,behavior:'instant'});
  if(section===1){
    root.dataset.section='1';
    markSection(1);root.classList.remove('finished');replay.disabled=true;
  }
  if(section===4){arriving=true;go(seatedAt(8),7200);}
  requestSway();
}
sectionNames.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=String(i+1);b.disabled=i===2&&!ROOM_INTRO_ENABLED;b.title=`${i+1} — ${name}${b.disabled?' (временно отключена)':''}`;b.setAttribute('aria-label',b.title);b.dataset.section=i+1;b.addEventListener('click',()=>selectSection(i+1));routeNav.append(b);});
window.addEventListener('keydown',e=>{
  if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End','Escape'].includes(e.key)){
    arriving=false;auto=null;
  }
  if(/^[1-5]$/.test(e.key)&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();selectSection(Number(e.key));}});

markSection(1);
requestSway();
const bytes = await bustAsset;
new GLTFLoader().parse(bytes, '', ({ scene: bust }) => {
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
  headMotion = createHeadMotion(sculpture);
  gestures = createGestures(sculpture);
  seatedOptions.gestures=gestures;
  seatedOptions.mirror=liveHand(sculpture);
  textureClay(sculpture, transmittedShadow, cube.position);
  scene.add(sculpture);
  ready = true;
  const shortcut=new URLSearchParams(location.search).get('memory');
  const at={ouroboros:18250,eraser:26250,past:34250}[shortcut];
  if(Number.isFinite(at)&&!pendingSection){loading=false;document.documentElement.removeAttribute('data-opening');displayedPosition=seatedAt(8+at/1000+2.5);window.scrollTo({top:displayedPosition,behavior:'instant'});requestSway();return;}
  if(pendingSection){selectSection(pendingSection);pendingSection=undefined;return;}
  requestSway();
}, error => console.error('Unable to load the bust geometry', error));
