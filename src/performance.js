// Opt-in diagnostics only: no instrumentation or GPU queries on normal visits.
export function monitor(renderer){
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const raf=window.requestAnimationFrame.bind(window),frames=[],queries=[];
  const gpuTimes=[];
  const longTasks=[];
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    new PerformanceObserver(list=>{
      for(const entry of list.getEntries())longTasks.push({start:entry.startTime,duration:entry.duration});
      while(longTasks.length>600)longTasks.shift();
    }).observe({type:'longtask'});
  }
  const panel=document.createElement('pre');
  panel.style.cssText='position:fixed;left:8px;top:8px;z-index:9999;margin:0;padding:10px;background:#000c;color:#fff;font:12px/1.5 monospace;pointer-events:none';
  document.body.append(panel);
  renderer.info.autoReset=false;
  let last,lastPanel=0,lastPoll=0,sample=0,total=0,idleRequested=false;
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const powerPreference=gl.getContextAttributes()?.powerPreference;
  const percentile=(values,p)=>{
    if(!values.length)return null;
    const sorted=values.slice().sort((a,b)=>a-b);
    return +sorted[Math.max(0,Math.ceil(sorted.length*p)-1)].toFixed(2);
  };
  function report(){
    const intervals=frames.map(f=>f.interval).filter(v=>v>0);
    const average=intervals.reduce((a,b)=>a+b,0)/intervals.length;
    return {
      gpu,
      drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],devicePixelRatio:devicePixelRatio,
      powerPreference,
      totalFrames:total,windowFrames:frames.length,
      fps:intervals.length?+(1000/average).toFixed(1):null,
      frameP50:percentile(intervals,.5),frameP95:percentile(intervals,.95),
      cpuP95:percentile(frames.map(f=>f.cpu),.95),gpuP95:percentile(gpuTimes,.95),gpuSamples:gpuTimes.length,
      maxCalls:frames.length?Math.max(...frames.map(f=>f.calls)):0,
      maxTriangles:frames.length?Math.max(...frames.map(f=>f.triangles)):0,
      longTasks:longTasks.length,longTaskMaxMs:longTasks.length?+Math.max(...longTasks.map(t=>t.duration)).toFixed(2):0,
      geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
      targetFrameMs:16.67,targetWith20PercentReserveMs:13.33,
      note:'Rolling 600 frames. CPU/GPU times overlap; do not add them. GPU null means timer unavailable. Frame intervals include browser scheduling.'
    };
  }
  function poll(){
    if(!ext)return;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
      for(const {query} of queries)gl.deleteQuery(query);
      queries.length=gpuTimes.length=0;return;
    }
    while(queries.length&&gl.getQueryParameter(queries[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {query,rendered}=queries.shift();
      if(rendered){gpuTimes.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);if(gpuTimes.length>60)gpuTimes.shift();}
      gl.deleteQuery(query);
    }
  }
  window.requestAnimationFrame=callback=>raf(now=>{
    // Driver queries can themselves stall the graphics pipeline. Sample GPU
    // time every tenth callback and retrieve results at most twice a second.
    if(now-lastPoll>500){poll();lastPoll=now;}
    renderer.info.reset();
    const query=ext&&++sample%10===0&&queries.length<8?gl.createQuery():null;
    if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    idleRequested=false;
    const start=performance.now();
    try{callback(now);}finally{
      const cpu=performance.now()-start,calls=renderer.info.render.calls;
      if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push({query,rendered:calls>0});}
      if(calls>0){
        frames.push({interval:last===undefined?0:now-last,cpu,calls,triangles:renderer.info.render.triangles});
        last=idleRequested?undefined:now;total++;if(frames.length>600)frames.shift();
      }
      if(now-lastPanel>1000){
        lastPanel=now;const r=report();
        panel.textContent=`${r.fps??'—'} FPS | frame p95 ${r.frameP95??'—'} ms\nCPU p95 ${r.cpuP95??'—'} | GPU p95 ${r.gpuP95??'—'} ms\n${r.drawingBuffer.join(' × ')} | calls ≤ ${r.maxCalls}\n60 FPS + 20% reserve: ≤ 13.33 ms\nConsole: redboxPerf.report() / .download()`;
      }
    }
  });
  const reset=()=>{frames.length=gpuTimes.length=longTasks.length=0;last=undefined;total=0;};
  document.addEventListener('visibilitychange',()=>{last=undefined;});
  window.redboxPerf={report,reset,idle(){idleRequested=true;},download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='redbox-performance.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }};
}
