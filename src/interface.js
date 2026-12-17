import {copy} from './copy.js?v=product-4';
import {createScore} from './audio.js?v=product-3';

const $=s=>document.querySelector(s),root=$('#experience'),html=document.documentElement;
const media=matchMedia('(prefers-reduced-motion: reduce)');
const languageQuery=new URLSearchParams(location.search).get('lang');
let lang=languageQuery==='ru'?'ru':languageQuery==='en'||html.lang==='en'?'en':'ru';
let hooks={},lastState,reading=false,paused=false,reduce=false,savedScroll=0,lastAnnouncement='';
let t=copy[lang];
const panel=$('#settings-panel'),toggle=$('#settings-toggle');
const icons={accessibility:'<circle cx="12" cy="12" r="10" fill="currentColor"/><g stroke="var(--button-bg)" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="6.6" r="1.1"/><path d="m6.8 9.4 5.2 1 5.2-1M12 10.4v5.2m0-.8-2.5 5m2.5-5 2.5 5"/></g>',music:'<path fill="currentColor" d="M3 9h4l6-5v16l-6-5H3z"/><path d="M17 8q4 4 0 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',hand:'<path fill="currentColor" d="M6.3 3.5a1.1 1.1 0 0 1 1.6 0l5.7 6 .8-.8-5.8-6a1.1 1.1 0 0 1 1.6-1.5l6.2 6.4.8-.8-4.9-5a1.1 1.1 0 0 1 1.6-1.5l6.5 6.7c4.6 4.8 2.4 12.6-3.1 14.5-3.4 1.2-6-.2-8.2-2.5l-6.5-6.8a1.6 1.6 0 0 1 2.3-2.2l3.6 3.6.7-.7L2 5.7a1.1 1.1 0 0 1 1.6-1.5l6 6.1.7-.7-4-4.5a1.1 1.1 0 0 1 0-1.6z"/>'};
for(const [id,key] of [['accessibility','accessibility'],['music','music'],['hand-camera','hand']])
  $('#'+id+' i').innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`;
function text(element,value){
  if(element.textContent===value)return;
  element.textContent=value;
  if(value&&!element.hidden&&element.closest('#editorial')&&element.id!=='scene-heading')enter(element);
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
function menu(open){
  panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?t.close:t.menu);
}
toggle.addEventListener('click',()=>menu(panel.hidden));
$('#settings').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')menu(true);});
$('#settings').addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!$('#settings').contains(document.activeElement))menu(false);});
document.addEventListener('pointerdown',e=>{if(!$('#settings').contains(e.target))menu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){menu(false);toggle.focus();}});

const score=createScore($('#music'),(enabled,error)=>{if(error)ui.announce(lang==='ru'?'Не удалось включить музыку. Попробуйте ещё раз.':'Music could not start. Please try again.');});
function setReading(value){
  if(reading===value)return;
  reading=value;menu(false);
  if(value){
    savedScroll=scrollY;
    hooks.pause?.(true);
    document.dispatchEvent(new Event('redbox:stop-camera'));
    html.classList.add('a11y-mode');root.inert=true;root.hidden=true;
    $('#read-story').hidden=false;window.scrollTo(0,0);$('#read-story').focus();
  }else{
    $('#read-story').hidden=true;root.hidden=false;root.inert=false;
    html.classList.remove('a11y-mode');window.scrollTo(0,savedScroll);
    toggle.focus();hooks.invalidate?.();
  }
}
$('#accessibility').onclick=()=>setReading(true);
$('.skip-link').addEventListener('click',e=>{e.preventDefault();setReading(true);});
$('#exit-accessibility').onclick=()=>setReading(false);
$('#reduce-motion').onchange=e=>{reduce=e.target.checked;html.classList.toggle('reduce-motion',reduce);hooks.invalidate?.();};
$('#high-contrast').onchange=e=>html.classList.toggle('high-contrast',e.target.checked);
$('#pause-motion').onclick=()=>{
  paused=!paused;$('#pause-motion').setAttribute('aria-pressed',String(paused));
  text($('#pause-motion'),paused?t.resume:t.pause);hooks.pause?.(paused);
};
$('#brand').onclick=()=>hooks.select?.(1);
$('#learn').onclick=()=>hooks.go?.(1330,1450);
$('#order').onclick=()=>hooks.order?.();
$('#story-back').onclick=()=>hooks.step?.(-1);
$('#story-next').onclick=()=>hooks.step?.(1);
for(let i=0;i<3;i++){
  const button=document.createElement('button');button.type='button';button.dataset.route=i;
  button.innerHTML=`<span class="route-fill" aria-hidden="true"></span><span class="route-number" aria-hidden="true">${i+1}</span>`;
  button.onclick=()=>hooks.route?.(i);$('#route-nav').append(button);
}
function translate(){
  html.lang=lang;html.dataset.language=lang;t=copy[lang];document.title=t.title;
  for(const name of ['description','og:description','twitter:description'])$(`meta[${name.startsWith('og:')?'property':'name'}="${name}"]`)?.setAttribute('content',t.description);
  for(const name of ['og:title','twitter:title'])$(`meta[${name.startsWith('og:')?'property':'name'}="${name}"]`)?.setAttribute('content',t.title);
  $('meta[property="og:site_name"]').content=t.title;
  $('meta[property="og:locale"]').content=lang==='ru'?'ru_RU':'en_US';
  $('link[rel="canonical"]').href=`https://killedbycss.github.io/redbox/${lang==='en'?'en/':''}`;
  $('meta[property="og:url"]').content=$('link[rel="canonical"]').href;
  $('meta[property="og:image:alt"]').content=lang==='ru'?'Ваше новое пространство для творчества. Герой с красной коробкой.':'Your new space for creativity. A character wearing a red box.';
  root.setAttribute('aria-label',lang==='ru'?'Красная коробка — интерактивная история':'Red Box — interactive story');
  text($('#brand'),t.brand);$('#brand').setAttribute('aria-label',t.brand+(lang==='ru'?' — в начало':' — back to start'));
  text($('#visitor-name-label span'),lang==='ru'?'Ваше имя':'Your name');$('#visitor-name').placeholder=lang==='ru'?'Впишите имя':'Enter your name';
  text($('#facet-caption'),lang==='ru'?'Вот что об устройстве говорят те,\nкому оно досталось':'Here is what the people who received it have to say');
  text($('#order'),t.order);text($('#learn'),t.learn);
  [...$('#hero-copy h1').children].forEach((span,i)=>text(span,t.headline[i]));text($('#tagline'),t.tagline);
  for(const [id,key] of [['accessibility','access'],['music','music'],['hand-camera','gestures']])text($('#'+id+' span'),t[key]);
  text($('#pause-motion'),paused?t.resume:t.pause);
  $('#language').textContent=lang==='ru'?'EN':'RU';$('#language').setAttribute('aria-label',`${lang==='ru'?'EN':'RU'} — ${t.language}`);
  $('#language').lang=lang==='ru'?'en':'ru';
  $('#settings').setAttribute('aria-label',t.menu);toggle.setAttribute('aria-label',panel.hidden?t.menu:t.close);
  $('#route-nav').setAttribute('aria-label',lang==='ru'?'Маршрут истории':'Story route');
  [...$('#route-nav').children].forEach((button,i)=>button.setAttribute('aria-label',`${i+1}. ${t.routes[i]}`));
  $('#story-back').setAttribute('aria-label',t.back);$('#story-next').setAttribute('aria-label',t.next);
  text($('.skip-link'),lang==='ru'?'Перейти к текстовой версии':'Skip to the text version');
  text($('#gesture-lab-link'),lang==='ru'?'Тестирование жестов ↗':'Gesture testing ↗');
  $('#gesture-lab-link').href=`./tools/gesture-lab.html?lang=${lang}`;
  text($('#read-title'),t.readTitle);text($('#read-intro'),t.readIntro);text($('#exit-accessibility'),t.readBack);
  text($('#read-language'),lang==='ru'?'English':'Русский');$('#read-language').lang=lang==='ru'?'en':'ru';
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
function language(){lang=lang==='ru'?'en':'ru';const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);translate();document.dispatchEvent(new Event('redbox:language'));}
$('#language').onclick=$('#read-language').onclick=language;
const worlds=$('#worlds'),features=$('#features'),limits=$('#limits-copy');
const shortcuts=$('#shortcuts');
let collapse;
function heroControls(intro){
  clearTimeout(collapse);
  show(shortcuts,intro);
  root.classList.toggle('quick-actions',intro);
  if(!intro)return;
  // The compact hand replaces the three actions after the first invitation.
  collapse=setTimeout(()=>{
    if(shortcuts.matches(':hover,:focus-within'))return;
    root.classList.remove('quick-actions');
  },6500);
}
for(const id of ['hand-camera','accessibility','music']){
  const source=$('#'+id),button=document.createElement('button');
  button.type='button';button.dataset.action=id;
  button.append(source.querySelector('i').cloneNode(true),document.createElement('span'));
  button.onclick=()=>source.click();
  if(source.hasAttribute('aria-pressed')){
    const sync=()=>button.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
    new MutationObserver(sync).observe(source,{attributes:true,attributeFilter:['aria-pressed']});sync();
  }
  shortcuts.append(button);
}
let lastKey='',lastRoute=-1;
function buildEditorial(){
  const en=lang==='en';
  lastKey='';lastRoute=-1;
  for(const button of shortcuts.children)button.lastChild.textContent=$('#'+button.dataset.action+' span').textContent;
  $('#hero-description').textContent=en?'This device is meant for you. Your own creative space where you can make anything.':'Устройство предназначается\nименно вам. Ваш уголок\nдля творчества, в котором\nможно создавать что угодно';
  worlds.replaceChildren();worlds.setAttribute('aria-label',en?'Worlds':'Миры');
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
      const cut=t.features[i].indexOf(en?'An indicator':'однако');
      const accent=document.createElement('span');accent.textContent=t.features[i].slice(cut);
      desc.append(t.features[i].slice(0,cut),accent);
    }else desc.textContent=t.features[i];
    row.append(name,desc);features.append(row);
  }
  limits.replaceChildren();
  for(const [title,items] of t.limits){
    const section=document.createElement('section'),h=document.createElement('h3'),row=document.createElement('div');
    h.className='display-type';h.textContent=title;row.className='limit-row';
    for(const value of items){const p=document.createElement('p');p.textContent=value;row.append(p);}
    section.append(h,row);limits.append(section);
  }
  const note=document.createElement('p');
  note.textContent=en?'Think of the instructions to bring them up at any time':'Инструкцию всегда, можно вызвать, лишь подумав о ней';
  limits.append(note);
}
const routeButtons=[...$('#route-nav').children];
const starts=[0,5300,12600];
function render(s){
  lastState=s;
  if(s.loading){root.dataset.loading='true';lastKey='';return;}
  const en=lang==='en',sec=s.seconds,p=s.progress;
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
  let layout='empty',heading='',description='',quote='',speaker='',feature=-1,world=-1,theme='light',group='';
  if(s.name==='unfolding'){
    if(p<.085)layout='hero';
    else if(p>.57){
      layout='facets';
      heading=en?'Why did this device\ncome to me?':'Почему это устройство\nпопало ко мне?';
      description=en?'Everyone is selected individually. Personal invitations go only to iconic figures of their time.':'Все люди отбираются индивидуально, приглашения высылаются персонально только для культовых людей своего времени';
    }
  }else if(s.name==='orbit'||(s.name==='finale'&&p<.05)){
    layout='quote';
    const index=s.name==='finale'?7:Math.round(p*7);
    if(index===7)quote=en?'now it is your turn':'теперь ваше время';
    else [speaker,quote]=t.quotes[index];
  }else if(s.name==='finale'){
    if(p>.29){
      layout='black';theme='dark';
      heading=en?'You put on the Box\nand now you are in\nyour own reality':'Вы надели коробку\nи теперь вы в собственной\nреальности';
      description=en?'The Box automatically secured itself on your head without any discomfort':'Вы надели коробку на голову\nи она автоматически зафиксировалась\nНикаких дискомфортных ощущений';
    }
  }else if(s.mode==='seated'){
    theme=s.route>=.50?'light':'dark';
    if(s.name==='seated'){
      if(sec<8){
        if(sec>2.85){
          layout='room';heading=en?'Your space\nfor creative solitude':'Ваше пространство\nдля творческого уединения';
          description=en?'Your first visit begins in a living room. Next time, you can choose your own environment.':'При первом запуске вас встречает гостиная,\nно далее вы вольны настраивать своё окружение';
        }
      }else if(sec<19.4){layout='feature';feature=Math.floor((sec-8)/4);}
      else if(sec<26.5){layout='clap';description=t.clap;}
      else if(sec<51.5){
        layout='memory';world=Math.min(2,Math.floor((sec-26.5)/8));
        if(!world)heading=en?'Create worlds\nyou could only\ndream of':'Создавайте миры,\nо которых могли только\nмечтать';
      }else if(sec<58){
        layout='limits';description=t.limitsIntro;group=sec<54.6?'technical':'use';
      }else if(sec>=59.24)layout='screen';
    }else if(s.name==='ascend'){
      if(p>.79)layout='hero';
    }else if(s.name==='delivery'){
      layout='delivery';
      if(p<.64)quote=en?'For millennia I have searched for geniuses to make the world better. At the end of your life, a conversation with me and the mystery of all that exists':'Я уже на протяжении тысячелетий\nищу гениев, чтобы делать мир лучше\nВ конце вашей жизни — диалог со мной\nи тайна всего сущего';
      else if(p<.96){
        heading=en?'Just reach\nyour hands forward':'Лишь протяните\nруки вперёд';
        description=en?'And do not worry\nIt is reversible)':'Не волнуйтесь\nЭто обратимое решение)';
      }
    }else if(s.name==='white-walk'){
      layout=p<.52?'white':'profile';
      description=p<.52?(en?'The device came to you because you are unusual and need a wider view':'Устройство досталось вам, потому что вы необычный человек и вам не хватает собственного кругозора'):(en?'This device is an invitation to play. A true genius never rests on their achievements':'Это устройство — приглашение в игру, потому что настоящий гений никогда не остановится на достигнутом');
    }else if(s.route<.1)layout='screen';
  }
  if(layout==='screen')heading=en?'What comes\nnext?':'Что будет\nдальше?';
  const key=[layout,theme,heading,quote,feature,world,group].join('|');
  if(key===lastKey)return;
  lastKey=key;
  delete root.dataset.loading;
  root.dataset.layout=layout;root.dataset.theme=theme;root.dataset.limitGroup=group;
  const intro=layout==='hero';
  if(toggle.dataset.intro!==String(intro)){
    toggle.dataset.intro=String(intro);
    toggle.innerHTML=intro?`<svg class="intro-hand" viewBox="0 0 24 24" aria-hidden="true">${icons.hand}</svg>`:'<span aria-hidden="true">+</span>';
  }
  show($('#hero-copy'),intro);heroControls(intro);
  show($('#scene-copy'),!!(heading||description));
  show($('#facet-caption'),layout==='facets');
  show($('#visitor-name-label'),layout==='quote'&&!speaker);
  text($('#scene-heading'),heading);text($('#scene-description'),description);
  show($('#portrait-quote'),!!quote);text($('#portrait-quote p'),quote);
  show($('#portrait-quote cite'),!!speaker);text($('#portrait-quote cite'),speaker);
  for(const [i,row] of [...features.children].entries()){
    const visible=i===feature||(feature===1&&i===0);
    if(visible&&row.hidden){enter(row.firstChild);enter(row.lastChild,125);}
    show(row,visible);
  }
  root.dataset.feature=feature;
  show($('#food-mark'),feature===1);
  show(worlds,world>=0);
  if(world!==0)worlds.classList.remove('expanded');
  root.dataset.world=world;
  for(const [i,button] of [...worlds.children].entries())button.setAttribute('aria-current',i===world?'true':'false');
  const credit=world<0?'':(en?'A world by\n':'Такой мир создавал\n')+(en?['Stanley Kubrick','Hayao Miyazaki','J. K. Rowling']:['Стэнли Кубрик','Хаяо Миядзаки','Джоан Роулинг'])[world];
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
    p.textContent=lang==='ru'?'3D-сцена недоступна. Вся история доступна в текстовом виде.':'The 3D scene is unavailable. The complete story is available as text.';
    $('#read-story').prepend(p);
    // A lost context also invalidates the cached render targets. Rebuild
    // everything on retry without interrupting the reader or looping.
    const retry=$('#exit-accessibility');
    retry.textContent=lang==='ru'?'Повторить':'Retry';
    retry.onclick=()=>location.reload();
  },
};
translate();media.addEventListener('change',()=>hooks.invalidate?.());
window.addEventListener('error',event=>{if(/scene\.js/.test(event.filename)&&!lastState)ui.fail(event.error);});
window.addEventListener('unhandledrejection',event=>{if(!lastState)ui.fail(event.reason);});
