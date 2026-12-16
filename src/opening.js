(()=>{
  const grid=document.createElement('div');grid.id='pixel-wave';grid.setAttribute('role','region');grid.setAttribute('aria-label','Загрузка');
  const status=document.createElement('div');status.id='loading-status';status.role='status';status.setAttribute('aria-live','polite');
  const label=document.createElement('span');status.append(label);
  const start=performance.now();let progress=0,lastText='';
  const english=()=>new URLSearchParams(location.search).get('lang')==='en'||document.documentElement.lang==='en';
  function report(value){
    progress=Math.max(progress,Math.min(1,value));
    const text=english()?'Preparing your dimension':'Готовим ваше измерение';
    if(text!==lastText){label.textContent=text;lastText=text;}
  }
  function draw(){
    grid.setAttribute('aria-label',english()?'Loading':'Загрузка');
    const w=innerWidth,h=innerHeight,ratio=w/h;
    const cols=ratio<.77?3:ratio<1.17?5:ratio<1.52?7:9;
    const gap=cols===3?1.105:1.157;
    const size=Math.min(h*(cols===3?.79:.93)/(4*gap+1),w*(cols===3?.845:.952)/((cols-1)*gap+1));
    grid.replaceChildren();
    for(let row=0;row<5;row++)for(let col=0;col<cols;col++){
      const gap=cols===9&&((row===1&&(col===2||col===3))||(row===2&&col===1)||(row===3&&(col===7||col===8)));
      const tile=document.createElement('span');tile.className='pixel';
      tile.setAttribute('aria-hidden','true');
      const hero=col===(cols-1)/2&&row===2;
      const pitch=cols===3?1.105:1.157;
      const x=w/2+size*((col-(cols-1)/2)*pitch-.5),y=h/2+size*((row-2)*pitch-.5);
      tile.style.cssText=`left:${x}px;top:${y}px;width:${size}px;height:${size}px;animation-delay:${90+(row+col)*1800/(cols+3)-(performance.now()-start)}ms`;
      if(hero)tile.classList.add('hero');
      if(gap){
        if((row===1&&col===3)||(row===3&&col===8))continue;
        tile.className='loader-note';
        tile.style.width=`${size*(row===2?1:2.157)}px`;
        tile.textContent=english()?(row===1?'Node synchronisation [04/04]… Archive open. Filtering candidates…':row===2?'Perimeter failure. Intercepting data…':'Object #404 confirmed. Status: Chosen. Launching Red Box.'):(row===1?'Синхронизация узлов [04/04]… Архив открыт. Фильтрация кандидатов… Отсев: 99.98%':row===2?'Сбой периметра. Перехват потока данных…':'Объект #404 подтверждён. Статус: «Избранный». Запуск проекта «Красная коробка»');
        grid.append(tile);continue;
      }
      const id=`person-${row}-${col}`;
      tile.innerHTML=`<svg viewBox="0 0 128 128" aria-hidden="true"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="110"><stop stop-color="${hero?'#fff5ed':'#080808'}"/><stop offset="1" stop-color="${hero?'#e7b0aa':'#595959'}"/></linearGradient></defs><g fill="url(#${id})"><circle cx="64" cy="39" r="19"/><path d="M25 108C25 62 103 62 103 108Z"/></g></svg>`;
      grid.append(tile);
    }
    grid.append(status);report(progress);
  }
  grid.progress=report;grid.start=start;
  grid.done=()=>{removeEventListener('resize',draw);grid.remove();};
  grid.fail=()=>{
    label.textContent=english()?'Loading failed. Please retry.':'Не удалось загрузить сцену. Попробуйте ещё раз.';
    const controls=document.createElement('div');controls.id='load-error';
    const retry=document.createElement('button');retry.type='button';retry.textContent=english()?'Retry':'Повторить';retry.onclick=()=>location.reload();
    const read=document.createElement('button');read.type='button';read.textContent=english()?'Text version':'Текстовая версия';read.onclick=()=>document.querySelector('.skip-link')?.click();controls.append(retry,read);status.append(controls);
  };
  document.body.append(grid);draw();addEventListener('resize',draw);
})();
