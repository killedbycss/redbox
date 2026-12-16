const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*t*(t*(t*6-15)+10);};

// Loading is clock-driven. Only the story contributes to document height.
export function createLandingTimeline(includeRoomIntro=false){
  const parts=[];let length=0;
  const add=(name,distance,section,mode)=>{
    const part={name,start:length,end:length+distance,section,mode};
    parts.push(part);length=part.end;return part.start;
  };
  const anchors={1:0};
  anchors[2]=add('unfolding',1400,2,'portrait');
  add('orbit',3000,2,'portrait');add('finale',900,2,'portrait');
  anchors[3]=includeRoomIntro?add('room-intro',1600,3,'intro'):null;
  anchors[4]=add('seated',6100,4,'seated');
  anchors[5]=add('road',700,5,'seated');
  add('approach',500,5,'seated');add('white-transition',700,5,'seated');
  add('white-walk',500,5,'seated');add('delivery',2000,5,'seated');
  add('ascend',1200,5,'seated');
  function sample(position){
    const at=Math.max(0,Math.min(length,position));
    const part=parts.find(p=>at<p.end)??parts.at(-1);
    const progress=clamp((at-part.start)/(part.end-part.start));
    const result={...part,progress,position:at,total:length,route:0,release:0,seconds:61,
      story:{phase:'complete',unfolding:1,orbit:1,finale:1}};
    if(part.name==='unfolding')result.story={phase:'unfolding',unfolding:progress,orbit:0,finale:0};
    if(part.name==='orbit')result.story={phase:'orbit',unfolding:1,orbit:progress,finale:0};
    if(part.name==='finale')result.story={phase:'finale',unfolding:1,orbit:1,finale:progress*.42};
    if(part.name==='room-intro')result.introTime=19500*progress;
    if(part.name==='seated')result.seconds=61*progress;
    if(part.name==='road')result.route=.14*smooth(progress);
    if(part.name==='approach')result.route=.14+.195*progress;
    if(part.name==='white-transition')result.route=.335+.225*smooth(progress);
    if(part.name==='white-walk')result.route=.56+.44*progress;
    if(part.name==='delivery'){
      result.route=1+.6*progress;
      result.release=clamp((progress-.43)/.16);
    }
    if(part.name==='ascend'){result.route=1.6+.3*progress;result.release=1;}
    return result;
  }
  return {length,anchors,parts,sample};
}
