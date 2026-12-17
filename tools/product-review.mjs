// Run only against an isolated test browser. See PRODUCT-REVIEW.md.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const base=process.env.RB_URL||'http://127.0.0.1:8765/';
const output=process.env.RB_OUTPUT||path.join(os.tmpdir(),'redbox-review');
const endpoint=process.env.RB_CDP||'http://127.0.0.1:9456';
for(const tab of await(await fetch(endpoint+'/json')).json())if(tab.type==='page'&&tab.url.startsWith(base))await fetch(endpoint+'/json/close/'+tab.id);
await fs.mkdir(output,{recursive:true});
async function connect(query=''){
 const tab=await(await fetch(endpoint+'/json/new?'+encodeURIComponent('about:blank'),{method:'PUT'})).json();const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
 let n=0;const pending={},errors=[];ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){pending[d.id]?.(d.result??d.error);delete pending[d.id];}else if(d.method==='Runtime.exceptionThrown'){errors.push(d.params.exceptionDetails);console.log('ERROR',JSON.stringify(d.params.exceptionDetails).slice(0,2000));}else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')console.log('CONSOLE',JSON.stringify(d.params.args).slice(0,2000));};
 const send=(method,params={})=>new Promise(r=>{pending[++n]=r;ws.send(JSON.stringify({id:n,method,params}));});
 const run=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??JSON.stringify(result));return result.result?.value;};
 await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});if(mode==='mobile'){
   await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true});
 }else if(!process.env.RB_NATIVE)await send('Emulation.setDeviceMetricsOverride',{width:1536,height:1000,deviceScaleFactor:Number(process.env.RB_DPR||1),mobile:false});
 await send('Page.navigate',{url:mode==='stress'?new URL('tools/stress.html',base).href:base+'?review=1'+query});await send('Page.bringToFront');const begun=Date.now();let progress=-1;while(!await run(mode==='stress'?'document.querySelector("#app")?.contentWindow?.redboxReview?.ready??false':'window.redboxReview?.ready??false')){if(mode==='mobile'){
   const current=await run('Number(document.querySelector("#pixel-wave")?.getAttribute("aria-valuenow")??(window.redboxReview?.ready?100:0))');
   if(current<progress)throw Error('Non-monotonic progress');
   if(current!==progress)console.log(Date.now()-begun,current);
   progress=current;
 }
 if(mode!=='stress'&&await run('!!document.querySelector("#load-error,#scene-error")'))throw Error('Scene startup failed');
 if(Date.now()-begun>180000)throw Error('Loading timed out');await new Promise(r=>setTimeout(r,300));}
 if(mode!=='mobile')await run('document.querySelector("#pixel-wave")?.done();document.head.insertAdjacentHTML("beforeend","<style>*,*::after{animation:none!important;transition:none!important}</style>")');
 return {tab,send,run,errors,ws,loadMs:Date.now()-begun};
}
const mode=process.argv[2]||'visual';const c=await connect(mode==='low'?'&quality=low':process.env.RB_QUALITY?'&quality='+process.env.RB_QUALITY:'');
console.log('output',output);console.log('loaded',c.loadMs, mode==='stress'?{scenario:'720p WebRTC + CPU hand inference'}:await c.run('({size:[innerWidth,innerHeight,scene.width,scene.height],quality:document.documentElement.dataset.quality,dpr:devicePixelRatio,visibility:document.visibilityState,focused:document.hasFocus(),gpu:(()=>{const gl=redboxReview.renderer.getContext(),e=gl.getExtension("WEBGL_debug_renderer_info");return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)})()})'));
async function seek(position){await c.run(`redboxReview.seek(${position})`);await new Promise(r=>setTimeout(r,200));}
async function screenshot(name){await c.run('document.getAnimations().filter(a=>Number.isFinite(a.effect.getTiming().iterations)).forEach(a=>a.finish())');await fs.writeFile(path.join(output,name+'.png'),Buffer.from((await c.send('Page.captureScreenshot',{format:'png'})).data,'base64'));}
if(mode==='mobile'){
 const check=(ok,message)=>{if(!ok)throw Error(message);};
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 const ready=await c.run('performance.now()');
 await c.run('new Promise(resolve=>{function tick(){if(!document.documentElement.hasAttribute("data-opening"))resolve(true);else requestAnimationFrame(tick)}tick()})');
 await delay(1050);
 await screenshot('hero');
 check(await c.run('document.querySelector("#hero-copy").offsetHeight>0||document.querySelector("#learn").offsetWidth>0'),'Missing hero');
 await c.run('document.querySelector("#learn").click()');await delay(2050);
 check(await c.run('experience.dataset.layout==="facets"'),'First action');
 await seek(1400);
 await c.run('window.dispatchEvent(new WheelEvent("wheel",{deltaX:90,deltaY:0,cancelable:true}))');
 await delay(900);check(await c.run('scrollY===1400'),'Trackpad changed portrait');
 for(const pos of [1400,3114,4400,5120,5780,5920,6700,7050,7340,8200,9000,9800,11000,11380,12300,13400,13770,14700,15360,16230,17000]){
   await seek(pos);await delay(240);
   check(await c.run('document.documentElement.scrollWidth<=innerWidth'),'Horizontal overflow '+pos);
   if(pos===6700)check(await c.run('(()=>{const a=document.querySelector("#food-mark"),b=a.getBoundingClientRect();return a.href==="https://mreznikk.github.io/Landing-isocut/"&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===a})()'),'Food link');
   if(pos===9000){
     await c.run('document.querySelector("#worlds button:last-child").click()');await delay(1500);
     check(await c.run('experience.dataset.world==="2"'),'World switch');
   }
   if(pos===11380){
     for(const height of [770,742,796,844]){
       await c.send('Emulation.setDeviceMetricsOverride',{width:390,height,deviceScaleFactor:3,mobile:true});await delay(320);
       const result=await c.run('(()=>{const r=document.querySelector("#scene-heading").getBoundingClientRect();return [scrollY,r.x+r.width/2,innerWidth/2,experience.dataset.layout]})()');
       console.log('resize',height,result);
       check(result[0]===pos&&Math.abs(result[1]-result[2])<2&&result[3]==='screen','Screen projection');
     }
   }
   if([3114,6700,11000,11380,15360,16230,17000].includes(pos))await screenshot(String(pos));
 }
 const late=await c.run(`performance.getEntriesByType('resource').filter(e=>e.startTime>${ready}&&/\\.(png|jpg|webp|glb|woff2)/.test(e.name)).map(e=>e.name)`);
 console.log('late',late);check(!late.length&&!c.errors.length,'Late assets or script errors');
}else if(mode==='visual'||mode==='low'){
 for(const [name,position] of [['hero',0],['facets',1330],['aster',1400],['black',4450],['snap',5150],['sit',5880],['sound',6200],['food',6700],['books',7000],['clap',7360],['orbit',8250],['desk',9050],['station',9850],['return',10400],['screen',11380],['walk',12600],['white',13500],['handoff',14500],['gift',15360],['pixels',15750],['hold',15800],['ascent',16400],['final',17000]]){await seek(position);await screenshot(mode+'-'+name);}
 await c.run('document.querySelector("#order").click()');await new Promise(r=>setTimeout(r,1000));console.log('order',await c.run('({scrollY,phase:document.querySelector("#experience").dataset.phase})'));
 await c.run('document.querySelector("#language").click()');await seek(0);await screenshot('english');
 await c.run('document.querySelector("#accessibility").click()');console.log('a11y',await c.run('({focus:document.activeElement.id,reading:!document.querySelector("#read-story").hidden,sceneInert:document.querySelector("#experience").inert,headings:[...document.querySelectorAll("#read-story h1,#read-story h2")].map(n=>n.textContent)})'));await screenshot('accessible');await c.run('document.querySelector("#exit-accessibility").click()');
 await c.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 for(const [name,p] of [['hero',0],['facets',1330],['food',6700],['station',9850],['gift',15360]]){await seek(p);await screenshot('mobile-'+name);}
 console.log('overflow',await c.run('document.documentElement.scrollWidth>innerWidth'));
}else if(mode==='perf'){
 const reports=[];
 for(const [name,from,to] of [['facets',0,1400],['orbit',1400,4400],['seated',6100,7500],['memories',8000,10400],['white',12700,13500],['delivery',14400,17000]]){
 await seek(from);await new Promise(r=>setTimeout(r,1000));
 await c.run('redboxReview.reset()');const report=await c.run(`new Promise(resolve=>{const renderer=redboxReview.renderer;let start,last;const intervals=[],work=[];let calls=0;function step(now){start??=now;const f=Math.min(1,(now-start)/6500);if(last)intervals.push(now-last);last=now;const begin=performance.now();redboxReview.seek(${from}+(${to}-${from})*f);work.push(performance.now()-begin);calls++;if(f<1)requestAnimationFrame(step);else{intervals.sort((a,b)=>a-b);resolve({name:${JSON.stringify(name)},buffer:[scene.width,scene.height],frames:calls,fps:1000/(intervals.reduce((a,b)=>a+b,0)/intervals.length),p95:intervals[Math.floor(intervals.length*.95)],textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries})}}requestAnimationFrame(step)})`);await new Promise(r=>setTimeout(r,100));Object.assign(report,await c.run('redboxReview.stats()'));reports.push(report);console.log(report);
 }
 await fs.writeFile(path.join(output,'performance.json'),JSON.stringify(reports,null,2));
}else if(mode==='audit'){
 await c.run(await fs.readFile(process.env.AXE_PATH||path.join(os.tmpdir(),'redbox-audit/node_modules/axe-core/axe.min.js'),'utf8'));
 const reports=[];
 for(const [name,position] of [['hero',0],['quote',1400],['room',6600],['gift',15360],['final',17000]]){await seek(position);const r=await c.run('axe.run().then(r=>({violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),passes:r.passes.length}))');reports.push({name,...r});console.log(name,JSON.stringify(r));}
 await c.run('document.querySelector("#settings-toggle").click()');reports.push({name:'menu',...await c.run('axe.run().then(r=>({violations:r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))}))')});
 await c.run('document.querySelector("#accessibility").click()');const accessible=await c.run('axe.run().then(r=>({violations:r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),passes:r.passes.length}))');reports.push({name:'accessible',...accessible});console.log('accessible',JSON.stringify(accessible));
 await fs.writeFile(path.join(output,'accessibility.json'),JSON.stringify(reports,null,2));
 await c.run('document.querySelector("#exit-accessibility").click();document.querySelector("#settings-toggle").click();document.querySelector("#settings-toggle").focus()');
 await c.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});await c.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape'});
 const controls={escape:await c.run('({closed:document.querySelector("#settings-panel").hidden,focus:document.activeElement.id})')};
 await c.send('Runtime.evaluate',{expression:'document.querySelector("#music").click()',userGesture:true});await new Promise(r=>setTimeout(r,1500));controls.musicStarted=await c.run('document.querySelector("#music").getAttribute("aria-pressed")');
 await c.run('document.querySelector("#music").click()');controls.musicStopped=await c.run('document.querySelector("#music").getAttribute("aria-pressed")');
 await fs.writeFile(path.join(output,'controls.json'),JSON.stringify(controls,null,2));console.log('controls',controls);
}else if(mode==='stress'){
 while(!await c.run('document.querySelector("#app")?.contentWindow?.redboxReview?.ready??false'))await new Promise(r=>setTimeout(r,300));
 try{await c.run('redboxStress.start()');}catch(error){const diagnostics=await c.run('redboxStress.report()');await fs.writeFile(path.join(output,'stress.json'),JSON.stringify({valid:false,reason:error.message,diagnostics},null,2));console.log('Stress workload not validated:',error.message,diagnostics);await c.run('redboxStress.stop()');c.ws.close();await fetch(endpoint+'/json/close/'+c.tab.id);process.exit(1);}await new Promise(r=>setTimeout(r,7000));
 const reports=[];
 for(const [name,from,to] of [['orbit',1400,4400],['memories',8000,10400],['delivery',14400,17000]]){
 await c.run('document.querySelector("#app").contentWindow.redboxReview.reset()');const r=await c.run(`new Promise(resolve=>{const app=document.querySelector('#app').contentWindow;let start,last;const intervals=[];function frame(now){start??=now;if(last)intervals.push(now-last);last=now;const f=Math.min(1,(now-start)/6500);app.redboxReview.seek(${from}+(${to}-${from})*f);if(f<1)requestAnimationFrame(frame);else{intervals.sort((a,b)=>a-b);resolve({name:${JSON.stringify(name)},fps:1000/(intervals.reduce((a,b)=>a+b)/intervals.length),p95:intervals[Math.floor(intervals.length*.95)]});}}requestAnimationFrame(frame);})`);Object.assign(r,await c.run('document.querySelector("#app").contentWindow.redboxReview.stats()'));reports.push(r);console.log(r);
 }
 const load=await c.run('redboxStress.report()');console.log('load',load);await fs.writeFile(path.join(output,'stress.json'),JSON.stringify({valid:load.connection==='connected'&&load.video?.framesDecoded>0,reports,load},null,2));await c.run('redboxStress.stop()');
}else if(mode==='head'){
 await seek(300);await screenshot('gpu-head');
 await fetch(endpoint+'/json/close/'+c.tab.id);c.ws.close();
 const d=await connect('&head=cpu');await d.run('redboxReview.seek(300)');await new Promise(r=>setTimeout(r,300));await fs.writeFile(path.join(output,'cpu-head.png'),Buffer.from((await d.send('Page.captureScreenshot',{format:'png'})).data,'base64'));d.ws.close();
}
console.log('errors',c.errors.length);c.ws.close();if(!process.env.RB_KEEP_TAB)await fetch(endpoint+'/json/close/'+c.tab.id);
