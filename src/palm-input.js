// Mirrored camera coordinates. Compare motion to the size of the hand, in
// units of image height, so a wrist turn and a translation stay distinct.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function describe(points,aspect){
  const p=points.map(({x,y})=>({x:(1-x)*aspect,y}));
  const span=Math.max(.032,distance(p[5],p[17]),distance(p[0],p[9])*.8);
  const mean=indices=>indices.reduce((v,i)=>({x:v.x+p[i].x/indices.length,y:v.y+p[i].y/indices.length}),{x:0,y:0});
  const center=mean([0,5,9,13,17]),base=mean([5,9,13,17]),tips=mean([8,12,16,20]);
  const dx=Math.abs(base.x-p[0].x),dy=Math.abs(base.y-p[0].y);
  const open=[8,12,16,20].filter(i=>distance(p[0],p[i])>distance(p[0],p[i-2])+span*.16).length>=3;
  return {...center,span,open,tips,wrist:p[0],horizontal:dx>dy*1.16,vertical:dy>dx*1.16,
    fingers:[8,12,16,20].map(i=>p[i].y-base.y),
    contact:distance(p[4],p[12])/span,fold:distance(p[12],p[0])/span};
}

export function palmInput(){
  let spread,history=[],mode='',lock=0,last=-Infinity,grip,wide,loaded;
  function clear(){history=[];spread=grip=wide=loaded=undefined;}
  return (landmarks,now,stage,aspect=4/3)=>{
    if(stage!==mode||now-last>720||now<last){clear();mode=stage;}
    last=now;
    if(now<lock)return;
    const fire=(action,delay=490)=>{clear();lock=now+delay;return action;};
    const hands=landmarks.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v.y)))
      .map(p=>describe(p,aspect)).sort((a,b)=>a.x-b.x);
    const [a,b]=hands;
    if(!a){
      history=[];spread=grip=undefined;
      if(wide)wide.occludedAt=undefined;
      return;
    }
    if(hands.length!==history[0]?.count)history=[];
    if(stage==='box'){
      if(b&&a.open&&b.open&&a.x<.49*aspect&&b.x>.51*aspect&&distance(a,b)<.78*aspect&&Math.abs(a.y-b.y)<.31){
        grip??=now;
        if(now-grip>260)return fire('touch',850);
      }else grip=undefined;
      return;
    }
    if(stage==='unfold'&&b){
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
        if(wide)wide.occludedAt=undefined;
        if(gap>Math.max(.27,1.85*width)&&(!wide||gap>wide.gap*.94)){
          wide={time:now,gap,a,b,center,height};
        }else if(wide&&gap<wide.gap*.76&&Math.abs(a.y-b.y)<Math.max(.16,width*1.3)
          &&a.x-wide.a.x>.032&&wide.b.x-b.x>.032){
          wide.closing=now;
          if(gap<clamp(1.6*width,.18,.32)&&now-wide.time>=32)return fire('clap',900);
        }
        return;
      }
      // When palms overlap MediaPipe may report one hand. Require evidence
      // of convergence or two observations near the previous midpoint.
      if(wide&&Math.abs(a.x-wide.center)<.115&&Math.abs(a.y-wide.height)<.165){
        wide.occludedAt??=now;
        if(now-wide.closing<285||now-wide.occludedAt>=62)return fire('clap',900);
      }else if(wide)wide.occludedAt=undefined;
    }
    if(!b&&(stage==='orbit'||stage==='snap')){
      if(loaded&&(distance(a,loaded)>.19||now-loaded.time>480)){history=[];loaded=undefined;}
      if(loaded&&now-loaded.time>=28&&a.contact>.51&&a.contact-loaded.contact>.26&&a.fold<loaded.fold-.17)
        return fire('snap',920);
      if(a.contact<.43&&a.fold>.72)loaded={...a,time:now};
    }else loaded=undefined;
    history=history.filter(h=>now-h.time<465);
    for(const [index,current] of hands.entries()){
      for(const first of history){
        const dt=now-first.time;
        if(first.index!==index||dt<42||!first.open||distance(current,first)>.67)continue;
        const dx=current.x-first.x,dy=current.y-first.y;
        const span=(current.span+first.span)/2;
        if(Math.abs(current.span-first.span)>span*.48)continue;
        if(first.horizontal&&current.horizontal){
          const bent=current.fingers.filter((offset,i)=>offset-first.fingers[i]>clamp(span*.29,.035,.085)).length;
          if(bent>=3&&dt<=340&&Math.abs(dy)<.053&&Math.abs(dx)<.085)return fire('up');
          if(current.open&&-dy>clamp(span*.63,.073,.14)&&-dy>Math.abs(dx)*1.35&&
            first.wrist.y-current.wrist.y>-.6*dy&&first.tips.y-current.tips.y>-.58*dy)return fire('down');
        }
        if(first.vertical&&current.vertical&&current.open&&['orbit','snap','memory'].includes(stage)&&
          Math.abs(dx)>clamp(span*.84,.115,.21)&&Math.abs(dx)>Math.abs(dy)*1.35&&
          (current.wrist.x-first.wrist.x)/dx>.55&&(current.tips.x-first.tips.x)/dx>.55)
          return fire(dx<0?'next':'previous');
      }
      if(current.open)history.push({...current,time:now,count:hands.length,index});
    }
  };
}
