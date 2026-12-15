import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {Vector3} from '../vendor/three.module.js';
import {liveHand} from '../src/live-hand.js';
import {createGestures} from '../src/gestures.js';

const bytes=await readFile(new URL('../assets/bust.glb',import.meta.url));
const {scene:figure}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const gestures=createGestures(figure),mirror=liveHand(figure);
const hand=(x,y)=>Array(21).fill({x:1-x,y});
let time=0;
function draw(points){
  for(let j=0;j<20;j++)mirror.sample(points,time+=85);
  gestures.update({unfolding:1,orbit:0,finale:0});
  mirror.apply(1);
  return ['R','L'].map(side=>figure.getObjectByName('wrist'+side).getWorldPosition(new Vector3()));
}
const rest=draw([]);
const low=draw([hand(.28,.7),hand(.72,.7)]);
const high=draw([hand(.72,.26),hand(.28,.26)]);
const apart=draw([hand(.1,.26),hand(.9,.26)]);
for(let i=0;i<2;i++){
  assert.ok(high[i].y>low[i].y+.2);
  assert.ok(Math.abs(apart[i].x)>Math.abs(high[i].x)+.14);
}
assert.deepEqual(draw([]),rest);
const alone=draw([hand(.26,.4)]);
const across=draw([hand(.66,.4)]);
assert.deepEqual(alone[1],rest[1]);
assert.deepEqual(across[1],rest[1]);
assert.ok(across[0].x>alone[0].x);
mirror.reset();
assert.deepEqual(draw([]),rest);
console.log('Tracked wrists lift, separate, cross the centre without switching, and return to rest');
