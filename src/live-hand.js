import {Vector3,Quaternion} from '../vendor/three.module.js';

// Mirrored palm centres drive small offsets from the pose authored for each frame.
// Never integrate rotations from a previous draw or overwrite a scripted grip.
export function liveHand(figure){
  const clamp=x=>Math.min(1,Math.max(-1,x));
  const arms=['R','L'].map(side=>({
    arm:figure.getObjectByName('upperarm01'+side),
    elbow:figure.getObjectByName('lowerarm01'+side),
    wrist:figure.getObjectByName('wrist'+side),presence:0,y:0,x:0,seen:-Infinity
  }));
  let single,previousTime;
  function sample(hands,now){
    const elapsed=Math.max(5,Math.min(96,now-(previousTime??now-50)));
    previousTime=now;
    const points=hands.filter(p=>p?.length===21&&[0,5,17].every(i=>Number.isFinite(p[i]?.x)&&Number.isFinite(p[i]?.y))).map(p=>({
      x:1-(p[5].x+p[17].x+p[0].x)/3,y:(p[5].y+p[17].y+p[0].y)/3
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
      if(p){arm.seen=now;arm.lastX=p.x;}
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
    figure.getWorldQuaternion(heading);
    across.set(1,0,0).applyQuaternion(heading);
    forward.set(0,0,1).applyQuaternion(heading);
    for(const {arm,elbow,wrist,x,y,presence} of arms){
      if(!x&&!y&&!presence)continue;
      // Enter a relaxed ready pose just inside the portrait crop. The
      // tracked excursion is small relative to this single lift.
      const lift=seated ? y : .70*presence+.30*y;
      turn(arm,across,-lift*(seated ? .11 : .53)*weight);
      turn(arm,forward,x*(seated ? .12 : .26)*weight);
      turn(elbow,across,-lift*(seated ? .27 : 1.51)*weight);
      turn(wrist,forward,x*.15*weight);
      turn(wrist,across,y*.08*weight);
    }
  }
  function reset(){single=previousTime=undefined;for(const arm of arms){arm.x=arm.y=arm.presence=0;arm.seen=-Infinity;}}
  return {sample,apply,reset};
}
