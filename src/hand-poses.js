import * as T from '../vendor/three.module.js';
import {smooth} from './story.js';

const V=T.Vector3,Q=T.Quaternion;
const pos=bone=>bone.getWorldPosition(new V());
const up=new V(0,1,0);

function frame(forward,thumb){
  const x=forward.clone().normalize(),z=x.clone().cross(thumb).normalize();
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,z.clone().cross(x),z));
}

// Solve in world space. An explicit elbow pole and thumb direction prevent
// the wrist rolling through a half turn when the hand crosses the chest.
export function reach(map,side,target,pole,fingers,thumb,weight,curl=0){
  if(weight<=0)return;
  const joint=name=>map.get(name+side).node;
  const shoulder=joint('upperarm01'),elbow=joint('lowerarm01'),wrist=joint('wrist');
  const start=pos(shoulder),a=start.distanceTo(pos(elbow)),b=pos(elbow).distanceTo(pos(wrist));
  const axis=target.clone().sub(start),d=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.01,a+b-.025);
  axis.normalize();
  const run=(a*a-b*b+d*d)/(2*d);
  const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
  const upper=axis.clone().multiplyScalar(run).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-run*run)));
  const saved=[shoulder,elbow,wrist].map(b=>b.quaternion.clone());
  function turn(bone,delta){
    const current=bone.getWorldQuaternion(new Q());
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new Q()).invert())
      .multiply(delta).multiply(current);
    bone.updateWorldMatrix(false,true);
  }
  function point(bone,child,dir){
    turn(bone,new Q().setFromUnitVectors(pos(child).sub(pos(bone)).normalize(),dir.normalize()));
  }
  point(shoulder,elbow,upper);
  point(elbow,wrist,target.clone().sub(pos(elbow)));
  const index=pos(joint('finger2-1')),little=pos(joint('finger5-1'));
  const palm=frame(index.clone().lerp(little,.5).sub(pos(wrist)),index.sub(little));
  turn(wrist,frame(fingers,thumb).multiply(palm.invert()));
  [shoulder,elbow,wrist].forEach((bone,i)=>bone.quaternion.slerp(saved[i],1-weight));
  shoulder.updateWorldMatrix(false,true);
  if(curl){
    const across=pos(joint('finger2-1')).sub(pos(joint('finger5-1'))).normalize();
    for(let i=2;i<=5;i++)for(let j=1;j<=2;j++)
      turn(joint('finger'+i+'-'+j),new Q().setFromAxisAngle(across,(side==='L'?-1:1)*curl*weight*(.62+.12*i)));
  }
}

// The hero draws the lateral panes in first, then catches the lid with both hands.
export function pullPanes(figure,time,aspect){
  const map=new Map();
  figure.traverse(node=>{if(node.isBone)map.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
  const unfold=smooth((time-.3)/1.6);
  const gather=smooth((time-3.16)/2.6);
  const high=smooth((time-5.18)/1.05);
  const lower=smooth((time-6.16)/1.23);
  const settle=1-smooth((time-7.16)/1.7);
  const spread=T.MathUtils.clamp(aspect*1.92,1.26,2.17);
  for(const [side,sign] of [['L',1],['R',-1]]){
    const draw=smooth((time-2.88-(sign===1?.31:0))/2.58);
    const x=spread+.25*Math.sin(Math.PI*unfold)-(spread-.91)*draw+.22*high-.24*lower;
    const y=1.43+.41*draw+.92*high-.77*lower+.09*sign*Math.sin(Math.PI*gather);
    const target=new V(-.23+sign*x,y,.84-.47*draw+.22*high);
    const direction=new V(sign*(.53-.8*draw),1,.08+.29*draw);
    reach(map,side,target,new V(sign*.62,-1,.31),direction,new V(-sign*.89,.12,-.56),
      unfold*settle,.24*Math.sin(Math.PI*draw)+.14*lower);
  }
  return ()=>{
    for(const {node,q} of map.values())node.quaternion.copy(q);
    figure.updateMatrixWorld(true);
  };
}

export function holdGift(map,center,forward,release){
  const lateral=pos(map.get('upperarm01L').node).sub(pos(map.get('upperarm01R').node)).setY(0).normalize();
  for(const [side,sign] of [['L',1],['R',-1]]){
    const open=smooth(release/.39),withdraw=smooth((release-.24)/.69);
    const wrist=center.clone().addScaledVector(lateral,sign*(.67+.25*open+.24*withdraw))
      .addScaledVector(forward,-.45-.64*withdraw).addScaledVector(up,-.15-.36*withdraw);
    const pole=lateral.clone().multiplyScalar(.44*sign).addScaledVector(up,-1);
    const palm=forward.clone().addScaledVector(up,.16-.72*withdraw).addScaledVector(lateral,sign*.09*open);
    reach(map,side,wrist,pole,palm,up,1-smooth((release-.46)/.54),.08*(1-open));
  }
}
