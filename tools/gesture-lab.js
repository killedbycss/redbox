import {handCamera} from '../src/hand-camera.js?v=product-13';
const $=s=>document.querySelector(s),english=new URLSearchParams(location.search).get('lang')==='en';
const labels=english?{spread:'Spread',up:'Up',down:'Down',snap:'Snap',touch:'Touch',clap:'Clap'}:{spread:'Разведение рук',up:'Вверх',down:'Вниз',snap:'Щелчок',touch:'Касание',clap:'Хлопок'};
if(english){document.querySelector('a').textContent='← Red Box';$('#log').setAttribute('aria-label','Recognised gestures');document.documentElement.lang='en';document.title='Red Box — gesture lab';$('#lab-title').textContent='Gesture lab';$('#privacy').textContent='Video stays in your browser. Nothing is recorded or sent. Keep your palms and wrists visible, with even lighting. Leaving this page stops the camera.';$('#scenario-label').textContent='Scenario';$('#hand-camera').textContent='Start camera';$('#clear').textContent='Clear log';[...$('#scenario').options].forEach((o,i)=>o.textContent=['Scroll','Unfold facets','Snap','Clap','Enter the screen','Touch the box'][i]);}
const canvas=$('#landmarks'),ctx=canvas.getContext('2d');
const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
let last=0,direction=0;
function inspect({landmarks,latency,stage,delegate}){

  ctx.clearRect(0,0,640,480);ctx.lineWidth=3;
  for(const [index,points] of landmarks.entries()){
    ctx.strokeStyle=ctx.fillStyle=index?'#7ed5ce':'#ffce98';
    for(const edge of edges){ctx.beginPath();edge.forEach((id,i)=>ctx[i?'lineTo':'moveTo'](points[id].x*640,points[id].y*480));ctx.stroke();}
    for(const p of points){ctx.beginPath();ctx.arc(p.x*640,p.y*480,4,0,Math.PI*2);ctx.fill();}
  }
  const now=performance.now();$('#metrics').textContent=`${english?'Hands':'Руки'}: ${landmarks.length} · ${latency.toFixed(0)} ms · ${last?(1000/(now-last)).toFixed(1):'—'} ${english?'detections/s':'распознаваний/с'} · ${delegate} · ${stage}`;last=now;
}
handCamera(signal=>{

  $('#signal').textContent=labels[signal];const li=document.createElement('li');li.textContent=`${new Date().toLocaleTimeString(english?'en':'ru')} — ${labels[signal]}`;$('#log').prepend(li);while($('#log').children.length>30)$('#log').lastElementChild.remove();return true;
},()=>{ctx.clearRect(0,0,640,480);last=0;},()=>$('#scenario').value,{video:$('#camera-preview'),inspect,drive(value){
  if($('#scenario').value!=='scroll'||value===direction)return;
  direction=value;


  $('#signal').textContent=(english?['Back','Pause','Forward']:['Назад','Пауза','Вперёд'])[value+1];
}});
$('#clear').onclick=()=>{$('#log').replaceChildren();$('#signal').textContent='—';};
