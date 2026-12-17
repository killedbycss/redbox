import * as THREE from '../vendor/three.module.js';
import { smooth } from './story.js?v=product-3';
import {reach} from './hand-poses.js?v=product-3';

const vector = (x,y,z) => new THREE.Vector3(x,y,z);
const rotation = () => new THREE.Quaternion();
const radians = THREE.MathUtils.degToRad;

// The first axis follows a limb. The second fixes its roll about that axis.
function frame(along, radial) {
  const x = along.clone().normalize();
  const z = x.clone().cross(radial).normalize();
  const y = z.clone().cross(x);
  return rotation().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}

export function createGestures(figure) {
  figure.updateMatrixWorld(true);
  const bones = new Map();
  figure.traverse(node => {
    if (node.isBone) bones.set(node.name,{
      node, point:node.getWorldPosition(vector()), world:node.getWorldQuaternion(rotation()),
      local:node.quaternion.clone(),
    });
  });
  // The terminal joints have no child. Locate the fingertip on the actual skin
  // so pad contact follows the exported mesh proportions.
  const ends = new Map();
  figure.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const {position,skinIndex,skinWeight} = mesh.geometry.attributes;
    for(let i=0;i<position.count;i++) {
      if(skinWeight.getX(i)<.60) continue;
      const name = mesh.skeleton.bones[skinIndex.getX(i)].name;
      if(!/^finger[1-5]-3[LR]$/.test(name)) continue;
      const last = bones.get(name), previous = bones.get(name.replace('-3','-2'));
      const offset = vector().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).sub(last.point);
      const distance = offset.dot(last.point.clone().sub(previous.point));
      if(!ends.has(name) || distance>ends.get(name).distance) ends.set(name,{distance,offset});
    }
  });
  const tracks = [];
  for (const [suffix,side] of [['L',1],['R',-1]]) {
    const bone = name => bones.get(name+suffix);
    const upper = bone('upperarm01'), lower = bone('lowerarm01'), wrist = bone('wrist');
    const finger = (digit,joint) => bone('finger'+digit+'-'+joint);
    const upperAxis = lower.point.clone().sub(upper.point).normalize();
    const lowerAxis = wrist.point.clone().sub(lower.point).normalize();
    const palmAxis = finger(2,1).point.clone().lerp(finger(5,1).point,.5).sub(wrist.point);
    const radial = finger(2,1).point.clone().sub(finger(5,1).point);
    const palmFrame = frame(palmAxis,radial);
    const armFrame = frame(upperAxis,lowerAxis);
    const elbowFrame = frame(lowerAxis,upperAxis);
    const wristFrame = frame(lowerAxis,radial);
    const joints = [upper,lower,bone('lowerarm02'),wrist];
    for (let digit=1;digit<=5;digit++) {
      for (let segment=1;segment<=3;segment++) joints.push(finger(digit,segment));
    }
    const opening = joints.map(b => b.local.clone());
    function orient(b,delta) {
      b.node.quaternion.copy(b.node.parent.getWorldQuaternion(rotation()).invert())
        .multiply(delta).multiply(b.world);
      b.node.updateWorldMatrix(false,true);
    }
    function authorPose(snapping,release=false) {
      const arm = snapping ? vector(side*.19,-.79,.48) : vector(side*.245,-1,-.10);
      const forearm = snapping ? vector(side*(release ? .09 : .025),.98,.11) : vector(side*.085,-1,.17);
      const fingers = snapping ? vector(side*(release ? .32 : .12),.99,.05) : vector(-side*.035,-1,.10);
      const thumbSide = snapping ? vector(-side*.22,.08,-.97) : vector(-side*.17,.08,1);
      const hand = frame(fingers,thumbSide).multiply(palmFrame.clone().invert());
      const elbow = frame(forearm,arm).multiply(elbowFrame.clone().invert());
      const roll = frame(forearm,thumbSide).multiply(wristFrame.clone().invert());
      const shoulder = rotation().setFromUnitVectors(upperAxis,arm.clone().normalize());
      const flexion = frame(arm,forearm).multiply(armFrame.clone().invert());
      orient(upper,shoulder.slerp(flexion,snapping ? .52 : .12));
      orient(lower,elbow.clone().slerp(roll,.24));
      orient(bone('lowerarm02'),elbow.slerp(roll,.78));
      orient(wrist,hand);

      const along = fingers.normalize();
      const normal = along.clone().cross(thumbSide).normalize().multiplyScalar(side);
      const across = thumbSide.clone().addScaledVector(along,-thumbSide.dot(along)).normalize();
      function aimLink(b,previousDirection,desiredDirection) {
        const swing = rotation().setFromUnitVectors(previousDirection.clone().applyQuaternion(hand).normalize(),
          desiredDirection.clone().normalize());
        orient(b,swing.multiply(hand));
      }
      for(let digit=2;digit<=5;digit++) {
        const angles = snapping ?
          [[18,50,73],release?[68,149,193]:[27,82,140],[61,128,165],[68,134,170]][digit-2] :
          [10+(digit-2)*3,24+(digit-2)*6,37+(digit-2)*7];
        for(let segment=1;segment<=3;segment++) {
          const start = finger(digit,Math.min(segment,2));
          const end = finger(digit,Math.min(segment+1,3));
          const angle = radians(angles[segment-1]);
          const direction = along.clone().multiplyScalar(Math.cos(angle)).addScaledVector(normal,Math.sin(angle))
            .addScaledVector(across,(3.4-digit)*.055);
          const link = finger(digit,segment);
          const axis = segment===3 ? ends.get(link.node.name).offset : end.point.clone().sub(start.point);
          aimLink(link,axis,direction);
        }
      }
      // Oppose the thumb across the palm to meet the pad of the middle finger.
      // Let the middle finger fall away while the thumb stays extended on release.
      if(snapping) {
        const tipBone = finger(3,3);
        const tipOffset = ends.get(tipBone.node.name).offset.clone()
          .applyQuaternion(tipBone.world.clone().invert());
        const contact = release ? wrist.node.localToWorld(thumbContact.clone()) :
          tipOffset.applyMatrix4(tipBone.node.matrixWorld).addScaledVector(normal,-.012);
        if(!release) thumbContact.copy(wrist.node.worldToLocal(contact.clone()));
        const base = finger(1,1);
        const root = base.node.getWorldPosition(vector());
        const target = contact.clone().sub(root);
        const axis = target.clone().normalize();
        const first = finger(1,2).point.clone().sub(base.point);
        const second = finger(1,3).point.clone().sub(finger(1,2).point);
        const thumbEnd = ends.get(finger(1,3).node.name).offset;
        const a = first.length(), b = second.length()+thumbEnd.length();
        const distance = THREE.MathUtils.clamp(target.length(),Math.abs(a-b)+.001,a+b-.001);
        const run = (a*a-b*b+distance*distance)/(2*distance);
        const outward = across.clone().addScaledVector(normal,.65);
        outward.addScaledVector(axis,-outward.dot(axis)).normalize();
        const knuckle = axis.clone().multiplyScalar(run).addScaledVector(outward,Math.sqrt(Math.max(0,a*a-run*run)));
        aimLink(base,first,knuckle);
        const distal = axis.multiplyScalar(distance).sub(knuckle);
        aimLink(finger(1,2),second,distal);
        aimLink(finger(1,3),thumbEnd,distal);
      }
      return joints.map(b => b.node.quaternion.clone());
    }
    const thumbContact = vector();
    const rest = authorPose(false);
    const pinch = side===1 ? authorPose(true) : rest;
    const release = side===1 ? authorPose(true,true) : rest;
    joints.forEach((b,i) => {
      tracks.push({node:b.node,opening:opening[i],rest:rest[i],pinch:pinch[i],release:release[i]});
      b.node.quaternion.copy(opening[i]);
    });
    figure.updateMatrixWorld(true);
  }

  const shoulders=['L','R'].map(side=>bones.get('upperarm01'+side).node.getWorldPosition(vector()));
  const chest=shoulders[0].clone().lerp(shoulders[1],.5).add(vector(0,-.72,.9));
  for(const [side,sign] of [['L',1],['R',-1]]){
    reach(bones,side,chest.clone().add(vector(sign*.375,0,.32)),vector(sign*.62,-1,-.12),vector(-sign*.115,1,.08),vector(sign*.04,.06,-1),1,.018);
  }
  for(const track of tracks){track.gather=track.node.quaternion.clone();track.node.quaternion.copy(track.opening);}
  // A control pose keeps both elbows below the wrists while the palms
  // turn out. Spherical Bézier interpolation avoids a hitch at mid-reach.
  for(const [side,sign] of [['L',1],['R',-1]]){
    reach(bones,side,chest.clone().add(vector(sign*1.42,.09,.58)),
      vector(sign*.5,-1,-.25),vector(sign*.44,.83,.32),vector(-sign*.63,.53,-.52),1,.035);
  }
  for(const track of tracks){
    track.arc=track.node.quaternion.clone();
    track.node.quaternion.copy(track.opening);
  }
  const legs=[];
  for(const side of ['L','R']){
    const bent=side==='R';
    for(const [name,angle] of [['upperleg01',bent?-.19:-.09],['lowerleg01',bent?.62:.29],['foot',bent?.49:.38]]){
      const bone=bones.get(name+side);
      if(!bone)continue;
      const axis=vector(1,0,0).applyQuaternion(bone.world.clone().invert());
      legs.push({bone,pose:bone.local.clone().multiply(rotation().setFromAxisAngle(axis,angle))});
    }
  }
  function floatLegs(weight){
    for(const {bone,pose} of legs)bone.node.quaternion.copy(bone.local).slerp(pose,weight);
  }
  const blend=rotation();
  return {
    opening(amount){
      floatLegs(1);
      for(const track of tracks){
        const lag=track.node.name.startsWith('finger')?.072:track.node.name.startsWith('wrist')?.044:0;
        const u=THREE.MathUtils.clamp((amount-lag)/(1-lag),0,1);
        const t=u*u*(3-2*u);
        blend.copy(track.arc).slerp(track.opening,t);
        track.node.quaternion.copy(track.gather).slerp(track.arc,t).slerp(blend,t);
      }
    },
    ascend(progress){
      const release=smooth((progress-.51)/.43);
      for(const track of tracks)track.node.quaternion.slerp(track.opening,release);
    },
    update(state) {
    const lower = smooth((state.unfolding-.08)/.77);
    floatLegs(1-lower);
    const lift = smooth((state.finale-.03)/.31);
    const release = smooth((state.finale-.375)/.035);
    const settle = smooth((state.finale-.445)/.15);
    for(const track of tracks) {
      track.node.quaternion.copy(track.opening).slerp(track.rest,lower)
        .slerp(track.pinch,lift).slerp(track.release,release).slerp(track.rest,settle);
    }
  }};
}
