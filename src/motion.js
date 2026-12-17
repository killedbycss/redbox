const limit=value=>Math.max(-1,Math.min(1,value));

export function createMotion(canvas,invalidate){
  const current={x:0,y:0};
  let active=false,x=0,y=0;
  function center(){
    x=y=0;
    if(active)invalidate();
  }
  window.addEventListener('pointermove',event=>{
    if(!active||event.pointerType!=='mouse')return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    x=Math.sin(Math.PI/2*limit(2*(event.clientX-rect.left)/rect.width-1));
    y=Math.sin(Math.PI/2*limit(2*(event.clientY-rect.top)/rect.height-1));
    invalidate();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',center);
  window.addEventListener('blur',center);
  return {
    current,
    begin(){active=false;x=y=current.x=current.y=0;},
    finish(){active=true;},
    step(delta,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches){
      if(reduced){current.x=current.y=0;return false;}
      const follow=1-Math.exp(-Math.min(delta,50)/320);
      current.x+=(x-current.x)*follow;
      current.y+=(y-current.y)*follow;
      if(Math.abs(x-current.x)+Math.abs(y-current.y)>.002)return true;
      current.x=x;current.y=y;
      return false;
    }
  };
}
