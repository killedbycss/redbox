import {palmInput} from './palm-input.js';

const prompts={
  unfold:'Разведите ладони в стороны',box:'Поместите ладони по бокам коробки',scroll:'Ладонью вверх',orbit:'Ладонью влево или вправо',
  snap:'Щёлкните пальцами или взмахните вверх',clap:'Хлопните в ладоши',memory:'Ладонью влево или вправо'
};
export function handCamera(action,reset,context,track){
  const button=document.querySelector('#hand-camera'),hint=document.querySelector('#hand-hint');
  let session,hide;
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
    button.title='Управлять жестами';
    button.setAttribute('aria-label',button.title);
    message(text);
    if(text)hide=setTimeout(()=>message(''),5500);
    reset();
  }
  async function start(){
    const video=document.createElement('video');
    video.muted=video.playsInline=true;
    const current=session={video};
    const recognize=palmInput();
    reset();
    button.setAttribute('aria-pressed','true');
    button.title='Выключить камеру';
    button.setAttribute('aria-label',button.title);
    message('Включаем камеру…');
    const fail=error=>{
      if(current!==session)return;
      console.warn('Hand input:',error);
      stop(error.name==='NotAllowedError'?'Доступ к камере запрещён':'Камера или распознавание недоступны');
    };
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:'user',width:{ideal:320,max:640},height:{ideal:240,max:480},frameRate:{ideal:12,max:15}
      }});
      if(current!==session){stream.getTracks().forEach(t=>t.stop());return;}
      current.stream=stream;
      stream.getVideoTracks()[0].onended=()=>{if(current===session)stop('Камера отключена');};
      video.srcObject=stream;
      await video.play();
      if(current!==session)return;
      message('Загружаем распознавание…');
      const worker=current.worker=new Worker(new URL('./hand-worker.js',import.meta.url));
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
        if(performance.now()>feedback)message(prompts[stage]);
        if(video.currentTime===last){current.timer=setTimeout(capture,60);return;}
        last=video.currentTime;
        sent=performance.now();
        try{
          const frame=await createImageBitmap(video,{resizeWidth:320,resizeHeight:240});
          if(current!==session){frame.close();return;}
          worker.postMessage({frame,time:sent},[frame]);
        }catch(error){fail(error);}
      };
      worker.onerror=fail;
      worker.onmessage=({data})=>{
        if(current!==session)return;
        if(data.error){fail(data.error);return;}
        if(data.ready){capture();return;}
        const now=performance.now();
        misses=data.landmarks.length?0:misses+1;
        track(data.landmarks,now);
        const signal=stage===context()&&recognize(data.landmarks,sent,stage);
        if(signal&&action(signal)){
          feedback=now+600;
          message({spread:'↔',up:'↑',next:'←',previous:'→',snap:'Щелчок',touch:'Касание',clap:'Хлопок'}[signal]);
        }
        // A single transferable frame in flight. Never redraw WebGL for detector noise.
        const cost=now-sent;
        schedule(Math.max(22,(misses>6?155:84)-cost,cost*.55));
      };
    }catch(error){fail(error);}
  }
  button.onclick=()=>session?stop():start();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session)stop();});
  window.addEventListener('pagehide',()=>{if(session)stop();});
}
