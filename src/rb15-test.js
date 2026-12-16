import {createRoomIntro} from './room-intro.js?v=product-3';
import { createStory, smooth } from './story.js?v=product-3';
import { createGestures } from './gestures.js?v=product-3';
import { createHeadMotion } from './head-motion.js?v=product-3';
import { createFacets } from './facets.js?v=product-3';
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import {headCenter,boxGeometry,boxWidth,boxHeight} from './head-box.js?v=product-3';
import { createAcrylic, textureClay } from './materials.js?v=product-3';
import { createMotion } from './motion.js?v=product-3';
const bustAsset = fetch(new URL('../assets/bust.glb', import.meta.url)).then(response=>{if(!response.ok)throw new Error('Model load failed');return response.arrayBuffer();});

const root = document.querySelector('#experience');
const canvas = document.querySelector('#scene');
let opening = 0;
let galleryRequested=false;
const story = createStory();
let storyState = story.step(0,false);
let gestures;
const faceAngle = -.227;
let finaleCover = 1;
const transmittedShadow = {value: 0};
const replay = document.querySelector('#replay');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer:true,canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

// Temporary scene isolation. Set false to restore the full sequence.
const ROOM_ONLY = false;
// Temporary direct entry; the complete route is preserved below.
let SEATED_ONLY = false;
let selectedSection=1;
let screenRoute=0,screenRouteTarget=0,screenRouteTime=0;
let deliveryAnimation;
const DELIVERY_TRIGGER=1;
const DELIVERY_END=1.60;
const DELIVERY_DURATION=14500;
const HAND_RELEASE_DELAY=7600;
const HAND_RELEASE_DURATION=6200;
const SCROLL_DISTANCE=18000;
const SCROLL_LEAD=.10;

let introStart;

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
const roomIntro=createRoomIntro(renderer,portraitLights);
const pivot = headCenter.clone();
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
let portraitStart = 0;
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
let animationStart = 0;
let frame = 0;
let motionTime = 0;
let lastTime = 0;
let ready = false;

const motion = createMotion(canvas, document.querySelector('#tilt'), requestSway);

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
  // Scale a face-on rectangle until every screen corner lies behind it.
  const finalDistance = radius-2.34;
  const screenHeight = 2*finalDistance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  finaleCover = 1.2*Math.max(screenHeight/cubeHeight,screenHeight*camera.aspect/cubeSize);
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
    renderer.setRenderTarget(backdrop);
    renderer.setClearColor(0xffffff, 1);
    renderer.render(scene, camera);
    if (opening > .30) {
      // Render the entire figure with the main camera and projection.
      renderer.setRenderTarget(figureImage);
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    tileGroup.visible = hasPaper;
    cube.visible = opening === 0;
    facets.draw(storyState,camera,renderer);
  }
  if(storyState.phase === 'complete') {
    root.style.backgroundColor = '#000';
  }
  renderer.render(scene, camera);
  root.dataset.phase = storyState.phase;
}

function draw(time) {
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

function scrub(delta) {
  if(SEATED_ONLY && ready){
    if(performance.now()-introStart<50000)return;
    // Once the camera move starts, its clock also drives the release of the box.
    if(deliveryAnimation)return;
    const requested=screenRouteTarget+delta/SCROLL_DISTANCE;
    // Bound trackpad inertia so a flick cannot queue several scenes ahead.
    screenRouteTarget=THREE.MathUtils.clamp(requested,Math.max(0,screenRoute-SCROLL_LEAD),Math.min(DELIVERY_TRIGGER,screenRoute+SCROLL_LEAD));
    return;
  }
  if (!ready || lastTime !== flightEnd) return;
  story.scroll(delta,performance.now());
  requestSway();
}
canvas.addEventListener('wheel', event => {
  if (event.ctrlKey || (!SEATED_ONLY && lastTime !== flightEnd)) return;
  event.preventDefault();
  scrub(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1));
}, {passive:false});
let touchY;
canvas.addEventListener('touchstart', event => { touchY = event.touches[0].clientY; }, {passive:true});
canvas.addEventListener('touchmove', event => {
  if (event.touches.length !== 1) return;
  const y = event.touches[0].clientY;
  scrub((touchY-y)*2);
  touchY = y;
}, {passive:true});
window.addEventListener('keydown', event => {
  const step = {ArrowDown:80, ArrowUp:-80, PageDown:500, PageUp:-500}[event.key];
  if (step && lastTime === flightEnd) { event.preventDefault(); scrub(step); }
});

