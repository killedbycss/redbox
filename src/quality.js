// Budget framebuffer area independently of model, shadow and light settings.
const requested=new URLSearchParams(globalThis.location?.search??'').get('quality');
const device=globalThis.navigator??{};
const mobile=/Android|iPhone|iPad|iPod/i.test(device.userAgent??'')||
  (device.maxTouchPoints>1&&/Mac/.test(device.platform??''))||
  globalThis.matchMedia?.('(pointer: coarse)')?.matches;
const constrained=mobile||device.deviceMemory<=4||device.hardwareConcurrency<=4;
export const quality=['high','low'].includes(requested)?requested:constrained?'low':'auto';
const low=quality==='low',high=quality==='high';
export const budget={
  low,high,samples:low?2:4,shadow:2048,portraitMax:low?640:896,
  ratio(width,height){
    const dpr=Math.min(globalThis.devicePixelRatio||1,low?1.5:2);
    if(high)return dpr;
    return Math.min(dpr,Math.sqrt((low?840000:2420000)/(width*height)),2560/Math.max(width,height));
  }
};
if(globalThis.document)document.documentElement.dataset.quality=quality;

// Change the raster size only after sustained misses. Ignore idle gaps,
// the first frame after a resize and isolated long tasks.
export function frameBudget(initialLevel=0){
  let total=0,late=0,level=high?0:initialLevel,stable=0;
  return {
    observe(dt){
      if(high)return false;
      if(dt<=0||dt>330){total=late=0;return false;}
      total++;
      if(dt>21)late++;
      if(total<(level===0?12:24))return false;
      const previous=level;
      stable=late<=1?stable+total:0;
      if(late>total*.32)level=Math.min(2,level+1);
      else if(stable>=180){level=Math.max(0,level-1);stable=0;}
      total=late=0;
      return previous!==level;
    },
    get scale(){return [1,.9,.82][level];}
  };
}
