(()=>{
  const grid=document.createElement('div');
  grid.id='pixel-wave';
  grid.setAttribute('role','progressbar');
  const requested=new URLSearchParams(location.search).get('lang');
  const html=document.documentElement;
  const supported=['ru','en','es','zh','pt','fr','de','hi','ar','ja','ko'];
  const preferred=(navigator.languages||[navigator.language]).map(l=>l.split('-')[0].toLowerCase()).find(l=>supported.includes(l));
  html.lang=supported.includes(requested)?requested:html.lang==='en'?'en':preferred||'en';
  html.dir=html.lang==='ar'?'rtl':'ltr';
  const opening={
    pt:['Esta obra multimídia é fictícia. Citamos nomes conhecidos em homenagem, sem intenção de ofender.','Carregando dos arquivos obscuros… ','Música','Carregando','Tentar novamente','Versão em texto'],
    fr:['Cette création multimédia est fictive. Les noms célèbres sont cités en hommage, sans intention de blesser.','Chargement depuis les archives obscures… ','Musique','Chargement','Réessayer','Version texte'],
    de:['Diese Medienperformance ist fiktiv. Bekannte Namen werden aus Respekt genannt. Niemand soll verletzt werden.','Laden aus den dunklen Archiven… ','Musik','Laden','Erneut versuchen','Textversion'],
    hi:['यह काल्पनिक दुनिया में एक मल्टीमीडिया प्रस्तुति है। प्रसिद्ध नाम सम्मान से लिए गए हैं। किसी को आहत करने का इरादा नहीं है।','अंधेरे अभिलेखागार से लोड हो रहा है… ','संगीत','लोड हो रहा है','फिर कोशिश करें','लिखित संस्करण'],
    ar:['هذا عرض فني في عالم خيالي. نذكر الأسماء المعروفة تقديرًا لأصحابها دون قصد الإساءة.','جارٍ التحميل من الأرشيف المظلم… ','الموسيقى','جارٍ التحميل','حاول مجددًا','النسخة النصية'],
    ja:['これは架空の世界を舞台にしたメディア作品です。著名人の名前は敬意を込めて使用し、誰かを傷つける意図はありません。','暗い資料庫から読み込み中… ','音楽','読み込み中','再試行','テキスト版'],
    ko:['가상의 세계를 배경으로 한 미디어 작품입니다. 유명인의 이름은 존경의 뜻으로 사용했으며 누구도 모욕할 의도는 없습니다.','어둠의 기록 보관소에서 불러오는 중… ','음악','불러오는 중','다시 시도','텍스트 버전']
  };
  const local=(index,ru,en,es,zh)=>opening[html.lang]?.[index]??({ru,en,es,zh})[html.lang];
  const copy=[
    local(0,'Этот сайт — медиа-перформанс в вымышленном мире. Известные имена упоминаются из уважения. Авторы не хотят никого обидеть.',
      'This site is a media performance set in a fictional world. No offence is intended. The use of famous names is a sign of respect.',
      'Esta obra multimedia es ficticia. Los nombres de personas conocidas se usan como homenaje, sin intención de ofender.',
      '本作品是一场虚构的多媒体演出。提及名人是为了表达敬意，无意冒犯。'),
    local(1,'Загрузка сайта из тёмных архивов: ','Loading the site from the dark archives: ','Cargando desde los archivos oscuros… ','正在从暗黑档案中加载… '),
    local(2,'Песня','Music','Música','音乐')+' — Lotus Quiet, Lopkerjo, CC-BY, Free Music Archive'
  ];
  grid.setAttribute('aria-label',copy.join(' ').replace(copy[1],local(3,'Загрузка','Loading','Cargando','加载中')));
  let progress=0,tiles=[],shown=0,timers=[],counter;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clear=()=>{timers.forEach(clearTimeout);timers=[];};
  // The DOM and the first WebGL frame use the same centres and pitch.
  grid.layout=(w,h)=>{
    const odd=n=>2*Math.round((n-1)/2)+1;
    const ratio=w/h;
    let rows=h<490&&ratio>1.33?3:5;
    const cols=Math.max(w>=560&&ratio<.77?5:3,Math.min(31,odd(rows*ratio*1.04)));
    rows=Math.max(3,Math.min(19,odd(cols/ratio)));
    const gap=1.117;
    const size=Math.min(w*.957/(1+(cols-1)*gap),h*.94/(1+(rows-1)*gap));
    const cx=(cols-1)/2,cy=(rows-1)/2;
    // Leave a row or column of portraits between the notes and the hero.
    const offset=Math.min(2,cy);
    const inset=cols>=9?Math.floor(cols/8):0;
    const notes=cols===3
      ? [[0,cy-offset,3],[0,cy>=3?cy+2:cy,1],[1,cy+Math.min(3,cy),2]]
      : [[inset,cy-offset,size<135?3:2],
         [inset,cy,cols>=7&&size<135?2:1],
         [cols-2-inset,cy+offset,2]];
    return {cols,rows,gap,size,notes};
  };
  function decode(tile,delay){
    const i=+tile.dataset.note,source=copy[i],node=tile.firstChild;
    const glyphs='01#%+?<>/ЖСЯX';
    let step=0;
    grid.revealUntil=performance.now()+delay+730;
    function tick(){
      const n=Math.ceil(source.length*step/12);
      node.data=source.slice(0,n)+source.slice(n,n+11).replace(/\S/g,()=>glyphs[Math.floor(Math.random()*glyphs.length)]);
      if(++step<=12)timers.push(setTimeout(tick,44));
      else if(i===1)counter.hidden=false;
    }
    if(reduced.matches)step=12;
    timers.push(setTimeout(tick,delay));
  }
  let watchdog;
  function report(value){
    if(value>progress){
      clearTimeout(watchdog);
      watchdog=setTimeout(()=>grid.fail(),45000);
    }
    progress=Math.max(progress,Math.min(1,value));
    const percent=Math.floor(progress*100);
    grid.setAttribute('aria-valuenow',percent);
    counter.textContent=percent+'%';
    const end=Math.max(2,Math.floor(progress*tiles.length));
    grid.querySelector('.pending')?.classList.remove('pending');
    let delay=0;
    while(shown<end){
      const tile=tiles[shown++];
      tile.style.transitionDelay=delay+'ms';
      tile.classList.add('ready');
      if(tile.dataset.note!==undefined)decode(tile,delay);
      if(!reduced.matches)delay=Math.min(160,delay+32);
    }
    if(progress<1){
      for(let i=shown-1;i>=0;i--){
        if(tiles[i].classList.contains('pixel')){tiles[i].classList.add('pending');break;}
      }
    }
  }
  function draw(){
    const w=innerWidth,h=innerHeight;
    const {cols,rows,size,gap,notes}=grid.layout(w,h);
    const cx=(cols-1)/2,cy=(rows-1)/2;
    clear();tiles=[];shown=0;grid.replaceChildren();
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const i=notes.findIndex(([x,y,n])=>row===y&&col>=x&&col<x+n);
      if(i>=0&&col!==notes[i][0])continue;
      const tile=document.createElement('span');
      const hero=col===cx&&row===cy;
      tile.className=i>=0?'archive-note':hero?'pixel hero':'pixel';
      tile.dataset.rank=i===1?0:i>=0?Math.min(row+col,Math.floor((cx+cy)*.85)):row+col;
      const x=w/2+size*((col-cx)*gap-.5),y=h/2+size*((row-cy)*gap-.5);
      const width=size*(1+(i<0?0:notes[i][2]-1)*gap);
      tile.style.cssText=`left:${x}px;top:${y}px;width:${width}px;height:${size}px`;
      if(i>=0){
        tile.dataset.note=i;
        tile.append(document.createTextNode(''));
        if(i===1){counter=document.createElement('span');counter.hidden=true;tile.append(counter);}
        tile.style.fontSize=Math.min(20,Math.max(10,size*.105+1),width/(i===0?19:8))+'px';
      }else tile.innerHTML='<svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="39" r="19"/><path d="M25 108C25 62 103 62 103 108Z"/></svg>';
      tiles.push(tile);grid.append(tile);
    }
    tiles.sort((a,b)=>a.dataset.rank-b.dataset.rank);
    report(progress);
  }
  // Start the large hero fetch while the browser resolves the module graph.
  grid.bust=fetch(new URL('assets/bust.glb',document.baseURI),{priority:'high'}).then(async response=>{
    if(!response.ok)throw new Error('Model load failed');
    const length=Number(response.headers.get('content-length'));
    if(!length||!response.body||response.headers.has('content-encoding'))return response.arrayBuffer();
    const reader=response.body.getReader(),bytes=new Uint8Array(length);
    let offset=0;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      bytes.set(value,offset);offset+=value.length;
      const step=Math.floor(20*offset/length);
      if(6+step>Math.round(progress*100))report((6+step)/100);
    }
    if(offset!==length)throw new Error('Incomplete hero model');
    return bytes.buffer;
  });
  grid.bust.catch(()=>grid.fail());
  grid.progress=report;
  grid.done=()=>{clearTimeout(watchdog);clear();removeEventListener('resize',draw);grid.remove();};
  grid.finish=async()=>{
    report(1);
    if(!reduced.matches)await new Promise(resolve=>setTimeout(resolve,Math.max(0,grid.revealUntil-performance.now())));
  };
  grid.fail=()=>{
    clearTimeout(watchdog);
    clear();removeEventListener('resize',draw);
    grid.removeAttribute('role');
    const controls=document.createElement('div');controls.id='load-error';
    const retry=document.createElement('button');retry.type='button';retry.textContent=local(4,'Повторить','Retry','Reintentar','重试');retry.onclick=()=>location.reload();
    const read=document.createElement('button');read.type='button';read.textContent=local(5,'Текстовая версия','Text version','Versión de texto','文字版');read.onclick=()=>document.querySelector('.skip-link')?.click();
    controls.append(retry,read);grid.replaceChildren(controls);
  };
  watchdog=setTimeout(()=>grid.fail(),45000);
  document.body.append(grid);draw();addEventListener('resize',draw);
})();
