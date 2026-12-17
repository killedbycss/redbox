import {palmInput} from './palm-input.js?v=product-4';

const prompts={
  unfold:'Разведите ладони в стороны',box:'Поместите ладони по бокам коробки',scroll:'Ладонь горизонтально. Поднимите кисть или опустите пальцы',orbit:'Вертикальной ладонью влево или вправо',
  snap:'Щёлкните пальцами',clap:'Хлопните в ладоши',memory:'Вертикальной ладонью влево или вправо'
};
const englishPrompts={unfold:'Spread both palms apart',box:'Place your palms beside the box',scroll:'Hold your hand sideways. Lift it or flick your fingers down',orbit:'Move an upright palm left or right',snap:'Snap your fingers',clap:'Clap your hands',memory:'Move an upright palm left or right'};
export function handCamera(action,reset,context,track,options={}){
  const button=document.querySelector('#hand-camera'),hint=document.querySelector('#hand-hint');
  let session,hide;
  const en=()=>document.documentElement.lang==='en';
  function label(title){
    button.title=title;
    const caption=button.querySelector('span');
    if(!caption)button.textContent=title;
    button.setAttribute('aria-label',caption?caption.textContent+' — '+title:title);
  }
  function message(text){
    clearTimeout(hide);
    if(hint.textContent!==text)hint.textContent=text;
    hint.hidden=!text;
  }
  function stop(text=''){
    const old=session;
    session=null;
    old?.worker?.terminate();
    old?.stream?.getTracks().forEach(track=>track.stop());
    if(old)old.video.srcObject=null;
    clearTimeout(old?.timer);
    button.setAttribute('aria-pressed','false');
    label(en()?'Use gestures':'Управлять жестами');
    message(text);
    if(text)hide=setTimeout(()=>message(''),5500);
    reset();
  }
  async function start(){
    const video=options.video??document.createElement('video');
    video.muted=video.playsInline=true;
    const current=session={video};
    const recognize=palmInput();
    reset();
    button.setAttribute('aria-pressed','true');
    label(en()?'Stop camera':'Выключить камеру');
    message(en()?'Starting camera…':'Включаем камеру…');
    const fail=error=>{
      if(current!==session)return;
      console.warn('Hand input:',error);
      stop(error.name==='NotAllowedError'?(en()?'Camera permission denied':'Доступ к камере запрещён'):(en()?'Camera or hand tracking unavailable':'Камера или распознавание недоступны'));
    };
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}
      }});
      if(current!==session){stream.getTracks().forEach(t=>t.stop());return;}
      current.stream=stream;
      stream.getVideoTracks()[0].onended=()=>{if(current===session)stop(en()?'Camera stopped':'Камера отключена');};
      video.srcObject=stream;
      await video.play();
      if(current!==session)return;
      message(en()?'Loading hand tracking…':'Загружаем распознавание…');
      const workerURL=new URL('./hand-worker.js',import.meta.url);
      workerURL.searchParams.set('v','product-3');
      workerURL.searchParams.set('delegate',new URLSearchParams(location.search).get('delegate')||'CPU');
      const worker=current.worker=new Worker(workerURL);
      let sent=0,last=-1,misses=0,stage,feedback=0;
      const schedule=delay=>current.timer=setTimeout(capture,delay);
      const capture=async()=>{
        if(current!==session)return;
        stage=context();
        if(!stage){
          message('');
          schedule(230);
          return;
        }
        if(performance.now()>feedback)message((en()?englishPrompts:prompts)[stage]);
        if(video.currentTime===last){current.timer=setTimeout(capture,12);return;}
        last=video.currentTime;
        sent=performance.now();
        try{
          const ratio=video.videoWidth/video.videoHeight||4/3;
          const width=Math.min(480,video.videoWidth||480);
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
        track(data.landmarks,now);
        const signal=stage===context()&&recognize(data.landmarks,sent,stage,video.videoWidth/video.videoHeight||4/3);
        if(signal&&action(signal)){
          feedback=now+600;
          message((en()?{spread:'Spread',up:'Up',down:'Down',next:'Next',previous:'Previous',snap:'Snap',touch:'Touch',clap:'Clap'}:{spread:'Разведение рук',up:'Вверх',down:'Вниз',next:'Следующая грань',previous:'Предыдущая грань',snap:'Щелчок',touch:'Касание',clap:'Хлопок'})[signal]);
        }
        // A single transferable frame in flight. Never redraw WebGL for detector noise.
        const cost=now-sent;
        schedule(Math.max(4,(misses>6?115:stage==='clap'||stage==='snap'?34:48)-cost));
      };
    }catch(error){fail(error);}
  }
  button.onclick=()=>session?stop():start();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)stop();});
  window.addEventListener('pagehide',()=>{if(session)stop();});
  document.addEventListener('redbox:stop-camera',()=>{if(session)stop();});
  document.addEventListener('redbox:language',()=>label(session?(en()?'Stop camera':'Выключить камеру'):(en()?'Use gestures':'Управлять жестами')));
  return {start,stop,get active(){return !!session;}};
}
