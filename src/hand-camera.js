import {bindWords,copy} from './copy.js?v=product-33';
import {palmInput,palmDrive} from './palm-input.js?v=product-18';

const prompts={end:'Удерживайте кулак, чтобы вернуться',
  'screen-spread':'Ладони рядом, пальцы вверх. Разведите руки',unfold:'Раскройте ладонь или поставьте ладони рядом и разведите их',box:'Поместите ладони по бокам коробки',scroll:'Раскройте ладонь, чтобы идти вперёд. Сожмите кулак, чтобы двигаться назад',
  snap:'Теперь щёлкните пальцами',clap:'Попробуйте хлопнуть перед собой'
};
const englishPrompts={end:'Hold a fist to go back','screen-spread':'Hold palms close, fingers up, then spread them apart',unfold:'Open one palm or spread both hands',box:'Place your palms beside the box',scroll:'Open your hand to move forward. Close your hand to go back',snap:'Snap your fingers',clap:'Clap your hands'};
const spanishPrompts={end:'Mantén el puño cerrado para volver','screen-spread':'Acerca las palmas con los dedos hacia arriba y sepáralas',unfold:'Abre una mano o separa las dos',box:'Pon las palmas a los lados de la caja',scroll:'Abre la mano para avanzar y cierra el puño para volver',snap:'Chasquea los dedos',clap:'Da una palmada'};
const chinesePrompts={end:'握紧拳头并保持即可后退','screen-spread':'掌心相对，指尖朝上，双手靠近后分开',unfold:'张开手掌或向两侧分开双手',box:'将双掌放在盒子两侧',scroll:'张开手掌前进，握拳后退',snap:'打个响指',clap:'拍一下手'};
export function handCamera(action,reset,context,options={}){
  const button=document.querySelector('#hand-camera'),hint=document.querySelector('#hand-hint');
  let session,hide;
  const local=(key,ru,en,es,zh)=>copy[document.documentElement.lang]?.camera?.[key]??({ru,en,es,zh})[document.documentElement.lang]??en;
  function label(title){
    button.title=title;
    const caption=button.querySelector('span');
    if(!caption)button.textContent=title;
    button.setAttribute('aria-label',caption?caption.textContent+' — '+title:title);
  }
  const icon=document.querySelector('#shortcuts [data-action="hand-camera"] i');
  const initial=icon?.innerHTML;
  const paths={
    scroll:'M12 4v16m-7-7 7 7 7-7',
    reverse:'M12 20V4m-7 7 7-7 7 7',
    clap:'M2 12h7l-3-3m3 3-3 3m16-3h-7l3-3m-3 3 3 3M12 3v4m0 10v4',
    snap:'M12 2v5m5 2 4-3M7 9 3 6m3 14 4-8q2-3 3 0l-1 4 5-2v6',
    box:'M6 6h12v12H6zM2 9v6m20-6v6',
    spread:'M10 12H2l4-4m-4 4 4 4m8-4h8l-4-4m4 4-4 4',
    done:'m5 12 5 5 9-10'
  };
  const caption=document.createElement('span');
  const demo=document.createElement('span');
  demo.className='gesture-demo';
  demo.setAttribute('aria-hidden','true');
  hint.replaceChildren(demo,caption);
  let shown;
  function message(text,gesture=''){
    clearTimeout(hide);
    if(document.documentElement.lang==='ru')text=bindWords(text);
    if(caption.textContent!==text)caption.textContent=text;
    hint.hidden=!text;
    if(!icon)return;
    if(!session)gesture='';
    if(gesture===shown)return;
    shown=gesture;
    demo.innerHTML=gesture?gestureArt(gesture):'';
    hint.dataset.cue=gesture;
    icon.innerHTML=gesture?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[gesture]+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>':initial;
  }
  function stop(text=''){
    const old=session;
    session=null;
    delete hint.dataset.gesture;
    old?.worker?.terminate();
    old?.stream?.getTracks().forEach(track=>track.stop());
    if(old)old.video.srcObject=null;
    clearTimeout(old?.timer);
    button.setAttribute('aria-pressed','false');
    label(local('use','Управлять жестами','Use gestures','Usar gestos','手势控制'));
    message(text);
    if(text)hide=setTimeout(()=>message(''),5500);
    reset();
  }
  async function start(){
    const video=options.video??document.createElement('video');
    video.muted=video.playsInline=true;
    const current=session={video};
    const recognize=palmInput(),drive=palmDrive();
    reset();
    button.setAttribute('aria-pressed','true');
    label(local('stop','Выключить камеру','Stop camera','Apagar cámara','关闭摄像头'));
    message(local('starting','Включаем камеру…','Starting camera…','Activando cámara…','正在开启摄像头…'));
    const fail=error=>{
      if(current!==session)return;
      console.warn('Hand input:',error);
      stop(error.name==='NotAllowedError'?(local('denied','Доступ к камере запрещён','Camera permission denied','Acceso a la cámara denegado','未获摄像头权限')):(local('unavailable','Камера или распознавание недоступны','Camera or hand tracking unavailable','Cámara o detección de manos no disponible','摄像头或手势识别不可用')));
    };
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}
      }});
      if(current!==session){stream.getTracks().forEach(t=>t.stop());return;}
      current.stream=stream;
      stream.getVideoTracks()[0].onended=()=>{if(current===session)stop(local('stopped','Камера отключена','Camera stopped','Cámara apagada','摄像头已关闭'));};
      video.srcObject=stream;
      await video.play();
      if(current!==session)return;
      message(local('loading','Загружаем распознавание…','Loading hand tracking…','Cargando detección de manos…','正在加载手势识别…'));
      const workerURL=new URL('./hand-worker.js',import.meta.url);
      workerURL.searchParams.set('v','product-3');
      workerURL.searchParams.set('delegate',new URLSearchParams(location.search).get('delegate')||'CPU');
      const worker=current.worker=new Worker(workerURL);
      let sent=0,last=-1,misses=0,stage,feedback=0;
      const schedule=delay=>current.timer=setTimeout(capture,delay);
      const capture=async()=>{
        if(current!==session)return;
        stage=context();
        if(hint.dataset.gesture!==stage)hint.dataset.gesture=stage;
        if(!stage){
          message('');
          schedule(230);
          return;
        }

        if(video.currentTime===last){current.timer=setTimeout(capture,12);return;}
        last=video.currentTime;
        sent=performance.now();
        try{
          const ratio=video.videoWidth/video.videoHeight||4/3;
          const limit=stage==='scroll'||stage==='end'?384:480;
          const width=Math.round(Math.min(limit,limit*ratio,video.videoWidth||limit));
          const frame=await createImageBitmap(video,{resizeWidth:width,resizeHeight:Math.round(width/ratio)});
          if(current!==session){frame.close();return;}
          worker.postMessage({frame,time:sent},[frame]);
        }catch(error){fail(error);}
      };
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(current!==session)return;
        if(data.error){fail(data.error);return;}
        current.delegate=data.delegate??current.delegate;
        if(data.ready){capture();return;}
        const now=performance.now();
        options.inspect?.({landmarks:data.landmarks,latency:now-sent,stage,video,delegate:current.delegate});
        misses=data.landmarks.length?0:misses+1;
        const currentStage=context();
        const direction=drive(data.landmarks,now,video.videoWidth/video.videoHeight||4/3);
        const speed=stage===currentStage&&(direction<0||stage==='scroll'||(stage==='unfold'&&data.landmarks.length===1))?direction:0;
        options.drive?.(speed,now);
        if(now>feedback){
          const gesture=speed<0||stage==='end'?'reverse':speed>0?'scroll':
            stage==='screen-spread'||stage==='unfold'?'spread':stage;
          const promptsByLanguage=local('prompts',prompts,englishPrompts,spanishPrompts,chinesePrompts);
          message(gesture==='reverse'?promptsByLanguage.end:promptsByLanguage[stage],gesture);
        }
        const signal=stage===currentStage&&recognize(data.landmarks,sent,stage,video.videoWidth/video.videoHeight||4/3);
        if(signal&&action(signal)){
          feedback=now+600;
          message(local('signals',{spread:'Разведение рук',up:'Вверх',down:'Вниз',snap:'Щелчок',touch:'Касание',clap:'Хлопок'},{spread:'Spread',up:'Up',down:'Down',snap:'Snap',touch:'Touch',clap:'Clap'},
            {spread:'Manos separadas',snap:'Chasquido',touch:'Contacto',clap:'Palmada'},
            {spread:'双手分开',snap:'响指',touch:'触碰',clap:'拍手'})[signal],'done');
        }
        // A single transferable frame in flight. Never redraw WebGL for detector noise.
        const fast=stage==='clap'||stage==='snap';
        const interval=misses>6?115:fast?34:64;
        // Leave CPU headroom on machines where inference itself takes a full frame.
        schedule(Math.max(fast?4:12,interval-(performance.now()-sent)));
      };
    }catch(error){fail(error);}
  }
  button.onclick=()=>session?stop():start();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)stop();});
  window.addEventListener('pagehide',()=>{if(session)stop();});
  document.addEventListener('redbox:stop-camera',()=>{if(session)stop();});
  document.addEventListener('redbox:language',()=>label(session?(local('stop','Выключить камеру','Stop camera','Apagar cámara','关闭摄像头')):(local('use','Управлять жестами','Use gestures','Usar gestos','手势控制'))));
  return {start,stop,get active(){return !!session;}};
}

