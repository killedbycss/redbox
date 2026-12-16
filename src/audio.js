// A stereo master bus preserves the supplied recording's channel image.
// Playback begins only in a user gesture; never change the system volume.
export function createScore(button,onChange){
  const track=new Audio(new URL('../assets/ad_astra_08. Max Richter - Journey Sequence.mp3',import.meta.url));
  track.preload='none';track.loop=true;
  let context,gain,enabled=false,operation=0;
  const ramp=(value,seconds=.8)=>{
    if(!gain)return;
    const now=context.currentTime;
    gain.gain.cancelScheduledValues(now);gain.gain.setValueAtTime(gain.gain.value,now);
    gain.gain.linearRampToValueAtTime(value,now+seconds);
  };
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
          source.connect(compressor).connect(gain).connect(context.destination);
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
  return {set,get enabled(){return enabled;}};
}
