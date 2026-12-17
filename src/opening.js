(()=>{
  const grid=document.createElement('div');
  grid.id='pixel-wave';
  grid.setAttribute('role','progressbar');
  const english=()=>new URLSearchParams(location.search).get('lang')==='en'||document.documentElement.lang==='en';
  grid.setAttribute('aria-label',english()?'Red Box':'Красная коробка');
  let progress=0,tiles=[],shown=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function report(value){
    progress=Math.max(progress,Math.min(1,value));
    grid.setAttribute('aria-valuenow',Math.floor(progress*100));
    const end=Math.max(1,Math.floor(progress*tiles.length));
    let delay=0;
    while(shown<end){
      const tile=tiles[shown++];
      tile.style.transitionDelay=delay+'ms';
      tile.classList.add('ready');
      delay=Math.min(160,delay+32);
    }
  }
  function draw(){
    const w=innerWidth,h=innerHeight,ratio=w/h;
    const cols=ratio<.77?3:ratio<1.17?5:ratio<1.52?7:9;
    const gap=cols===3?1.105:1.157;
    const size=Math.min(h*(cols===3?.79:.93)/(4*gap+1),w*(cols===3?.845:.952)/((cols-1)*gap+1));
    tiles=[];shown=0;grid.replaceChildren();
    for(let row=0;row<5;row++)for(let col=0;col<cols;col++){
      const tile=document.createElement('span');
      const hero=col===(cols-1)/2&&row===2;
      tile.className=hero?'pixel hero':'pixel';
      tile.dataset.rank=row+col;
      const x=w/2+size*((col-(cols-1)/2)*gap-.5),y=h/2+size*((row-2)*gap-.5);
      tile.style.cssText=`left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      tile.innerHTML='<svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="39" r="19"/><path d="M25 108C25 62 103 62 103 108Z"/></svg>';
      tiles.push(tile);grid.append(tile);
    }
    tiles.sort((a,b)=>a.dataset.rank-b.dataset.rank);
    report(progress);
  }
  // Start the large hero fetch while the browser resolves the module graph.
  grid.bust=fetch(new URL('assets/bust.glb',document.baseURI)).then(response=>{
    if(!response.ok)throw new Error('Model load failed');
    return response.arrayBuffer();
  });
  grid.bust.catch(()=>grid.fail());
  grid.progress=report;
  grid.done=()=>{removeEventListener('resize',draw);grid.remove();};
  grid.finish=async()=>{
    report(1);
    if(!reduced.matches)await new Promise(resolve=>setTimeout(resolve,395));
  };
  grid.fail=()=>{
    removeEventListener('resize',draw);
    grid.removeAttribute('role');
    const controls=document.createElement('div');controls.id='load-error';
    const retry=document.createElement('button');retry.type='button';retry.textContent=english()?'Retry':'Повторить';retry.onclick=()=>location.reload();
    const read=document.createElement('button');read.type='button';read.textContent=english()?'Text version':'Текстовая версия';read.onclick=()=>document.querySelector('.skip-link')?.click();
    controls.append(retry,read);grid.replaceChildren(controls);
  };
  document.body.append(grid);draw();addEventListener('resize',draw);
})();
