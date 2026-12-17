// Mirrored camera coordinates. Compare motion to the size of the hand, in
// units of image height, so a wrist turn and a translation stay distinct.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function describe(points,aspect){
  const p=points.map(({x,y})=>({x:(1-x)*aspect,y}));
  const span=Math.max(.032,distance(p[5],p[17]),distance(p[0],p[9])*.8);
  const mean=indices=>indices.reduce((v,i)=>({x:v.x+p[i].x/indices.length,y:v.y+p[i].y/indices.length}),{x:0,y:0});
  const center=mean([0,5,9,13,17]);
  const extended=[8,12,16,20].filter(i=>distance(p[0],p[i])>distance(p[0],p[i-2])+span*.16).length;
  const curled=[8,12,16,20].filter(i=>distance(p[0],p[i])<distance(p[0],p[i-2])+span*.035).length;
  return {...center,span,open:extended>=3,fist:curled>=3&&extended===0,
    contact:distance(p[4],p[12])/span,fold:distance(p[12],p[0])/span};
}

export function palmInput(){
  let spread,mode='',lock=0,last=-Infinity,grip,wide,loaded;
  function clear(){spread=grip=wide=loaded=undefined;}
  return (landmarks,now,stage,aspect=4/3)=>{
    if(stage!==mode||now-last>720||now<last){clear();mode=stage;}
    last=now;
    if(now<lock||stage==='scroll'||stage==='end')return;
    const fire=(action,delay=490)=>{clear();lock=now+delay;return action;};
    const hands=landmarks.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v.y)))
      .map(p=>describe(p,aspect)).sort((a,b)=>a.x-b.x);
    const [a,b]=hands;
    if(!a){
      spread=grip=undefined;
      if(wide){
        wide.occludedAt=undefined;
        if(now-wide.closing<220)wide.lost=now;
      }
      return;
    }
    if(stage==='box'){
      if(b&&a.open&&b.open&&a.x<.49*aspect&&b.x>.51*aspect&&distance(a,b)<.78*aspect&&Math.abs(a.y-b.y)<.31){
        grip??=now;
        if(now-grip>260)return fire('touch',850);
      }else grip=undefined;
      return;
    }
    if((stage==='unfold'||stage==='screen-spread')&&b){
      const gap=b.x-a.x;
      if(!spread||now-spread.time>850||gap<spread.gap)spread={time:now,gap,a,b};
      if(now-spread.time>=55&&gap-spread.gap>.13*aspect&&spread.a.x-a.x>.04*aspect&&b.x-spread.b.x>.04*aspect)return fire('spread');
      return;
    }
    if(stage==='clap'){
      if(wide&&now-wide.time>810)wide=undefined;
      if(b){
        const width=(a.span+b.span)*.5,gap=b.x-a.x;
        const center=(a.x+b.x)/2,height=(a.y+b.y)/2;
        if(wide){
          // A fast impact can fall between camera frames. Look for the
          // return stroke after two converging hands merged or disappeared.
          const bounce=now-(wide.occludedAt??wide.lost)<250;
          if(bounce&&gap>Math.max(.17,(wide.minimum??0)+.055)&&
            Math.abs(center-wide.center)<.14&&Math.abs(height-wide.height)<.17)
            return fire('clap',950);
          wide.occludedAt=undefined;
        }
        if(gap>Math.max(.215,1.48*width)&&(!wide||gap>wide.gap*.94)){
          wide={time:now,gap,a,b,center,height};
        }else if(wide&&gap<wide.gap*.81&&Math.abs(a.y-b.y)<Math.max(.16,width*1.3)
          &&a.x-wide.a.x>.012&&wide.b.x-b.x>.012){
          wide.closing=now;
          wide.minimum=Math.min(wide.minimum??Infinity,gap);
          if(gap<clamp(1.8*width,.205,.34)&&now-wide.time>=32)return fire('clap',900);
        }
        return;
      }
      // When palms overlap MediaPipe may report one hand. Require evidence
      // of convergence or two observations near the previous midpoint.
      if(wide&&Math.abs(a.x-wide.center)<Math.min(.17,wide.gap*.34)&&Math.abs(a.y-wide.height)<.165){
        wide.occludedAt??=now;
        if(now-wide.closing<285||now-wide.occludedAt>=62)return fire('clap',900);
      }else if(wide)wide.occludedAt=undefined;
    }
    if(stage==='clap')return;
    if(!b&&(stage==='orbit'||stage==='snap')){
      if(loaded&&(distance(a,loaded)>.19||now-loaded.time>480)){loaded=undefined;}
      if(loaded&&now-loaded.time>=28&&a.contact>.46&&a.contact-loaded.contact>.21&&a.fold<loaded.fold-.115)
        return fire('snap',920);
      if(a.contact<.43&&a.fold>.63&&(!loaded||a.contact<loaded.contact))loaded={...a,time:now};
    }else loaded=undefined;
  };
}

// A closed hand brakes immediately. Only an uninterrupted hold reverses.
export function palmDrive(){
  let pose=0,since=0,last=-Infinity;
  return (landmarks,now,aspect=4/3)=>{
    const hands=landmarks.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v.y)))
      .map(p=>describe(p,aspect));
    const next=hands.length&&hands.every(h=>h.fist)?-1:
      hands.length&&hands.every(h=>h.open)?1:0;
    if(next!==pose||now-last>300||now<last)since=now;
    last=now;pose=next;
    return now-since>=140?pose:0;
  };
}
