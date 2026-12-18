import {copy,bindWords} from './copy.js?v=product-33';
import {createScore} from './audio.js?v=product-14';

const $=s=>document.querySelector(s),root=$('#experience'),html=document.documentElement;
const media=matchMedia('(prefers-reduced-motion: reduce)');
let lang=html.lang;
let hooks={},lastState,reading=false,paused=false,reduce=false,savedScroll=0,lastAnnouncement='';
let t=copy[lang];
const panel=$('#settings-panel'),toggle=$('#settings-toggle');
const icons={accessibility:'<circle cx="12" cy="12" r="10" fill="currentColor"/><g stroke="var(--button-bg)" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="6.6" r="1.1"/><path d="m6.8 9.4 5.2 1 5.2-1M12 10.4v5.2m0-.8-2.5 5m2.5-5 2.5 5"/></g>',music:'<path fill="currentColor" d="M3 9h4l6-5v16l-6-5H3z"/><path d="M17 8q4 4 0 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',hand:'<path fill="currentColor" d="M6.3 3.5a1.1 1.1 0 0 1 1.6 0l5.7 6 .8-.8-5.8-6a1.1 1.1 0 0 1 1.6-1.5l6.2 6.4.8-.8-4.9-5a1.1 1.1 0 0 1 1.6-1.5l6.5 6.7c4.6 4.8 2.4 12.6-3.1 14.5-3.4 1.2-6-.2-8.2-2.5l-6.5-6.8a1.6 1.6 0 0 1 2.3-2.2l3.6 3.6.7-.7L2 5.7a1.1 1.1 0 0 1 1.6-1.5l6 6.1.7-.7-4-4.5a1.1 1.1 0 0 1 0-1.6z"/>'};
for(const [id,key] of [['accessibility','accessibility'],['music','music'],['hand-camera','hand']])
  $('#'+id+' i').innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`;
function text(element,value){
  if(lang==='ru'&&element.id==='memory-credit')value=bindWords(value);
  if(element.textContent===value)return;
  element.textContent=value;
  if(element.id!=='box-title'&&value&&!element.hidden&&element.closest('#editorial')&&element.id!=='scene-heading')enter(element);
}
function enter(element,delay=0){
  if(ui.reduced||paused)return;
  for(const effect of element.getAnimations())effect.cancel();
  element.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],
    {duration:520,delay,fill:'backwards',easing:'cubic-bezier(.2,.75,.18,1)'});
}
function show(element,value){
  if(element.hidden===!value)return;
  element.hidden=!value;element.inert=!value;
}
function menu(open,keyboard=false){
  if(panel.hidden===!open)return;
  panel.hidden=!open;
  shortcuts.inert=open;
  if(open&&keyboard)$('#language').focus({preventScroll:true});
  else if(panel.contains(document.activeElement))toggle.focus({preventScroll:true});
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?t.close:t.menu);
}
toggle.addEventListener('click',event=>menu(panel.hidden,event.detail===0));
document.addEventListener('pointerdown',e=>{if(!$('#settings').contains(e.target))menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){menu(false);toggle.focus();}});

const score=createScore($('#music'),(enabled,error)=>{if(error)ui.announce(t.musicError);});
function setReading(value){
  if(reading===value)return;
  reading=value;menu(false);
  if(value){
    savedScroll=$('#story-scroll')?.scrollTop??scrollY;
    hooks.pause?.(true);
    document.dispatchEvent(new Event('redbox:stop-camera'));
    html.classList.add('a11y-mode');root.inert=true;root.hidden=true;
    $('#read-story').hidden=false;window.scrollTo(0,0);$('#read-story').focus();
  }else{
    $('#read-story').hidden=true;root.hidden=false;root.inert=false;
    html.classList.remove('a11y-mode');($('#story-scroll')??window).scrollTo(0,savedScroll);
    toggle.focus();hooks.invalidate?.();
  }
}
$('#accessibility').onclick=()=>setReading(true);
$('.skip-link').addEventListener('click',e=>{e.preventDefault();setReading(true);});
$('#exit-accessibility').onclick=()=>setReading(false);
$('#reduce-motion').onchange=e=>{reduce=e.target.checked;html.classList.toggle('reduce-motion',reduce);hooks.invalidate?.();};
$('#high-contrast').onchange=e=>html.classList.toggle('high-contrast',e.target.checked);


$('#learn').onclick=()=>hooks.go?.(1180,1240);
$('#order').onclick=()=>hooks.order?.();
$('#story-back').onclick=()=>hooks.step?.(-1);
$('#story-next').onclick=()=>hooks.step?.(1);
for(let i=0;i<3;i++){
  const button=document.createElement('button');button.type='button';button.dataset.route=i;
  button.innerHTML=`<span class="route-fill" aria-hidden="true"></span><span class="route-number" aria-hidden="true">${i+1}</span>`;
  button.onclick=()=>hooks.route?.(i);$('#route-nav').append(button);
}
function translate(){
  html.lang=lang;html.dataset.language=lang;
  html.dir=lang==='ar'?'rtl':'ltr';
  t=copy[lang];document.title=t.title;
  for(const name of ['description','og:description','twitter:description'])$(`meta[${name.startsWith('og:')?'property':'name'}="${name}"]`)?.setAttribute('content',t.description);
  for(const name of ['og:title','twitter:title'])$(`meta[${name.startsWith('og:')?'property':'name'}="${name}"]`)?.setAttribute('content',t.title);
  $('meta[property="og:site_name"]').content=t.title;
  $('meta[property="og:locale"]').content=t.locale;
  $('link[rel="canonical"]').href=`https://killedbycss.github.io/redbox/${lang==='en'?'en/':lang==='ru'?'':'?lang='+lang}`;
  $('meta[property="og:url"]').content=$('link[rel="canonical"]').href;
  $('meta[property="og:image:alt"]').content=t.alt;
  root.setAttribute('aria-label',t.story);
  text($('#brand'),t.brand);
  text($('#box-title'),t.brand.toUpperCase());
  $('meta[name="twitter:image:alt"]').content=$('meta[property="og:image:alt"]').content;
  text($('#box-ending'),t.replay);
  text($('#box-owned'),t.owned);
  text($('#special-thanks'),t.thanks);
  const [author,curator]=$('#credits').children;
  text(author.firstElementChild,t.made);
  text(author.lastElementChild,t.author);
  text(curator.firstElementChild,t.curated);
  text(curator.lastElementChild,t.curator);
  text($('#visitor-name-label span'),t.name);$('#visitor-name').placeholder=t.prompt;$('#visitor-name-label').dataset.prompt=$('#visitor-name').placeholder;
  text($('#facet-caption'),t.caption);
  text($('#order'),t.order);text($('#learn'),t.learn);
  text($('#hero-copy .hero-title-row>span:first-child'),t.headline[0]);text($('#hero-copy h1>span:last-child'),t.headline[1]);text($('#tagline'),t.tagline);
  for(const [id,key] of [['accessibility','access'],['music','music'],['hand-camera','gestures']])text($('#'+id+' span'),t[key]);
  for(const picker of [$('#language'),$('#read-language')]){
    picker.value=lang;
    picker.setAttribute('aria-label',t.language);
  }
  $('.language-row span').textContent=$('#language').selectedOptions[0].textContent;
  $('#replay').setAttribute('aria-label',t.replayAnimation);
  $('#read-nav').setAttribute('aria-label',t.route);
  text($('#autoplay span'),t.autoplay);
  $('#settings').setAttribute('aria-label',t.menu);toggle.setAttribute('aria-label',panel.hidden?t.menu:t.close);
  $('#route-nav').setAttribute('aria-label',t.route);
  [...$('#route-nav').children].forEach((button,i)=>button.setAttribute('aria-label',`${i+1}. ${t.routes[i]}`));
  $('#story-back').setAttribute('aria-label',t.back);$('#story-next').setAttribute('aria-label',t.next);
  text($('.skip-link'),t.skip);
  text($('#read-title'),t.readTitle);text($('#read-intro'),t.readIntro);text($('#exit-accessibility'),t.readBack);
  text($('#reduce-motion+span'),t.reduce);text($('#high-contrast+span'),t.contrast);
  text($('#quote-disclaimer'),t.quoteLabel);text($('#read-keyboard'),t.keyboard);
  const chapters=$('#read-chapters'),nav=$('#read-nav');chapters.replaceChildren();nav.replaceChildren();
  for(const [i,[title,body]] of t.readChapters.entries()){
    const section=document.createElement('section');section.id=`chapter-${i}`;
    const heading=document.createElement('h2'),p=document.createElement('p');heading.textContent=title;p.textContent=body;
    section.append(heading,p);chapters.append(section);
    const link=document.createElement('a');link.href=`#chapter-${i}`;link.textContent=title;nav.append(link);
  }
  for(const [i,label] of t.labels.entries()){
    const h=document.createElement('h2'),p=document.createElement('p');h.textContent=label.replaceAll('\n',' ');p.textContent=t.features[i];chapters.append(h,p);
  }
  for(const [title,items] of t.limits){const h=document.createElement('h2'),list=document.createElement('ul');h.textContent=title;for(const value of items){const li=document.createElement('li');li.textContent=value;list.append(li);}chapters.append(h,list);}
  const quotes=$('#read-quotes');quotes.replaceChildren();
  for(const [name,body] of t.quotes){const quote=document.createElement('blockquote'),p=document.createElement('p'),cite=document.createElement('cite');p.textContent=body;cite.textContent=name;quote.append(p,cite);quotes.append(quote);}
  buildEditorial();
  if(lastState)render(lastState);
}
const visitor=$('#visitor-name');
const letters='абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
const latin=['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya'];
function romanize(value){
  return value.replace(/[а-яё]/gi,c=>{
    const token=latin[letters.indexOf(c.toLowerCase())];
    return c===c.toUpperCase()?token.replace(/^./,first=>first.toUpperCase()):token;
  });
}
let originalName;
function fitName(){
  const length=Math.max(1,Array.from(visitor.value.trim()).length);
  root.style.setProperty('--name-fit',Math.min(14,150/length)+'vw');
}
visitor.addEventListener('input',()=>{originalName=undefined;fitName();});
function language(event){
  lang=event.target.value;
  if(lang==='en'){
    originalName=visitor.value;
    visitor.value=romanize(originalName);
  }else if(originalName!==undefined)visitor.value=originalName;
  fitName();
  const url=new URL(location.href);url.searchParams.set('lang',lang);
  history.replaceState(null,'',url);translate();
  document.dispatchEvent(new Event('redbox:language'));
}
$('#language').onchange=$('#read-language').onchange=language;
const stackedFeatures=matchMedia('(max-width:760px) and (max-aspect-ratio:6/5)');
stackedFeatures.addEventListener('change',()=>{lastKey='';if(lastState)render(lastState);});
const worlds=$('#worlds'),features=$('#features'),limits=$('#limits-copy');
const shortcuts=$('#shortcuts');