// Mirror the second hand around the centre of the illustration.
function gestureArt(cue){
  const palm='<path d="M12 38C9 36 8 32 6 29L2 22Q1 18 5 19L10 24V9Q12 5 14 9V20 4Q16 0 18 4V19 6Q20 2 22 6V20 11Q24 7 26 11V27Q26 34 22 38Z"/>';
  const fist='<path d="M9 37 5 29V17Q7 12 11 15Q13 10 17 13Q20 10 23 15Q28 14 28 20V28L24 37Z"/><path d="M5 23Q10 19 19 21Q21 24 17 26H12M11 15V20M17 13V19M23 15V22"/>';
  const snap='<path d="M10 37 4 26Q2 22 6 21L11 23 7 12Q7 7 11 10L17 19 20 9Q22 5 24 10L22 20Q28 18 28 24L25 37Z"/><path d="M11 23 17 19M18 26 22 20"/><path class="spark" d="M15 5V1M6 6 3 3M25 4 28 1"/>';
  const edge='<path d="M8 38 12 29 15 18 20 5Q22 1 24 5L23 18 26 15Q29 14 28 18L25 28 21 34 20 38M23 18 20 25M15 18 19 11"/>';
  const pair=['box','spread','clap'].includes(cue);
  const hand='<g class="demo-hand">'+(cue==='spread'?edge:cue==='snap'?snap:cue==='reverse'?fist:palm)+'</g>';
  const body=pair?hand+'<g transform="translate(72 0) scale(-1 1)">'+hand+'</g>':'<g transform="translate(21 0)">'+hand+'</g>';
  return '<svg viewBox="0 0 72 42" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">'+
    (cue==='box'?'<rect x="27" y="12" width="18" height="18"/>':'')+
    (cue==='done'?'<path d="m25 22 8 8 16-18"/>':body)+'</svg>';
}
