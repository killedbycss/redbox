// Classic worker: the MediaPipe WASM loader uses importScripts.
let detector;
async function start(){
  const root=new URL('../vendor/mediapipe/',self.location.href);
  const {HandLandmarker,FilesetResolver}=await import(new URL('vision_bundle.mjs',root).href);
  detector=await HandLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks(new URL('wasm',root).href),{
      baseOptions:{modelAssetPath:new URL('hand_landmarker.task',root).href,delegate:'CPU'},
      canvas:new OffscreenCanvas(1,1),runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.49,minHandPresenceConfidence:.46,minTrackingConfidence:.46
    });
  postMessage({ready:true});
}
self.onmessage=async ({data})=>{
  const {frame,time}=data;
  try{
    const result=detector.detectForVideo(frame,time);
    postMessage({landmarks:result.landmarks});
  }catch(error){postMessage({error:String(error)});}
  finally{frame.close();}
};
start().catch(error=>postMessage({error:String(error)}));