for(const id of ['hand-camera','accessibility','music','autoplay']){
  const source=$('#'+id),button=document.createElement('button');
  button.type='button';button.dataset.action=id;
  button.onclick=()=>source.click();
  const icon=source.querySelector('i').cloneNode(true),caption=document.createElement('span');
  button.append(icon,caption);
  const sync=()=>{
    const pressed=source.getAttribute('aria-pressed');
    if(pressed!==null)button.setAttribute('aria-pressed',pressed);
    const label=source.querySelector('span').textContent;
    caption.textContent=label;
    button.setAttribute('aria-label',label);
    button.title=source.title||label;

  };
  new MutationObserver(sync).observe(source,{attributes:true,attributeFilter:['aria-pressed','title'],childList:true,subtree:true});
  sync();shortcuts.append(button);
}
let typing;
let lastKey='',lastRoute=-1;
function buildEditorial(){
  lastKey='';lastRoute=-1;
  $('#hero-description').textContent=t.hero;
  worlds.replaceChildren();worlds.setAttribute('aria-label',t.worlds);
  for(const [i,value] of t.memory.entries()){
    const button=document.createElement('button');
    button.type='button';button.className='display-type';button.textContent=value;
    button.onclick=()=>{
      if(root.dataset.world==='0'&&matchMedia('(hover: none)').matches&&!worlds.classList.contains('expanded')){
        worlds.classList.add('expanded');return;
      }
      hooks.memory?.(i);
    };
    worlds.append(button);
  }
  features.replaceChildren();
  for(const [i,label] of t.labels.entries()){
    const row=document.createElement('div'),name=document.createElement('p'),desc=document.createElement('p');
    name.textContent=label;
    if(i===1){
      const cut=t.features[i].indexOf(t.warning);
      const accent=document.createElement('span');accent.textContent=t.features[i].slice(cut);
      desc.append(t.features[i].slice(0,cut),accent);
    }else desc.textContent=t.features[i];
    row.append(name,desc);features.append(row);
  }
  limits.replaceChildren();
  for(const [title,items] of t.limits){
    const section=document.createElement('section'),h=document.createElement('h2'),row=document.createElement('div');
    h.className='display-type';h.textContent=title;row.className='limit-row';
    for(const value of items){const p=document.createElement('p');p.textContent=value;row.append(p);}
    section.append(h,row);limits.append(section);
  }
  const note=document.createElement('p');
  note.textContent=t.instructions;
  limits.append(note);
}
const routeButtons=[...$('#route-nav').children];
const starts=[0,5300,12600];
function render(s){
  lastState=s;
  score.speakers(s.name==='seated'?s.seconds:0);
  if(s.loading){root.dataset.loading='true';lastKey='';return;}
  const sec=s.seconds,p=s.progress;
  const route=s.position<5300?0:s.position<12600?1:2;
  const fraction=(s.position-starts[route])/((starts[route+1]??s.total)-starts[route]);
  const active=routeButtons[route];
  if(lastRoute!==route){
    for(const [i,b] of routeButtons.entries()){
      b.setAttribute('aria-current',i===route?'step':'false');
      b.setAttribute('aria-label',`${i+1}. ${t.routes[i]}`);
    }
    lastRoute=route;
  }
  const percent=Math.round(fraction*100);
  if(active.dataset.percent!==String(percent)){
    active.dataset.percent=percent;active.style.setProperty('--fraction',percent/100);
    active.setAttribute('aria-label',`${route+1}. ${t.routes[route]}, ${percent}%`);
  }
  const walking=s.name==='white-walk';
  const fade=walking?Math.min(1,Math.max(0,(1-p)/.23)):1;
  if(walking||root.dataset.layout==='profile')root.style.setProperty('--profile-opacity',fade);
  root.dataset.cinematic=String(s.name==='ascend');
  root.style.setProperty('--hero-fade',1-Math.min(1,Math.max(0,(p-.04)/.28)));
  let layout='empty',heading='',description='',quote='',speaker='',feature=-1,world=-1,theme='light',group='';
  if(s.name==='unfolding'){
    if(p<.32)layout='hero';
    else if(p>.34){
      layout='facets';
      heading=t.why;
      description=t.selection;
    }
  }else if(s.name==='orbit'||(s.name==='finale'&&p<=.005)){
    layout='quote';
    const index=s.name==='finale'?7:Math.round(p*7);
    if(index===7)quote=t.turn;
    else [speaker,quote]=t.quotes[index];
  }else if(s.name==='finale'){
    if(p>=.47)theme='dark';
    if(p>=.60){
      layout='black';
      description=t.secured;
    }
  }else if(s.mode==='seated'){
    theme=s.route>=.50?'light':'dark';
    if(s.name==='seated'){
      if(sec<8){
        if(sec>2.85){
          layout='room';heading=t.room;
          description=t.welcome;
        }
      }else if(sec<19.4){layout='feature';feature=stackedFeatures.matches&&sec>=16&&sec<16.32?1:Math.floor((sec-8)/4);}
      else if(sec<26.5){layout='clap';description=t.clap;}
      else if(sec<51.5){
        layout='memory';world=Math.min(2,Math.floor((sec-26.5)/8));
        if(!world)heading=t.dream;
      }else if(sec<57.55){
        layout='limits';description=t.limitsIntro;group=sec<54.6?'technical':'use';
      }else if(sec>=59.24)layout='screen';
    }else if(s.name==='ascend'){
      layout='end';
    }else if(s.name==='delivery'){
      layout='delivery';
      if(p>=.255&&p<.56)quote=t.speech;
      else if(p>=.755&&p<.96){
        heading=t.reach;
        description=t.worry;
      }
    }else if(s.name==='white-walk'){
      layout=p<.52?'white':'profile';
      description=p<.52?t.unusual:t.invitation;
    }else if(s.route<.1)layout='screen';
  }
  if(layout==='screen')heading=t.nextQuestion;
  const showFood=feature===1&&sec>=13.3;
  const atEnd=layout==='end'||(s.name==='delivery'&&p>=.985);
  const showCredits=atEnd&&!root.hasAttribute('data-order');
  const caption=layout==='facets'&&p>=.83;
  if(layout==='limits')root.style.setProperty('--limits-opacity',Math.max(0,Math.min(1,(57.5-sec)/1.15)));
  const signature=$('#visitor-signature'),name=$('#visitor-name').value.trim();
  const signed=name&&(s.name==='finale'&&p>.005||s.name==='seated'&&sec<1.65);
  show(signature,!!signed);
  if(signed){
    if(signature.textContent!==name)signature.textContent=name;
    signature.classList.toggle('on-black',s.name==='seated'||p>=.60);
    signature.style.opacity=s.name==='seated'?Math.min(1,(1.65-sec)/1.35):1;
  }
  show($('#box-ending'),showCredits);
  show($('#box-owned'),atEnd&&!showCredits);
  const key=[caption,layout,theme,heading,quote,feature,world,group,showFood,showCredits].join('|');
  if(key===lastKey)return;
  lastKey=key;
  delete root.dataset.loading;
  root.dataset.layout=layout;root.dataset.theme=theme;root.dataset.limitGroup=group;
  const intro=layout==='hero';
  root.dataset.finalHeader=String(s.name==='delivery'||s.name==='ascend');
  show($('#hero-copy'),intro);
  show($('#scene-copy'),!!(heading||description));
  show($('#facet-caption'),caption);
  const inputVisible=layout==='quote'&&!speaker;
  root.toggleAttribute('data-naming',inputVisible);
  show($('#visitor-name-label'),inputVisible);
  clearInterval(typing);
  if(inputVisible){
    const prompt=$('#visitor-name').placeholder,caret=$('.name-caret');
    let n=ui.reduced?prompt.length:0;
    caret.textContent=prompt.slice(0,n);
    if(!n)typing=setInterval(()=>{
      caret.textContent=prompt.slice(0,++n);
      if(n>=prompt.length)clearInterval(typing);
    },85);
  }
  show($('#credits'),showCredits);
  root.toggleAttribute('data-credits',showCredits);
  $('#special-thanks').inert=!showCredits;
  show($('#scene-heading'),!!heading);text($('#scene-heading'),heading);text($('#scene-description'),description);
  show($('#portrait-quote'),!!quote);text($('#portrait-quote p'),quote);
  show($('#portrait-quote cite'),!!speaker);text($('#portrait-quote cite'),speaker);
  for(const [i,row] of [...features.children].entries()){
    const visible=i===feature||(feature===1&&i===0)||(stackedFeatures.matches&&feature===2);
    if(visible){
      row.departure?.cancel();row.departure=null;
      if(row.hidden){enter(row.firstChild);enter(row.lastChild,125);}
      show(row,true);
    }else if(layout!=='feature'&&layout!=='clap'){
      row.departure?.cancel();row.departure=null;show(row,false);
    }else if(!row.hidden&&!row.departure){
      if(ui.reduced)show(row,false);
      else {
        const departure=row.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -8px'}],
          {duration:420,fill:'forwards',easing:'ease-in'});
        row.departure=departure;
        departure.onfinish=()=>{show(row,false);departure.cancel();row.departure=null;};
      }
    }
  }
  root.dataset.feature=feature;
  if(showFood&&$('#food-mark').hidden)enter($('#food-mark'));
  show($('#food-mark'),showFood);
  show(worlds,world>=0);
  if(world!==0)worlds.classList.remove('expanded');
  root.dataset.world=world;
  for(const [i,button] of [...worlds.children].entries())button.setAttribute('aria-current',i===world?'true':'false');
  const credit=world<0?'':(lang!=='ru'?t.worldBy??'A world by\n':(world===2?'Такой мир создавала\n':'Такой мир создавал\n'))+(lang!=='ru'?['Stanley Kubrick','Hayao Miyazaki','J. K. Rowling']:['Стэнли Кубрик','Хаяо Миядзаки','Джоан Роулинг'])[world];
  show($('#memory-credit'),!!credit);text($('#memory-credit'),credit);
  show(limits,layout==='limits');
  html.style.colorScheme=theme;
  ui.announce(quote||heading||description||(feature>=0?t.labels[feature]:world>=0?t.memory[world]:t.routes[route]));
}

