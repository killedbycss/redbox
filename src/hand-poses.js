import * as T from '../vendor/three.module.js';
import {smooth} from './story.js?v=product-3';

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

// The pane transforms include both the assembly motion and pointer tilt.
// Aim the palm at the near edge and slide up the sides to catch the lid.
export function pullPanes(figure,time,panes,half){
  const map=new Map();
  figure.traverse(node=>{if(node.isBone)map.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
  const phase=(start,end)=>smooth((time-start)/(end-start));
  for(const [side,sign,delay] of [['R',-1,0],['L',1,.19]]){
    const pane=panes[sign<0?0:2],lid=panes[1];
    const raise=phase(.36+delay,2.54+delay);
    const grip=phase(2.35+delay,2.91+delay);
    const slide=phase(5.24+delay,6.44+delay*.35);
    const release=phase(7.49+delay*.4,8.17+delay*.4);
    const drop=phase(7.98+delay,9.15+delay);
    const weight=raise*(1-drop);
    if(!weight)continue;

    // Avoid chasing a pane beyond the shoulder's reach during its entrance.
    const outside=new V(0,0,1).applyQuaternion(pane.quaternion);
    const follow=new Q().setFromUnitVectors(new V(sign,0,0),outside);
    const pad=.374;
    const hand=new V(sign*pad,-.76,.35).applyQuaternion(follow).add(pane.position);
    follow.slerp(new Q(),1-grip*(1-slide));
    const ready=new V(-.15+sign*2.24,1.19,1.32);
    ready.lerp(hand,phase(2.34+delay,2.94+delay));
    const rim=lid.localToWorld(new V(sign*(half+pad),-.33,0));
    rim.y-=.86;
    const arc=Math.sin(Math.PI*slide);
    ready.lerp(rim,slide);
    ready.x+=sign*(.24*arc+.44*release);
    ready.z+=.20*arc+.47*release;
    ready.y-=.68*release;
    const gripStrength=grip*(1-release)*(1-.46*arc);
    const fingers=new V(sign*(.24*(1-grip)-.13*gripStrength+.11*release),1,-.06+.18*arc+.26*release);
    const thumb=new V(-sign*(.42*(1-grip)+.12+.42*release),.04,-1);
    // Keep the elbow outside the silhouette even while reaching overhead.
    fingers.applyQuaternion(follow);
    thumb.applyQuaternion(follow);
    const pole=new V(sign*(.53+.14*slide),-1,.76);
    // Raise the clavicle with the arm instead of forcing all of the
    // overhead reach through the shoulder socket.
    const clavicle=map.get('shoulder01'+side).node;
    const lift=weight*(.12+.18*slide-.22*release);
    const parent=clavicle.parent.getWorldQuaternion(new Q());
    const shrug=new Q().setFromAxisAngle(new V(0,0,1),sign*lift);
    clavicle.quaternion.premultiply(parent.clone().invert().multiply(shrug).multiply(parent));
    clavicle.updateWorldMatrix(false,true);
    reach(map,side,ready,pole,fingers,thumb,weight,.08*gripStrength+.13*release);
    // Tuck the thumb away from the plane as the pads of the fingers land.
    const base=map.get('finger1-1'+side).node;
    base.parent.getWorldQuaternion(parent);
    const tuck=new Q().setFromAxisAngle(up,-sign*.28*gripStrength);
    base.quaternion.premultiply(parent.clone().invert().multiply(tuck).multiply(parent));
  }
  return ()=>{
    for(const {node,q} of map.values())node.quaternion.copy(q);
    figure.updateMatrixWorld(true);
  };
}

export function holdGift(map,center,forward,release){
  const lateral=up.clone().cross(forward).normalize();
  for(const [side,sign] of [['L',1],['R',-1]]){
    // Keep the palms parallel to the walls through the lift. Relax the grip,
    // clear both edges, then draw the elbows back before the hands descend.
    const time=release-(sign<0?.032:0);
    const relax=smooth(time/.2);
    const open=smooth((time-.065)/.29);
    const withdraw=smooth((time-.24)/.44);
    const drop=smooth((time-.42)/.51);
    const rest=pos(map.get('wrist'+side).node);
    const wrist=center.clone().addScaledVector(lateral,sign*(.757+.30*open+.095*withdraw))
      .addScaledVector(forward,-.43-.85*withdraw).addScaledVector(up,-.17+.05*open-.36*withdraw);
    wrist.lerp(rest,drop);
    const pole=lateral.clone().multiplyScalar(sign*(.32+.19*withdraw)).addScaledVector(up,-1);
    const palm=forward.clone().multiplyScalar(1-.88*drop)
      .addScaledVector(up,.085-.37*withdraw-.87*drop).addScaledVector(lateral,-sign*.088*(1-drop));
    const thumb=up.clone().addScaledVector(forward,.74*drop).addScaledVector(lateral,sign*.11*(1-drop));
    reach(map,side,wrist,pole,palm,thumb,1-smooth((time-.65)/.31),.025*(1-relax)+.09*drop);
    // Bring the opposed thumb alongside the index before closing on the face.
    const base=map.get('finger1-1'+side).node;
    const parent=base.parent.getWorldQuaternion(new Q());
    const flatten=new Q().setFromAxisAngle(forward,-sign*.49*(1-drop));
    base.quaternion.premultiply(parent.clone().invert().multiply(flatten).multiply(parent));
    base.updateWorldMatrix(false,true);
  }
}

// Aim the sitter along the line from the eyes to the centre of the gift.
// Split the turn over the neck and head, preserving the model's rest axes.
export function watchGift(map,heading,target,weight){
  const neck=map.get('neck01').node,head=map.get('head').node;
  const eyes=new V(-.105,.209,.45).applyQuaternion(heading).add(pos(head));
  const sight=new V(-.225,0,.974).normalize().applyQuaternion(heading);
  // The eyes take the last part of the downward glance. Avoid folding
  // the chin onto the chest when the visitor is still carrying the gift low.
  const gaze=target.clone().sub(eyes).normalize();
  gaze.y=Math.max(gaze.y,-.355);
  const aim=new Q().setFromUnitVectors(sight,gaze.normalize());
  for(const [node,share] of [[neck,.42],[head,.58]]){
    const parent=node.parent.getWorldQuaternion(new Q());
    const delta=new Q().slerp(aim,weight*share);
    node.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
    node.updateWorldMatrix(false,true);
  }
}
