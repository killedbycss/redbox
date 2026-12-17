import {Vector3,Quaternion,Matrix4} from '../vendor/three.module.js';

// Mirrored palm centres drive small offsets from the pose authored for each frame.
// Never integrate rotations from a previous draw or overwrite a scripted grip.
export function liveHand(figure){
  const clamp=x=>Math.min(1,Math.max(-1,x));
  const arms=['R','L'].map(side=>({
    arm:figure.getObjectByName('upperarm01'+side),
    elbow:figure.getObjectByName('lowerarm01'+side),
    wrist:figure.getObjectByName('wrist'+side),presence:0,y:0,x:0,seen:-Infinity
  }));
  const base=new Vector3(),tip=new Vector3(),normal=new Vector3();
  const basis=new Matrix4(),goal=new Quaternion(),chain=new Quaternion();
  function palmFrame(middle,index,little,origin){
    base.subVectors(middle,origin).normalize();
    tip.subVectors(index,little).normalize();
    normal.crossVectors(base,tip);
    if(normal.lengthSq()<.001)return false;
    normal.normalize();tip.crossVectors(normal,base);
    goal.setFromRotationMatrix(basis.makeBasis(base,tip,normal));
    return true;
  }
  for(const [i,arm] of arms.entries()){
    const bone=(digit,joint)=>figure.getObjectByName('finger'+digit+'-'+joint+(i?'L':'R'));
    const pos=node=>node.getWorldPosition(new Vector3());
    palmFrame(pos(bone(3,1)),pos(bone(2,1)),pos(bone(5,1)),pos(arm.wrist));
    arm.bind=goal.clone().invert().multiply(arm.wrist.getWorldQuaternion(new Quaternion()));
    arm.points=Array.from({length:21},()=>new Vector3());
    arm.links=[];
    arm.target=new Quaternion();
    const inverseWrist=arm.wrist.getWorldQuaternion(new Quaternion()).invert();
    for(let d=1;d<=5;d++)for(let j=1;j<=3;j++){
      const node=bone(d,j);
      const axis=j<3?bone(d,j+1).position.clone():node.position.clone().applyQuaternion(node.quaternion.clone().invert());
      // Some digits have a metacarpal between the wrist and first joint.
      const offset=j===1?node.parent.getWorldQuaternion(new Quaternion()).premultiply(inverseWrist):null;
      const rest=node.quaternion.clone();
      arm.links.push({node,offset,rest,target:rest.clone(),axis:axis.normalize().applyQuaternion(rest),index:(d-1)*4+j});
    }
  }
  // Solve in palm space once per changed camera sample. The render loop
  // only blends local rotations, even when it runs faster than the detector.
  function solve(arm){
    const p=arm.points;
    arm.valid=palmFrame(p[9],p[5],p[17],p[0]);
    if(!arm.valid)return;
    arm.target.copy(goal).multiply(arm.bind);
    for(const {offset,axis,index,target,rest} of arm.links){
      if(offset)chain.copy(arm.target).multiply(offset);
      tip.subVectors(p[index+1],p[index]);
      if(tip.lengthSq()>1e-7){
        tip.normalize().applyQuaternion(parent.copy(chain).invert());
        target.setFromUnitVectors(axis,tip).multiply(rest);
      }else target.copy(rest);
      chain.multiply(target);
    }
  }
  function articulate(arm,amount){
    if(!arm.valid||!amount)return;
    arm.wrist.parent.getWorldQuaternion(parent);
    goal.copy(arm.target).premultiply(heading).premultiply(parent.invert());
    arm.wrist.quaternion.slerp(goal,amount);
    for(const link of arm.links)link.node.quaternion.slerp(link.target,amount);
  }
  let single,previousTime;
  function sample(hands,now,aspect=4/3){
    const elapsed=Math.max(5,Math.min(96,now-(previousTime??now-50)));
    previousTime=now;
    const points=hands.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v?.y)&&Number.isFinite(v.z??0))).map(p=>({
      landmarks:p,x:1-(p[5].x+p[17].x+p[0].x)/3,y:(p[5].y+p[17].y+p[0].y)/3
    })).sort((a,b)=>a.x-b.x);
    // A horizontal swipe often crosses centre. Keep the arm assignment
    // until tracking is lost instead of switching wrists halfway across.
    if(points.length===1){
      if(single===undefined||now-arms[single].seen>360){
        const remembered=arms.map(arm=>now-arm.seen<260?Math.abs(arm.lastX-points[0].x):Infinity);
        single=Math.min(...remembered)<.24?Number(remembered[1]<remembered[0]):Number(points[0].x>.5);
      }
    }else if(points.length===2)single=undefined;
    let changed=false;
    for(const [i,arm] of arms.entries()){
      const p=points.length===1?(single===i?points[0]:null):points[i];
      if(p){
        const blend=now-arm.seen>260?1:1-Math.exp(-elapsed/48);
        arm.seen=now;arm.lastX=p.x;
        let dirty=false;
        for(const [k,v] of p.landmarks.entries()){
          const point=arm.points[k];
          tip.set((p.landmarks[0].x-v.x)*aspect,p.landmarks[0].y-v.y,-(v.z||0)*aspect);
          if(point.distanceToSquared(tip)>9e-6){point.lerp(tip,blend);dirty=true;}
        }
        if(dirty){solve(arm);changed=true;}
      }
      else if(now-arm.seen<175)continue;
      const vertical=p ? .62+.41*clamp((.55-p.y)*2.6):0;
      const lateral=p?clamp((p.x-(i ? .72 : .28))*3.2):0;
      for(const [key,target] of [['x',lateral],['y',vertical],['presence',p?1:0]]){
        const delta=target-arm[key];
        if(Math.abs(delta)<.024&&p)continue;
        if(!delta)continue;
        arm[key]+=Math.abs(delta)<.024?delta:delta*(1-Math.exp(-elapsed/(key==='presence'?150:105)));
        changed=true;
      }
    }
    return changed;
  }
  const heading=new Quaternion(),parent=new Quaternion(),rotation=new Quaternion();
  const across=new Vector3(),forward=new Vector3();
  function turn(bone,axis,radians){
    bone.parent.getWorldQuaternion(parent);
    rotation.setFromAxisAngle(axis,radians);
    rotation.multiply(parent).premultiply(parent.invert());
    bone.quaternion.premultiply(rotation);
  }
  function apply(weight,seated=false){
    if(!weight)return;
    // The imported left and right bone axes are different. Bend around
    // the sitter’s transverse axis, then abduct around the forward axis.
    if(!arms.some(arm=>arm.presence||arm.x||arm.y))return;
    figure.getWorldQuaternion(heading);
    across.set(1,0,0).applyQuaternion(heading);
    forward.set(0,0,1).applyQuaternion(heading);
    for(const tracked of arms){
      const {arm,elbow,wrist,x,y,presence}=tracked;
      if(!x&&!y&&!presence)continue;
      // Enter a relaxed ready pose just inside the portrait crop. The
      // tracked excursion is small relative to this single lift.
      const lift=seated ? y : .70*presence+.30*y;
      turn(arm,across,-lift*(seated ? .11 : .53)*weight);
      turn(arm,forward,x*(seated ? .12 : .26)*weight);
      turn(elbow,across,-lift*(seated ? .27 : 1.51)*weight);
      turn(wrist,forward,x*.15*weight);
      turn(wrist,across,y*.08*weight);
      articulate(tracked,weight*presence);
    }
  }
  function reset(){single=previousTime=undefined;for(const arm of arms){arm.x=arm.y=arm.presence=0;arm.seen=-Infinity;}}
  return {sample,apply,reset};
}
