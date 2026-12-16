// Coordinates mirror the front camera. Measure contact in palm widths.
const distance=(a,b)=>Math.hypot((a.x-b.x)*4/3,a.y-b.y);
function describe(p){
  const span=Math.max(.032,distance(p[5],p[17]),distance(p[0],p[9])*.8);
  const palm={x:0,y:0};
  for(const i of [0,5,9,13,17]){palm.x+=(1-p[i].x)/5;palm.y+=p[i].y/5;}
  const extended=[8,12,16,20].filter(i=>distance(p[0],p[i])>distance(p[0],p[i-2])+span*.19);
  return {...palm,span,open:extended.length>=3,
    contact:distance(p[4],p[12])/span,fold:distance(p[12],p[0])/span};
}
export function palmInput(){
  let spread,history=[],mode='',lock=0,last=-Infinity,grip,wide,loaded;
  function clear(){history=[];spread=grip=wide=loaded=undefined;}
  return (landmarks,now,stage)=>{
    if(stage!==mode||now-last>(stage==='clap'?950:720)){clear();mode=stage;}
    last=now;
    if(now<lock)return;
    const fire=(action,delay=410)=>{clear();lock=now+delay;return action;};
    const hands=landmarks.filter(points=>points.length===21&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))).map(describe);
    if(stage==='clap'&&wide&&now-wide.time<700&&hands.length===1&&
      (wide.close||Math.abs(hands[0].x-wide.center)<.083&&Math.abs(hands[0].y-wide.height)<.16)){
      // Occlusion alone is not contact. Require a second centred observation
      // unless both hands were already seen moving together.
      wide.occludedAt??=now;
      if(wide.close||now-wide.occludedAt>=65)return fire('clap',950);
    }else if(wide)wide.occludedAt=undefined;
    if(!hands.length){history=[];spread=undefined;}
    if(history.length&&history[0].count!==hands.length)history=[];
    if(hands.length===2){
      const [a,b]=hands.sort((a,b)=>a.x-b.x);
      const gap=distance(a,b),width=(a.span+b.span)*.5;
      if(stage==='unfold'){
        if(!spread||now-spread.time>850||gap<spread.gap)spread={time:now,gap,a,b};
        if(now-spread.time>=65&&gap-spread.gap>.175&&spread.a.x-a.x>.045&&b.x-spread.b.x>.045)
          return fire('spread');
        return;
      }
      if(stage==='box'){
        if(a.open&&b.open&&a.x<.49&&b.x>.51&&gap<1.04&&Math.abs(a.y-b.y)<.31){
          grip??=now;
          if(now-grip>260)return fire('touch',850);
        }else grip=undefined;
        return;
      }
      if(stage==='clap'){
        if(wide&&now-wide.time<950&&gap<wide.gap*.71){
          wide.close=true;
          if(gap<Math.max(.205,1.65*width))return fire('clap',950);
        }else if(gap>Math.max(.32,width*2.1)&&(!wide||gap>=wide.gap||now-wide.time>=950)){
          wide={time:now,gap,center:(a.x+b.x)/2,height:(a.y+b.y)/2};
        }
        return;
      }
    }
    grip=undefined;
    const hand=hands[0];
    if(!hand)return;
    if(hands.length===1&&(stage==='orbit'||stage==='snap')){
      if(loaded&&distance(hand,loaded)>=.22){loaded=undefined;history=[];}
      if(loaded&&now-loaded.time<440&&distance(hand,loaded)<.22&&hand.contact>.56&&hand.fold<loaded.fold-.19)
        return fire('snap',1000);
      if(hand.contact<.38&&hand.fold>.78)loaded={time:now,fold:hand.fold,x:hand.x,y:hand.y};
    }
    history=history.filter(h=>now-h.time<670);
    for(const [index,current] of hands.entries()){
      if(!current.open)continue;
      for(const first of history){
        if(first.index!==index||now-first.time<65||distance(current,first)>.73)continue;
        const dx=current.x-first.x,dy=current.y-first.y;
        if(dy<-.103&&-dy>Math.abs(dx)*1.14)return fire('up');
        if(['orbit','snap','memory'].includes(stage)&&Math.abs(dx)>.112&&Math.abs(dx)>Math.abs(dy)*1.24)
          return fire(dx<0?'next':'previous');
      }
      history.push({...current,time:now,count:hands.length,index});
    }
  };
}
