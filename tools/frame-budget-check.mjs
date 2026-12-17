import assert from 'node:assert/strict';
import {budget,frameBudget} from '../src/quality.js';
const control=frameBudget();
for(const [w,h] of [[390,844],[1536,1000],[3840,2160]]){
  assert.ok(w*h*budget.ratio(w,h)**2<=1360001);
}
for(let i=0;i<42;i++)control.observe(i===8?77:16.67);
assert.equal(control.scale,1);
control.observe(800);
for(let i=0;i<90;i++)control.observe(33.33);
assert.ok(control.scale<1);
const minimum=control.scale;
for(let i=0;i<180;i++)control.observe(38);
assert.equal(control.scale,minimum);
const stressed=frameBudget();
for(let i=0;i<42;i++)stressed.observe(i%5?80:184);
assert.equal(stressed.scale,minimum);
for(let i=0;i<480;i++)control.observe(16.67);
assert.equal(control.scale,1);
console.log('Drawing buffer limits, transient stalls, sustained misses and recovery OK');
