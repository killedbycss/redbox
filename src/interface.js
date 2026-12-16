import {copy} from './copy.js?v=product-3';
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
  if(value&&!ui.reduced&&!element.hidden)element.animate([{opacity:0,transform:'translateY(14px)',filter:'blur(5px)'},{opacity:1,transform:'translateY(0)',filter:'blur(0)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)'});
}
function show(element,value){element.hidden=!value;element.inert=!value;}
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
$('#learn').onclick=()=>hooks.go?.(440,1100);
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
  text($('#visitor-name-label span'),lang==='ru'?'Ваше имя':'Your name');$('#visitor-name').placeholder=lang==='ru'?'Впишите своё имя':'Enter your name';
  text($('#facet-caption'),lang==='ru'?'Вот что об устройстве говорят те, кому оно досталось':'Here is what the people who received it have to say');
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
  if(lastState)render(lastState);
}
function language(){lang=lang==='ru'?'en':'ru';const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);translate();document.dispatchEvent(new Event('redbox:language'));}
$('#language').onclick=$('#read-language').onclick=language;
const names=['aster','tsoi','kojima','pasternak','dostoevsky','musk','socrates'];
function render(s){
  lastState=s;
  let layout='hero',heading='',description='',quote='',feature=-1,credit='',theme='light',limits=false;
  const en=lang==='en';
  if(s.loading){root.dataset.loading='true';return;}
  delete root.dataset.loading;
  if(s.name==='unfolding'&&s.progress>.55){layout='facets';heading=en?'A device\nfor the chosen few':'Это устройство\nтолько для избранных';description=en?'Every person is unique. Invitations are sent personally to remarkable people of their time.':'Все люди отбираются индивидуально, приглашения высылаются персонально только для культовых людей своего времени';}
  if(s.name==='orbit'){
    layout='quote';const index=Math.min(7,Math.round(s.progress*7));
    if(index===7)quote=en?'Now it is your turn':'Теперь ваше время';
    else{const ordered=['aster','tsoi','kojima','pasternak','dostoevsky','musk','socrates'];quote=t.quotes[names.indexOf(ordered[index])]?.[1]??'';}
    if(index===0&&s.progress<.12)quote='';
  }
  if(s.name==='finale'){layout='black';theme=s.progress>.18?'dark':'light';if(s.progress>.18){heading=en?'You found the Box.\nAnd now you are here.':'Вы надели коробку\nи теперь вы здесь';description=en?'The Box is secured in place. A few atmospheric seconds to enter your dimension.':'Вы надели коробку на голову, и она автоматически зафиксировалась. Несколько атмосферных секунд.';}}
  if(s.mode==='seated'){
    theme=s.route>=.50?'light':'dark';layout='room';
    if(s.name==='seated'){
      if(s.seconds<3){heading='';description='';}
      else if(s.seconds<8){heading=en?'Your space\nfor creative solitude':'Ваше пространство\nдля творческого уединения';description=en?'Your first visit begins in a living room. Next time, you can choose your own environment.':'При первом запуске вас встречает гостиная, но далее вы вольны настраивать своё окружение';}
      else if(s.seconds<19.4){layout='feature';feature=Math.min(2,Math.max(0,Math.floor((s.seconds-8)/4)));}
      else if(s.seconds<25.8){layout='clap';description=t.clap;}
      else if(s.seconds<51.5){layout='memory';heading=s.seconds<34.5?(en?'Create worlds\nyou could only\ndream of':'Создавайте миры,\nо которых могли только\nмечтать'):(en?'Ouroboros\nDesk\nHistory':'Уроборос\nСтол\nИстория');const i=Math.min(2,Math.floor((s.seconds-26.5)/8));credit=(en?'A world by\n':'Такой мир создавал\n')+['Стэнли Кубрик','Хаяо Миядзаки','Джоан Роулинг'].map((x,j)=>en?['Stanley Kubrick','Hayao Miyazaki','J. K. Rowling'][j]:x)[Math.max(0,i)];}
      else if(s.seconds<58){layout='limits';limits=true;description=t.limitsIntro;root.dataset.limitGroup=s.seconds<55?'technical':'use';}
      else{layout='screen';heading=en?'What comes\nnext?':'Что будет\nдальше?';}
    }else if(s.name==='ascend'){
      layout='hero';
    }else if(s.name==='delivery'){
      layout='delivery';
      if(s.progress<.68)quote=en?'For millennia I have searched for geniuses to make the world better. At the end of your life — a conversation with me, and the mystery of all that exists.':'Я уже на протяжении тысячелетий ищу гениев, чтобы делать мир лучше. В конце вашей жизни — диалог со мной и тайна всего сущего';
      else if(s.progress<.96){heading=en?'Just reach\nyour hands forward':'Лишь протяните\nруки вперёд';}
      else heading=t.finish;
    }else{layout='white';if(s.name==='white-walk'&&s.progress>.28)description=en?'The device chose you because you are an unusual person. You need a wider view.':'Устройство досталось вам, потому что вы необычный человек и вам не хватает собственного кругозора';else if(s.name==='approach'||s.name==='white-transition')description=en?'This device is an invitation to play. A worthy hero may receive it, but not everyone does.':'Это устройство — приглашение в игру, потому что настоящий герой никогда не остановится на достигнутом';}
  }
  const changed=root.dataset.layout!==layout;
  root.dataset.layout=layout;root.dataset.theme=theme;
  const intro=layout==='hero';
  if(toggle.dataset.intro!==String(intro)){
    toggle.dataset.intro=String(intro);
    toggle.innerHTML=intro?`<svg class="intro-hand" viewBox="0 0 24 24" aria-hidden="true">${icons.hand}</svg>`:'<span aria-hidden="true">+</span>';
  }
  show($('#hero-copy'),layout==='hero');show($('#scene-copy'),!!(heading||description));
  show($('#facet-caption'),layout==='facets');
  show($('#visitor-name-label'),s.name==='orbit'&&s.progress>.93);
  text($('#scene-heading'),heading);text($('#scene-description'),description);
  show($('#portrait-quote'),!!quote);text($('#portrait-quote p'),quote);
  const speaker=$('#portrait-quote cite');
  const orbitIndex=Math.min(6,Math.max(0,Math.round((s.progress||0)*7)));
  const orbitNames=['Ари Астер','Виктор Цой','Хидео Кодзима','Борис Пастернак','Фёдор Достоевский','Илон Маск','Сократ'];
  const englishNames=['Ari Aster','Viktor Tsoi','Hideo Kojima','Boris Pasternak','Fyodor Dostoevsky','Elon Musk','Socrates'];
  speaker.textContent=s.name==='orbit'&&quote?(en?englishNames[orbitIndex]:orbitNames[orbitIndex])+':' : (s.name==='delivery'&&s.progress<.68?(en?'Founder of the Room:':'Основатель комнаты:'):'');
  speaker.hidden=!speaker.textContent;
  show($('#feature-copy'),feature>=0);
  show($('#food-mark'),feature===1);
  if(feature>=0){text($('#feature-label'),t.labels[feature]);text($('#feature-description'),t.features[feature]);}
  show($('#memory-credit'),!!credit);text($('#memory-credit'),credit);
  show($('#limits-copy'),limits);
  if(limits&&$('#limits-copy').dataset.lang!==lang){
    $('#limits-copy').replaceChildren();for(const [a,items] of t.limits){const section=document.createElement('section'),h=document.createElement('h3'),row=document.createElement('div');h.className='display-type';h.textContent=a;row.className='limit-row';for(const value of items){const p=document.createElement('p');p.textContent=value;row.append(p);}section.append(h,row);$('#limits-copy').append(section);}$('#limits-copy').dataset.lang=lang;
  }
  if(limits){const elapsed=s.seconds<55?s.seconds-51.5:s.seconds-55;const section=$('#limits-copy section'+(s.seconds<55?':first-child':':nth-child(2)'));section?.querySelectorAll('.limit-row p').forEach((item,index)=>{item.style.opacity=elapsed>index*.7+.35?'1':'0';item.style.transform=elapsed>index*.7+.35?'translateY(0)':'translateY(18px)';});}
  const route=s.position<5300?0:s.position<12600?1:2;
  const starts=[0,5300,12600],ends=[5300,12600,s.total??17000];
  for(const [i,button] of [...$('#route-nav').children].entries()){
    const active=route===i;button.setAttribute('aria-current',active?'step':'false');
    const fraction=Math.max(0,Math.min(1,(s.position-starts[i])/(ends[i]-starts[i])));
    button.style.setProperty('--progress',`${fraction*100}%`);button.style.setProperty('--fraction',fraction);
    const label=`${i+1}. ${t.routes[i]}${active?', '+Math.round(parseFloat(button.style.getPropertyValue('--progress')))+'%':''}`;
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
  }
  $('#story-back').disabled=s.position<1;$('#story-next').disabled=s.position>=(s.total??17000);
  html.style.colorScheme=theme;
  if(changed)ui.announce(quote||heading||description||(feature>=0?t.labels[feature]:t.routes[route]));
}
export const ui={
  connect(value){hooks=value;},render,
  get reduced(){return reduce||media.matches||reading;},get paused(){return paused;},get reading(){return reading;},get lang(){return lang;},
  announce(value){if(value&&lastAnnouncement!==value){lastAnnouncement=value;$('#scene-status').textContent=value.replaceAll('\n',' ');}},
  fail(error){console.error(error);$('#pixel-wave')?.done?.();html.removeAttribute('data-opening');setReading(true);const p=document.createElement('p');p.role='status';p.textContent=lang==='ru'?'3D-сцена недоступна. Вся история доступна в текстовом виде.':'The 3D scene is unavailable. The complete story is available as text.';$('#read-story').prepend(p);},
};
translate();media.addEventListener('change',()=>hooks.invalidate?.());
window.addEventListener('error',event=>{if(/scene\.js/.test(event.filename)&&!lastState)ui.fail(event.error);});
window.addEventListener('unhandledrejection',event=>{if(!lastState)ui.fail(event.reason);});
