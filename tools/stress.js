// No camera, microphone, signalling server or remote peer. This diagnostic
// exercises a local 720p WebRTC encoder/decoder and hand inference on
// generated frames; it is not a measurement of a real conference service.
const button=document.querySelector('#start'),status=document.querySelector('#status');
let running=false,worker,timer,animation,stream,local,remote,count=0,latencies=[],lastVideo=0,delegate;
async function start(){
  if(running)return stop();running=true;button.textContent='Stop';
  const picture=document.createElement('canvas');picture.width=1280;picture.height=720;
  const ctx=picture.getContext('2d',{alpha:false});
  function draw(now){
    if(!running)return;
    if(now-lastVideo>=32){
      lastVideo=now;ctx.fillStyle='#938579';ctx.fillRect(0,0,1280,720);
      for(let i=0;i<34;i++){ctx.fillStyle=`hsl(${i*17+now*.01} 40% 40%)`;ctx.fillRect((i*73+now*.05)%1400-100,(i*67)%700,180,120);}
      ctx.fillStyle='#e2d4c4';ctx.beginPath();ctx.ellipse(640+Math.sin(now*.001)*60,270,120,155,0,0,Math.PI*2);ctx.fill();ctx.fillRect(440,440,400,280);
    }
    animation=requestAnimationFrame(draw);
  }
  draw(performance.now());stream=picture.captureStream(30);
  local=new RTCPeerConnection({iceServers:[]});remote=new RTCPeerConnection({iceServers:[]});
  const gathered=peer=>peer.iceGatheringState==='complete'?Promise.resolve():new Promise(resolve=>{
    const done=()=>{if(peer.iceGatheringState==='complete'){peer.removeEventListener('icegatheringstatechange',done);resolve();}};
    peer.addEventListener('icegatheringstatechange',done);setTimeout(resolve,5000);
  });
  remote.ontrack=e=>{const video=document.querySelector('#remote');video.srcObject=e.streams[0];video.play().catch(()=>{});};
  for(const track of stream.getTracks())local.addTrack(track,stream);
  // Prefer the common hardware-accelerated conference codec when available.
  // Keep every advertised codec as a fallback and record the negotiated one.
  const codecs=RTCRtpSender.getCapabilities('video')?.codecs??[];
  const h264=codecs.filter(codec=>codec.mimeType.toLowerCase()==='video/h264');
  if(h264.length)local.getTransceivers()[0]?.setCodecPreferences?.([...h264,...codecs.filter(codec=>!h264.includes(codec))]);
  const offer=await local.createOffer();await local.setLocalDescription(offer);await gathered(local);await remote.setRemoteDescription(local.localDescription);
  const answer=await remote.createAnswer();await remote.setLocalDescription(answer);await gathered(remote);await local.setRemoteDescription(remote.localDescription);
  await new Promise((resolve,reject)=>{
    const check=()=>{if(local.connectionState==='connected'){clearTimeout(deadline);local.removeEventListener('connectionstatechange',check);resolve();}};
    const deadline=setTimeout(()=>{local.removeEventListener('connectionstatechange',check);reject(new Error('WebRTC did not connect. The conference workload has not been validated.'));},10000);
    local.addEventListener('connectionstatechange',check);check();
  });
  worker=new Worker(new URL('../src/hand-worker.js?delegate=CPU&v=product-3',import.meta.url));
  const send=async()=>{if(!running)return;const frame=await createImageBitmap(picture,{resizeWidth:320,resizeHeight:240});worker.postMessage({frame,time:performance.now()},[frame]);};
  let sent;
  worker.onmessage=({data})=>{
    if(!running)return;
    if(data.error){status.textContent=data.error;return;}
    delegate=data.delegate??delegate;
    if(sent){latencies.push(performance.now()-sent);count++;}
    timer=setTimeout(()=>{sent=performance.now();send();},84);
    status.textContent=` ${count} inferences · mean ${latencies.length?(latencies.reduce((a,b)=>a+b)/latencies.length).toFixed(1):'—'} ms · ${local.connectionState}`;
  };
}
function stop(){running=false;button.textContent='Start synthetic load';clearTimeout(timer);cancelAnimationFrame(animation);worker?.terminate();stream?.getTracks().forEach(t=>t.stop());local?.close();remote?.close();}
button.onclick=()=>start().catch(error=>{status.textContent=String(error);stop();});
window.redboxStress={start,stop,async report(){const stats=remote?await remote.getStats():[];const video=[...stats.values()].find(s=>s.type==='inbound-rtp'&&(s.kind==='video'||s.mediaType==='video'||s.frameWidth));return {running,connection:local?.connectionState,ice:local?.iceConnectionState,delegate,inferences:count,meanInferenceMs:latencies.length?latencies.reduce((a,b)=>a+b)/latencies.length:null,video:video?{codec:stats.get(video.codecId)?.mimeType,framesDecoded:video.framesDecoded,framesPerSecond:video.framesPerSecond,frameWidth:video.frameWidth,frameHeight:video.frameHeight}:null};}};
window.addEventListener('pagehide',stop);
