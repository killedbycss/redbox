// Keep full quality on desktop. Constrain GPU allocations before creating any
// render targets on devices that report a small memory/CPU budget.
const query=new URLSearchParams(globalThis.location?.search??'');
const requested=query.get('quality');
const device=globalThis.navigator??{};
const constrained=(device.deviceMemory&&device.deviceMemory<=4)||
  (device.hardwareConcurrency&&device.hardwareConcurrency<=4)||/Android/i.test(device.userAgent??'');
export const quality=requested==='high'?'high':requested==='low'?'low':constrained?'low':'high';
export const budget={
  low:quality==='low',fps:quality==='low'?30:60,
  dpr:Math.min(globalThis.devicePixelRatio??1,quality==='low'?1.25:2),
  samples:quality==='low'?0:4,shadow:quality==='low'?1024:2048,
  portraitMax:quality==='low'?384:640,
};
if(globalThis.document)document.documentElement.dataset.quality=quality;
