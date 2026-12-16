import assert from 'node:assert/strict';
import {createLandingTimeline} from '../src/landing-timeline.js';
const t=createLandingTimeline();
assert.equal(t.anchors[3],null);
assert.equal(t.sample(-100).position,0);
assert.equal(t.sample(Infinity).position,t.length);
assert.equal(t.sample(t.anchors[2]).name,'unfolding');
assert.equal(t.sample(t.anchors[4]).name,'seated');
assert.equal(t.sample(t.anchors[5]).name,'road');
assert.ok(Math.abs(t.sample(t.length).route-1.9)<1e-10);
assert.equal(t.sample(t.length).release,1);
let route=0;
for(let p=0;p<=t.length;p+=13){
 const s=t.sample(p);
 assert.notEqual(s.section,3);
 assert.ok(s.progress>=0&&s.progress<=1);
 if(s.mode==='seated'){assert.ok(s.route>=route);route=s.route;}
 assert.deepEqual(t.sample(p),s); // Sampling never advances a clock or retains history.
}
for(const part of t.parts){
 const middle=(part.start+part.end)/2;
 const before=t.sample(middle);
 t.sample(t.length);t.sample(0);
 assert.deepEqual(t.sample(middle),before);
}
const restored=createLandingTimeline(true);
assert.equal(restored.sample(restored.anchors[3]).section,3);
assert.equal(restored.sample(restored.anchors[4]).section,4);
console.log('Timeline boundaries, reverse sampling, route continuity and archived scene: OK');
assert.equal(t.parts.some(p=>p.name==='pixels'),false);
assert.equal(t.sample(t.anchors[4]).seconds,0);
assert.ok(Math.abs(t.sample(t.anchors[4]-1e-4).story.finale-.42)<1e-5);
for(const sec of [4,8,19.3,29,37,45,53,61]){
  assert.ok(Math.abs(t.sample(t.anchors[4]+sec*100).seconds-sec)<1e-6);
}
console.log('Automatic opening, snap continuity and seated anchors OK');
const delivery=t.parts.find(part=>part.name==='delivery');
const offer=f=>t.sample(delivery.start+(delivery.end-delivery.start)*f);
assert.equal(offer(.42).release,0);
assert.equal(offer(.60).release,1);
assert.equal(offer(.755).release,1);
assert.equal(offer(.79).release,1);
console.log('Visitor release finishes before the frontal view and the second grip');