export const ui={
  connect(value){hooks=value;},render,
  get reduced(){return reduce||media.matches||reading;},get paused(){return paused;},get reading(){return reading;},get lang(){return lang;},
  announce(value){if(value&&lastAnnouncement!==value){lastAnnouncement=value;$('#scene-status').textContent=value.replaceAll('\n',' ');}},
  fail(error){
    console.error(error);
    if($('#scene-error'))return;
    $('#pixel-wave')?.done?.();
    html.removeAttribute('data-opening');
    setReading(true);
    const p=document.createElement('p');
    p.id='scene-error';p.role='status';
    p.textContent=t.failure;
    $('#read-story').prepend(p);
    // A lost context also invalidates the cached render targets. Rebuild
    // everything on retry without interrupting the reader or looping.
    const retry=$('#exit-accessibility');
    retry.textContent=t.retry;
    retry.onclick=()=>location.reload();
  },
};
translate();media.addEventListener('change',()=>hooks.invalidate?.());
window.addEventListener('error',event=>{if(/scene\.js/.test(event.filename)&&!lastState)ui.fail(event.error);});
window.addEventListener('unhandledrejection',event=>{if(!lastState)ui.fail(event.reason);});


// Physical keyboards can start the name even if a browser declined focus.
document.addEventListener('keydown',event=>{
  const input=$('#visitor-name');
  if($('#visitor-name-label').hidden||event.metaKey||event.ctrlKey||event.altKey||
     event.isComposing||event.key.length!==1||
     event.target.closest('input,textarea,select,button,a,[contenteditable]'))return;
  event.preventDefault();
  input.focus({preventScroll:true});
  if(input.value.length>=input.maxLength)return;
  input.setRangeText(event.key,input.selectionStart,input.selectionEnd,'end');
  input.dispatchEvent(new Event('input',{bubbles:true}));
});