function requestSway() {
  if (!frame && lastTime === flightEnd) {
    motionTime = performance.now();
    frame = requestAnimationFrame(sway);
  }
}

function updateCharacter(seconds) {
  headMotion.update(seconds,!reduced.matches,storyState,motion.current);
  gestures.update(storyState);
  const takeoffLead = .65;
  const takeoffTime = seconds - flightDuration / 1000 + takeoffLead;
  const takeoff = smooth(takeoffTime / 1.8);
  const lift = reduced.matches ? 0 : .46 * takeoff * (1 - smooth(storyState.unfolding / .8));
  sculpture.position.y=lift;
  cube.position.y=pivot.y+lift;
  facets.group.position.y=pivot.y+lift;
}

function sway(now) {
  const elapsed = now - motionTime;
  const moving = motion.step(elapsed);
  storyState = story.step(now,reduced.matches);
  if(storyState.phase==='complete') {
    if(introStart===undefined) {
      markSection(3);
      roomIntro.begin(camera);
      headMotion.update(0,false);
      gestures.update(storyState);
      introStart=now;
    }
    motionTime=now;
    motion.setCameraEnabled(true);
    if(now-introStart>=19500){SEATED_ONLY=true;markSection(4);introStart=now-(now-introStart-19500);frame=requestAnimationFrame(tick);return;}
    roomIntro.render(Math.min(now-introStart,roomIntro.duration),sculpture,root.clientWidth/root.clientHeight,motion.current);
    replay.disabled=false;
    frame=requestAnimationFrame(sway);
    return;
  }
  if(selectedSection===1 && storyState.phase==='unfolding')markSection(2);
  if(storyState.phase==='unfolding' && !galleryRequested) {
    galleryRequested=true;
    facets.preload().then(()=>{
      if(reduced.matches && storyState.phase==='orbit' && !frame)render(1);
    });
  }
  opening = storyState.unfolding;
  motion.setCameraEnabled(storyState.phase==='waiting');
  motionTime = now;
  updateCharacter(Math.max(0,(now-portraitStart)/1000));
  renderer.shadowMap.needsUpdate = true;
  sizeAndCamera(1);
  render(1);
  const active = !reduced.matches || moving || ['unfolding','finale'].includes(storyState.phase);
  frame = active ? requestAnimationFrame(sway) : 0;
}

function finish() {
  frame = 0;
  root.classList.add('finished');
  replay.disabled = reduced.matches;
  motion.finish();
  story.reset(performance.now());
  if (!reduced.matches) requestSway();
}

function tick(now) {
  if(SEATED_ONLY){
    if(ready){
      introStart ??= now;
      if(screenRoute>=.66 && selectedSection!==5)markSection(5);
      // Loading a texture, compiling a shader or returning from a hidden
      // tab must not advance past the action before it has been displayed.
      if(screenRouteTime){
        const missed=Math.max(0,now-screenRouteTime-100);
        introStart+=missed;
        if(deliveryAnimation)deliveryAnimation.start+=missed;
      }
      const routeDelta=screenRouteTime?Math.min(now-screenRouteTime,50):16;
      screenRouteTime=now;
      if(!deliveryAnimation){
        const easedStep=(screenRouteTarget-screenRoute)*(1-Math.exp(-routeDelta/500));
        const maxSpeed=THREE.MathUtils.lerp(.035,.058,smooth((screenRoute-.14)/.08));
        const maxStep=maxSpeed*routeDelta/1000;
        screenRoute+=THREE.MathUtils.clamp(easedStep,-maxStep,maxStep);
        if(Math.abs(screenRouteTarget-screenRoute)<.0001)screenRoute=screenRouteTarget;
        if(screenRouteTarget>=DELIVERY_TRIGGER && screenRoute>=DELIVERY_TRIGGER-.001){
          deliveryAnimation={start:now,from:screenRoute};
        }
      }
      if(deliveryAnimation){
        const progress=Math.min(1,(now-deliveryAnimation.start)/DELIVERY_DURATION);
        screenRoute=THREE.MathUtils.lerp(deliveryAnimation.from,DELIVERY_END,progress);
        screenRouteTarget=screenRoute;
      }
      const release=deliveryAnimation?THREE.MathUtils.clamp((now-deliveryAnimation.start-HAND_RELEASE_DELAY)/HAND_RELEASE_DURATION,0,1):0;
      roomIntro.showSeated(now-introStart,sculpture,camera,root.clientWidth/root.clientHeight,screenRoute,release);
      replay.disabled=false;
    }
    frame=requestAnimationFrame(tick);
    return;
  }
  if(ROOM_ONLY) {
    if(ready) {
      introStart ??= now;
      gestures?.update({unfolding:1,finale:0});
      roomIntro.render(Math.min(now-introStart,roomIntro.duration),sculpture,root.clientWidth/root.clientHeight);
      replay.disabled=false;
    }
    frame=requestAnimationFrame(tick);
    return;
  }
  // Hold on the assembled grid if the figure is still being prepared.
  const elapsed = now-animationStart;
  if (!ready && elapsed>joinEnd) animationStart = now-joinEnd;
  portraitStart = animationStart+flightStart;
  lastTime = Math.min(now-animationStart,flightEnd);
  draw(lastTime);
  if (lastTime < flightEnd) frame = requestAnimationFrame(tick);
  else finish();
}

