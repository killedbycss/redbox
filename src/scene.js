import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { createAcrylic, textureClay } from './materials.js';
import { createMotion } from './motion.js';
import bustAsset from '../assets/bust.glb';

const root = document.querySelector('#experience');
const canvas = document.querySelector('#scene');
let fullFigure = false;
const framing = document.querySelector('#framing');
function setFraming(full) {
  fullFigure = full;
  framing.textContent = full ? 'Крупный план' : 'В полный рост';
  framing.setAttribute('aria-pressed', String(full));
}
framing.addEventListener('click', () => {
  setFraming(!fullFigure);
  sizeAndCamera(1);
  render(1);
});
const replay = document.querySelector('#replay');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(20.3, 1, .1, 100);
scene.add(new THREE.HemisphereLight(0xf7eeea, 0x91878a, .98));

function light(color, power, position) {
  const source = new THREE.DirectionalLight(color, power);
  source.position.set(...position);
  scene.add(source);
  return source;
}
const keyLight = light(0xffeee5, 2.48, [-3.5, 5.3, 3.5]);
keyLight.target.position.set(-.1, 1.6, 0);
scene.add(keyLight.target);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
Object.assign(keyLight.shadow.camera, { left: -2.2, right: 2.2, top: 2.3, bottom: -2.4, far: 13 });
keyLight.shadow.camera.updateProjectionMatrix();
keyLight.shadow.intensity = .18;
keyLight.shadow.bias = -.00025;
keyLight.shadow.normalBias = .014;
light(0xf1ecff, .29, [4, 2, 4]);
light(0xffffff, 1.4, [2, 4, -4]);

const pivot = new THREE.Vector3(-.15, 2.706, -.028);
const cubeSize = 1.17;
const cubeHeight = 1.25;
const tileY = pivot.y + cubeHeight / 2;
const innerLight = new THREE.PointLight(0xff301d, 0, .97, 2);
innerLight.position.copy(pivot).add(new THREE.Vector3(.51, .47, .29));
scene.add(innerLight);
const backdrop = new THREE.WebGLRenderTarget(1, 1, {
  type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  samples: 0,
});
const ruby = createAcrylic(backdrop.texture);
const cube = new THREE.Mesh(new RoundedBoxGeometry(cubeSize, cubeHeight, cubeSize, 4, .015), ruby);
cube.position.copy(pivot);
scene.add(cube);
const cubeVertices = cube.geometry.getAttribute('position');
const projected = new THREE.Vector3();
const screenTransform = new THREE.Matrix4();
let sculpture;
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
  const elevation = lerp(Math.PI / 2 - .0001, .1914, progress) - .040 * motion.current.y;
  const azimuth = .6252 * progress + .066 * motion.current.x;
  const startRadius = overheadDistance + cubeHeight / 2;
  const endRadius = (fullFigure ? 34 : 13.0) * Math.max(1, .63 / camera.aspect);
  const radius = startRadius * (endRadius / startRadius) ** progress;
  const horizontal = radius * Math.cos(elevation);
  camera.position.set(
    pivot.x + horizontal * Math.sin(azimuth),
    pivot.y + radius * Math.sin(elevation),
    pivot.z + horizontal * Math.cos(azimuth),
  );
  if (fullFigure) camera.position.y -= 4.9;
  camera.lookAt(pivot.x, lerp(tileY, fullFigure ? pivot.y - 4.9 : pivot.y, progress), pivot.z);
  camera.projectionMatrix.elements[9] = fullFigure ? 0 : -.2624 * progress;
  centerCubeSilhouette();
}

function render(glass) {
  if (sculpture.visible && !shadowPrepared) {
    renderer.shadowMap.needsUpdate = true;
    shadowPrepared = true;
  }
  if (glass > 0) {
    // The acrylic samples the sculpture before the box and white squares are drawn.
    const hasPaper = tileGroup.visible;
    tileGroup.visible = cube.visible = false;
    renderer.setRenderTarget(backdrop);
    renderer.setClearColor(0xffffff, 1);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    tileGroup.visible = hasPaper;
    cube.visible = true;
  }
  renderer.render(scene, camera);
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
  const redGrowth = reveal(2 + (columns - 1) / 2);
  sculpture.visible = time >= joinEnd;
  cube.visible = redGrowth > 0;
  cube.scale.setScalar(redGrowth);
  // Grow from the top surface to keep the red square on the same plane as its neighbours.
  cube.position.y = tileY - cubeHeight * redGrowth / 2;
  ruby.uniforms.glass.value = ease((flight - .12) / .66);
  innerLight.intensity = .026 * ruby.uniforms.glass.value;
  sizeAndCamera(inOut(flight));
  render(ruby.uniforms.glass.value);
}

function requestSway() {
  if (!frame && lastTime === flightEnd) {
    motionTime = performance.now();
    frame = requestAnimationFrame(sway);
  }
}

function sway(now) {
  const moving = motion.step(now - motionTime);
  motionTime = now;
  sizeAndCamera(1);
  render(1);
  frame = moving ? requestAnimationFrame(sway) : 0;
}

function finish() {
  frame = 0;
  root.classList.add('finished');
  replay.disabled = reduced.matches;
  motion.finish();
}

function tick(now) {
  lastTime = Math.min(now - animationStart, flightEnd);
  draw(lastTime);
  if (lastTime < flightEnd) frame = requestAnimationFrame(tick);
  else finish();
}

function play() {
  setFraming(false);
  if (frame) cancelAnimationFrame(frame);
  root.classList.remove('finished');
  replay.disabled = true;
  motion.begin();
  if (reduced.matches) {
    lastTime = flightEnd;
    draw(lastTime);
    finish();
    return;
  }
  animationStart = performance.now();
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
  backdrop.setSize(Math.max(1, Math.round(resolution.x * .72)), Math.max(1, Math.round(resolution.y * .72)));
  if (ready) draw(lastTime);
}
window.addEventListener('resize', resize);
resize();
replay.addEventListener('click', play);
reduced.addEventListener('change', () => {
  if (ready && reduced.matches) play();
  if (!reduced.matches && lastTime === flightEnd) replay.disabled = false;
});

const bytes = bustAsset.buffer.slice(bustAsset.byteOffset, bustAsset.byteOffset + bustAsset.byteLength);
new GLTFLoader().parse(bytes, '', ({ scene: bust }) => {
  sculpture = bust;
  sculpture.traverse(object => {
    if (!object.isMesh) return;
    object.receiveShadow = true;
    object.castShadow = object.name.startsWith('Head') || object.name.startsWith('Bust');
  });
  textureClay(sculpture, ruby.uniforms.glass, pivot);
  scene.add(sculpture);
  ready = true;
  play();
}, error => console.error('Unable to load the bust geometry', error));
