// No imports or WebGL. The compositor runs the wave while the first mesh decodes.
(()=>{
  const grid=document.createElement('div');
  grid.id='pixel-wave';
  grid.setAttribute('aria-hidden','true');
  document.body.append(grid);
  const start=performance.now();
  function draw(){
    const w=innerWidth,h=innerHeight,ratio=w/h;
    const cols=ratio<.77?3:ratio<1.17?5:ratio<1.52?7:9;
    const gap=cols===3?1.105:1.157;
    const size=Math.min(h*(cols===3?.79:.93)/(4*gap+1),w*(cols===3?.845:.952)/((cols-1)*gap+1));
    grid.replaceChildren();
    for(let row=0;row<5;row++)for(let col=0;col<cols;col++){
      const tile=document.createElement('span');
      const hero=col===(cols-1)/2&&row===2;
      const x=w/2+size*((col-(cols-1)/2)*gap-.5),y=h/2+size*((row-2)*gap-.5);
      tile.style.cssText=`left:${x}px;top:${y}px;width:${size}px;height:${size}px;animation-delay:${90+(row+col)*1800/(cols+3)-(performance.now()-start)}ms`;
      if(hero)tile.className='hero';
      tile.innerHTML='<svg viewBox="0 0 128 128"><circle cx="64" cy="39" r="19"/><path d="M25 108C25 62 103 62 103 108Z"/></svg>';
      grid.append(tile);
    }
  }
  draw();
  addEventListener('resize',draw);
  grid.done=()=>{removeEventListener('resize',draw);grid.remove();};
  grid.start=start;
})();
