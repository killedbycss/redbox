// A stereo master bus preserves the supplied recording's channel image.
// Playback begins only in a user gesture; never change the system volume.
export function createScore(button,onChange){
  const track=new Audio(new URL('../assets/Lopkerjo - Lotus Quiet.mp3',import.meta.url));
  track.preload='none';
  let context,gain,pan,envelope,balance=0,enabled=false,operation=0;
  const ramp=(value,seconds=.8)=>{
    if(!gain)return;
    const now=context.currentTime;
    gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);
    gain.gain.linearRampToValueAtTime(value,now+seconds);
  };
  // Separate loop fades from the manual volume switch.
  function fadeEnds(){
    if(!envelope||!Number.isFinite(track.duration))return;
    const now=context.currentTime,left=track.duration-track.currentTime;
    const volume=envelope.gain;
    volume.cancelScheduledValues(now);
    volume.setValueAtTime(Math.min(1,track.currentTime/2,left/3),now);
    if(left>3){
      volume.linearRampToValueAtTime(1,now+Math.max(0,2-track.currentTime));
      volume.setValueAtTime(1,now+left-3);
    }
    volume.linearRampToValueAtTime(0,now+left);
  }
  track.addEventListener('playing',fadeEnds);
  track.addEventListener('durationchange',fadeEnds);
  track.addEventListener('ended',()=>{
    if(enabled&&!document.hidden){track.currentTime=0;track.play().catch(()=>set(false));}
  });
  function speakers(seconds){
    const t=seconds-8;
    const next=t>0&&t<14.37?.72*Math.sin(t*Math.PI/2)*Math.min(1,t/1.45,(14.37-t)/1.75):0;
    if(next===balance)return;
    balance=next;
    if(pan)pan.pan.setTargetAtTime(next,context.currentTime,.095);
  }
  async function set(value){
    const token=++operation;
    if(value){
      try{
        context??=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'playback'});
        if(!gain){
          const source=context.createMediaElementSource(track);
          const compressor=context.createDynamicsCompressor();
          compressor.threshold.value=-12;compressor.knee.value=18;compressor.ratio.value=2;
          compressor.attack.value=.035;compressor.release.value=.4;
          gain=context.createGain();gain.gain.value=0;
          envelope=context.createGain();envelope.gain.value=0;
          pan=context.createStereoPanner();pan.pan.value=balance;
          source.connect(pan).connect(compressor).connect(envelope).connect(gain).connect(context.destination);
        }
        await context.resume();await track.play();
        if(token!==operation){track.pause();return;}
        enabled=true;ramp(.68,1.4);
      }catch(error){enabled=false;onChange?.(false,error);}
    }else{
      enabled=false;ramp(0,.4);
      setTimeout(()=>{if(!enabled)track.pause();},450);
    }
    button.setAttribute('aria-pressed',String(enabled));onChange?.(enabled);
  }
  button.addEventListener('click',()=>set(!enabled));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){ramp(0,.15);track.pause();}
    else if(enabled)track.play().then(()=>ramp(.68,1)).catch(()=>set(false));
  });
  window.addEventListener('pagehide',()=>track.pause());
  return {set,speakers,get enabled(){return enabled;}};
}