function play() {
  SEATED_ONLY=false;selectedSection=1;
  screenRoute=screenRouteTarget=0;screenRouteTime=0;deliveryAnimation=undefined;
  if(sculpture) roomIntro.reset(sculpture);
  introStart=undefined;
  if (sculpture) sculpture.position.y=0;
  facets.group.position.y=pivot.y;
  if (headMotion) headMotion.update(0,false);
  story.reset(performance.now());
  storyState = story.step(performance.now(),reduced.matches);
  opening = 0;
  gestures?.update(storyState);
  facets.group.visible = false;
  if (frame) cancelAnimationFrame(frame);
  root.classList.remove('finished');
  replay.disabled = true;
  motion.begin();
  if (ROOM_ONLY || SEATED_ONLY) {
    lastTime=0;
    frame=requestAnimationFrame(tick);
    return;
  }
  if (ready && reduced.matches) {
    portraitStart=performance.now();
    lastTime = flightEnd;
    draw(lastTime);
    finish();
    return;
  }
  animationStart = performance.now();
  portraitStart=animationStart+flightStart;
  lastTime = 0;
  draw(lastTime);
  frame = requestAnimationFrame(tick);
}

function resize() {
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
  if (ready && !ROOM_ONLY && !SEATED_ONLY) {
    if(lastTime===flightEnd) {
      sizeAndCamera(1);
      if(selectedSection===3)roomIntro.reframe(camera);
      else render(1);
    }
    else draw(lastTime);
  }
}
window.addEventListener('resize', resize);
resize();
replay.addEventListener('click',()=>selectSection(1));
reduced.addEventListener('change', () => {
  if (ready && reduced.matches) play();
  if (!reduced.matches && lastTime === flightEnd) replay.disabled = false;
});

let warmRevision=0;
const warmCache=new Map();
function queueWarmup(active){
 const revision=++warmRevision;
 const order=[active,active+1,active-1,...[1,2,3,4,5].sort((a,b)=>Math.abs(a-active)-Math.abs(b-active))].filter((n,i,a)=>n>=1&&n<=5&&a.indexOf(n)===i);
 (async()=>{for(const section of order){await new Promise(resolve=>(globalThis.requestIdleCallback??(fn=>setTimeout(fn,80)))(resolve,{timeout:1500}));if(revision!==warmRevision)return;const key=section<=3?'portrait':section;if(!warmCache.has(key))warmCache.set(key,section<=3?renderer.compileAsync(scene,camera):roomIntro.preload(section));try{await warmCache.get(key);}catch(error){warmCache.delete(key);console.warn('Background preparation will retry',error);}}})();
}

