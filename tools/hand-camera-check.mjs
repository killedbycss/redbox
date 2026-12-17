import assert from 'node:assert/strict';
import {palmInput,palmDrive} from '../src/palm-input.js';

function palm(x,y=.5){
  const p=Array.from({length:21},()=>({x:1-x,y}));
  p[0].y+=.085;
  for(let i=0;i<4;i++){
    for(let j=0;j<4;j++){
      const point=p[5+4*i+j];
      point.x+=(i-1.5)*.034;
      point.y-=j*.054;
    }
  }
  p[4].x+=.135;
  return p;
}

function horizontal(x,y,flick=0){
  const points=palm(x,y);
  return points.map((p,i)=>({x:1-x+(p.y-y)*.75,y:y-(p.x-(1-x))*4/3+([8,12,16,20].includes(i)?flick:0)}));
}
for(const [stage,expected,hands] of [
  ['scroll',undefined,[[horizontal(.5,.7)],[horizontal(.5,.6)],[horizontal(.5,.48)]]],
  ['scroll',undefined,[[horizontal(.5,.5)],[horizontal(.5,.5,.085)]]],
  ['scroll',undefined,[[palm(.5,.7)],[palm(.5,.48)]]],
  ['scroll',undefined,[[horizontal(.5,.5)],[horizontal(.5,.64)]]],
  ['orbit',undefined,[[horizontal(.7,.5)],[horizontal(.46,.5)]]],
  ['clap','clap',[[palm(.2),palm(.8)],[palm(.34),palm(.66)],[palm(.48)]]],
  ['clap',undefined,[[palm(.2),palm(.8)],[palm(.32),palm(.91)],[palm(.82)]]],
  ['orbit',undefined,[[palm(.7)],[palm(.6)],[palm(.53)]]],
  ['memory',undefined,[[palm(.2)],[palm(.29)],[palm(.42)]]],
  ['clap','clap',[[palm(.2),palm(.8)],[palm(.4),palm(.6)],[palm(.45),palm(.54)]]],
  ['box','touch',Array.from({length:5},()=>[palm(.25),palm(.75)])],
  ['scroll',undefined,[[palm(.5,.67)],[],[palm(.5,.4)]]],
  ['scroll',undefined,Array.from({length:15},(_,i)=>[palm(.5,.54+i*.002)])]
]){
  const recognize=palmInput();
  const events=hands.map((frame,i)=>recognize(frame,100*i,stage)).filter(Boolean);
  assert.deepEqual(events,expected?[expected]:[]);
}
const snap=palmInput(),prep=palm(.5),release=palm(.5);
prep[4]={...prep[12]};
release[12]={...release[0]};
assert.equal(snap([prep],0,'snap'),undefined);
assert.equal(snap([release],110,'snap'),'snap');
assert.equal(snap([prep],200,'snap'),undefined);
assert.equal(snap([release],300,'snap'),undefined);
console.log('Palm, direction, snap, clap, touch, idle, loss and cooldown OK');

const spread=palmInput();
assert.equal(spread([palm(.36),palm(.64)],0,'unfold'),undefined);
assert.equal(spread([palm(.78),palm(.23)],100,'unfold'),'spread');
const still=palmInput();
for(let t=0;t<2000;t+=100)assert.equal(still([palm(.27),palm(.75)],t,'unfold'),undefined);
const doorway=palmInput();
assert.equal(doorway([palm(.36),palm(.64)],0,'screen-spread'),undefined);
assert.equal(doorway([palm(.22),palm(.78)],110,'screen-spread'),'spread');
console.log('Two-hand spread, reversed detection order, stationary palms and idle pair OK');
for(const contact of [[palm(.46),palm(.54)],[palm(.50)]]){
  const clap=palmInput();
  assert.equal(clap([palm(.16),palm(.84)],100,'clap'),undefined);
  if(contact.length===1){assert.equal(clap(contact,615,'clap'),undefined);assert.equal(clap(contact,700,'clap'),'clap');}
  else assert.equal(clap(contact,615,'clap'),'clap');
}
console.log('Delayed clap and occlusion OK');
const lost=palmInput();
lost([palm(.16),palm(.84)],100,'clap');
assert.equal(lost([palm(.5)],615,'clap'),undefined,'A single occluded frame is not a clap');
assert.equal(lost([],700,'clap'),undefined);
assert.equal(lost([palm(.5)],800,'clap'),undefined,'A missing observation resets occlusion confirmation');
const swapped=palmInput(),other=palm(.9);
other[12]={...other[0]};
assert.equal(swapped([prep],0,'snap'),undefined);
assert.equal(swapped([other],110,'snap'),undefined,'A different hand cannot release the prepared snap');
const invalid=palmInput();
assert.equal(invalid([[{x:NaN,y:0}]],0,'scroll'),undefined);

const rebound=palmInput();
for(const [t,pair] of [[0,[palm(.22),palm(.78)]],[70,[palm(.37),palm(.63)]],[130,[]]])
  assert.equal(rebound(pair,t,'clap'),undefined);
assert.equal(rebound([palm(.27),palm(.73)],225,'clap'),'clap');

const drive=palmDrive(),open=palm(.5),fist=palm(.5);
for(const tip of [8,12,16,20])fist[tip]={...fist[0]};
assert.equal(drive([open],0),0);
assert.equal(drive([open],155),1);
assert.equal(drive([fist],200),0);
for(let t=300;t<1000;t+=100)assert.equal(drive([fist],t),t<340?0:-1);
assert.equal(drive([fist],1000),-1);
assert.equal(drive([],1040),0);
assert.equal(drive([fist],1100),0);
assert.equal(drive([fist],2000),0);
assert.equal(drive([open,fist],2100),0);
assert.equal(drive([open,open],2200),0);
assert.equal(drive([open,open],2360),1);
console.log('Hold, brake, reverse, tracking loss and mixed hands OK');

// A foreshortened open hand, followed by one uncertain tracking sample.
const tilted=palm(.5),uncertain=palm(.5);
for(const tip of [8,12,16,20]){
  tilted[tip].y=tilted[tip-2].y-.019;
  uncertain[tip].y=uncertain[tip-2].y+.01;
}
uncertain[8]=open[8];
const forward=palmDrive();
assert.equal(forward([tilted],0),0);
assert.equal(forward([tilted],105),1);
assert.equal(forward([uncertain],170),1);
assert.equal(forward([uncertain],240),0);
assert.equal(forward([],260),0);
const shortClap=palmInput();
assert.equal(shortClap([palm(.43),palm(.57)],0,'clap'),undefined);
assert.equal(shortClap([palm(.46),palm(.54)],85,'clap'),'clap');
console.log('Tilted hand, brief ambiguity and compact clap OK');