const routeNav=document.createElement('nav');routeNav.id='route-nav';routeNav.setAttribute('aria-label','Разделы истории');root.append(routeNav);
const sectionNames=['Загрузка','Грани в круг','После щелчка','Комната с креслом','Белая комната'];
let changeId=0, pendingSection, curtain;
function markSection(section){
  selectedSection=section;
  for(const button of routeNav.children)
    button.setAttribute('aria-current',Number(button.dataset.section)===section?'step':'false');
}
function enterSection(section,offset=0){
  if(frame)cancelAnimationFrame(frame);
  frame=0;
  roomIntro.reset(sculpture);
  SEATED_ONLY=false;
  screenRoute=screenRouteTarget=screenRouteTime=0;
  deliveryAnimation=introStart=undefined;
  markSection(section);
  queueWarmup(section);
  if(section===1){play();return;}
  root.classList.add('finished');
  replay.disabled=false;
  motion.finish();
  const now=performance.now();
  lastTime=flightEnd;
  portraitStart=now-flightDuration;
  tileGroup.visible=redProfile.visible=cube.visible=false;
  sculpture.visible=true;
  sculpture.position.y=0;
  headMotion.update(0,false);
  story.reset(now);
  if(section===2){
    root.style.backgroundColor='#fff';
    story.scroll(1,now);
  }
  else story.complete(now);
  storyState=story.step(now,reduced.matches);
  opening=storyState.unfolding;
  gestures.update(storyState);
  motionTime=now;
  if(section===2){sway(now);return;}
  // Rebuild the end-of-orbit view without drawing a stray opening frame.
  sizeAndCamera(1);
  if(section===3){
    roomIntro.begin(camera);
    introStart=now;
    sway(now);
  }else{
    SEATED_ONLY=true;
    introStart=now-(section===5?53000:offset);
    if(section===5)screenRoute=screenRouteTarget=.68;
    tick(now);
  }
}
async function selectSection(section){
  if(!ready){pendingSection=section;return;}
  const id=++changeId;
  const opacity=getComputedStyle(canvas).opacity;
  curtain?.cancel();
  const fade=(from,to,ms)=>canvas.animate([{opacity:from},{opacity:to}],{
    duration:reduced.matches?0:ms,easing:'ease-in-out',fill:'forwards'
  });
  curtain=fade(opacity,0,440);
  await curtain.finished.catch(()=>{});
  if(id!==changeId)return;
  enterSection(section);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(id!==changeId)return;
  curtain.cancel();
  curtain=fade(0,1,680);
  await curtain.finished.catch(()=>{});
  if(id===changeId)curtain.cancel();
}
sectionNames.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=String(i+1);b.title=`${i+1} — ${name}`;b.setAttribute('aria-label',b.title);b.dataset.section=i+1;b.addEventListener('click',()=>selectSection(i+1));routeNav.append(b);});
window.addEventListener('keydown',e=>{if(/^[1-5]$/.test(e.key)&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();selectSection(Number(e.key));}});

markSection(1);
if (!reduced.matches) play();
const bytes = await bustAsset;
new GLTFLoader().parse(bytes, '', ({ scene: bust }) => {
  sculpture = bust;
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
  textureClay(sculpture, transmittedShadow, cube.position);
  scene.add(sculpture);
  ready=true;
  cancelAnimationFrame(frame);
  frame=0;
  const loaded=new Promise(resolve=>THREE.DefaultLoadingManager.onLoad=resolve);
  let prev=-1;
  function resetRoom(){
    roomIntro.reset(sculpture);
    headMotion.update(0,false);
    sculpture.visible=true;sculpture.position.y=0;
    story.complete(0);storyState=story.step(0,false);gestures.update(storyState);
    sizeAndCamera(1);roomIntro.begin(camera);transmittedShadow.value=0;
  }
  function renderAt(t,d=0){
    if(t<0)roomIntro.render(-t*1000,sculpture,camera.aspect,motion.current);
    else roomIntro.showSeated((t-8)*1000,sculpture,camera,camera.aspect,d,d>1.55?1:undefined)
  }
  camera.aspect=.46;camera.updateProjectionMatrix();resetRoom();renderAt(-3);renderAt(-6.5);
  loaded.then(()=>{
    window.show=async(t,d=0,w=800,h=450)=>{
      if(w/h!==prev||t===0){
        camera.aspect=prev=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(1);renderer.setSize(w,h,false);resetRoom();
      }
      renderAt(t,d);
      return canvas.toDataURL('image/jpeg',.96)
    };
  });
  return;
  const shortcut=new URLSearchParams(location.search).get('memory');
  const at={ouroboros:18250,eraser:26250,past:34250}[shortcut];
  if(Number.isFinite(at)&&!pendingSection){enterSection(4,at);return;}
  if(pendingSection){selectSection(pendingSection);pendingSection=undefined;return;}
  if (reduced.matches || !frame) play();
}, error => console.error('Unable to load the bust geometry', error));
