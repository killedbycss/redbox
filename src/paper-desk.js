import * as T from '../vendor/three.module.js';
import {miniature} from './miniature.js';
import {ease,debris} from './memory-motion.js';
import {rubberFinish} from './memory-stationery.js';

function sketch(ctx,w,h,rand){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.lineJoin=ctx.lineCap='round';
  ctx.scale(w/1600,h/1000);
  function line(points,color='#313039',weight=3){
    ctx.strokeStyle=color;
    for(let j=0;j<5;j++){
      ctx.globalAlpha=.28+rand()*.18;
      ctx.lineWidth=weight*(.45+rand()*.58);
      ctx.beginPath();
      points.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x+rand()*5,y+rand()*5));
      ctx.stroke();
    }
  }
  function ring(x,y,r){
    line(Array.from({length:48},(_,i)=>[x+r*Math.cos(i*.134),y+r*Math.sin(i*.134)]));
  }
  const red='#a02619';
  line([[80,765],[340,747],[860,785],[1220,761],[1510,769]]);
  for(let i=0;i<20;i++){
    const x=90+i*70,y=760-45*Math.sin(i*.62);
    line([[x,y],[x+37,y-8],[x+68,y-3]],'#393533',1.3);
  }
  // A child's railway, drawn from individual graphite strokes.
  for(let i=0;i<4;i++){
    const x=178+i*225,y=638;
    line([[x,y],[x+4,469],[x+197,466],[x+205,y],[x,y]]);
    line([[x-9,464],[x+4,443],[x+208,444],[x+217,465],[x-9,464]],red,6);
    for(let j=0;j<3;j++){
      const a=x+14+j*61;
      line([[a,490],[a+40,490],[a+40,549],[a,550],[a,490]]);
    }
    for(let j=0;j<20;j++)line([[x+j*9,621],[x+j*9+20,568]],red,2);
    for(const offset of [43,161]){ring(x+offset,683,42);ring(x+offset,683,23);}
    line([[x+200,612],[x+225,612]]);
  }
  line([[1066,641],[1069,386],[1225,382],[1228,485],[1415,489],[1420,645],[1066,641]],red,6);
  line([[1320,480],[1311,373],[1384,378],[1371,478]]);
  ring(1154,674,61);ring(1342,684,48);
  for(let i=0;i<7;i++)ring(1352-i*60,320-85*Math.sin(i*.46),30+i*5);
  ring(370,264,72);
  for(let i=0;i<14;i++){
    const x=Math.cos(i*.45),y=Math.sin(i*.45);
    line([[370+95*x,264+95*y],[370+126*x,264+126*y]],red);
  }
  for(let i=0;i<6;i++)line([[500+i*68,349],[590+i*68,185+rand()*93],[690+i*68,367]]);
}

export function paperDesk(){
  const set=miniature(43);
  const {scene,camera,rand,paint,lit,mesh,place,group,box,rod,rounded,glow,motes,canvasTexture}=set;
  scene.background=new T.Color(0x0b1914);scene.fog=new T.FogExp2(0x101914,.019);
  scene.add(new T.HemisphereLight(0xc4e4be,0x593210,.25));
  const sun=place(new T.DirectionalLight(0xffbc60,1.17),-5,9,-7);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.1,far:32});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.009;sun.shadow.bias=-.00022;
  place(new T.DirectionalLight(0x83b598,.25),7,4,4);
  const brass=paint(0xc4914d,.26,.63),ink=paint(0x182328),leather=paint(0x541f13),green=paint(0x103c37,.25,.19);
  const ivory=paint(0xf0cf93),umber=paint(0x49281c),chalk=lit(0xffd480);
  const grain=canvasTexture(1024,512,(c,w,h)=>{
    c.fillStyle='#995538';c.fillRect(0,0,w,h);
    for(let i=0;i<4300;i++){
      c.strokeStyle=rand()>.5?'#461900':'#ffc783';c.globalAlpha=rand()*.32;
      const x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+70,y+rand()*7,x+rand()*340,y+rand()*2);c.stroke();
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(5,9);
  const oak=paint(0x995936,.42);oak.map=oak.bumpMap=grain;oak.bumpScale=.009;
  const desk=mesh(new T.PlaneGeometry(55,35),oak,0,-.035,-2);
  desk.rotation.x=-Math.PI/2;desk.receiveShadow=true;
  const wall=paint(0x123b2a);
  box(wall,0,6,-9,55,18,.5);
  for(let i=-12;i<=12;i++)box(umber,i*1.5,2,-8.6,.062,7,.19);
  box(umber,0,3,-8.6,47,.13,.34);
  box(lit(0xffaf49),-4.7,5.7,-8.3,10,9,.14);
  for(let j=0;j<19;j++)box(umber,-4.7,1.36+.48*j,-8,10,.2,.4,scene,-.29);
  for(let i=0;i<3;i++)box(ink,-9.6+4.9*i,5.7,-7.75,.15,9,.33);
  glow(-4.7,5.6,-7.5,16,0xff951d,.36);
  // Bound volumes and turned brass fittings.
  for(let i=0;i<7;i++){
    const stack=group(-7.45+rand()*.65,i*.69+.36,-3.44);
    stack.rotation.y=rand()*.29-.15;
    const cover=[leather,ink,green][i%3];
    box(ivory,0,0,0,5.3,.56,4.7,stack);
    for(const s of [-1,1])box(cover,0,s*.305,0,5.55,.075,4.92,stack);
    rounded(cover,0,0,2.39,5.61,.67,.4,.18,stack);
    for(const x of [-2.42,-2.21,2.21,2.42])box(brass,x,0,2.592,.038,.55,.02,stack);
    for(let k=0;k<4;k++)box(brass,0,(k-1.5)*.076,2.596,1.3+rand(),.021,.013,stack);
  }
  for(let i=0;i<13;i++){
    const h=3+rand()*3.5,x=4+i*.59;
    const cover=[ink,leather,green,umber][i%4];
    rounded(cover,x,h*.5,-6,.57,h,2.8,.07);
    for(const y of [.36,.53,h-.74,h-.56])box(brass,x,y,-4.58,.49,.045,.03);
  }
  const pageWidth=13,pageHeight=8,paperCenter=-.75;
  const drawing=canvasTexture(2048,1280,(...args)=>sketch(...args,rand));
  const paper=paint(0xefe6d1,.91);
  drawing.anisotropy=8;
  const tooth=canvasTexture(512,512,(ctx,w,h)=>{
    const data=ctx.createImageData(w,h);
    let seed=771;
    for(let i=0;i<data.data.length;i+=4){
      seed=seed*16807%2147483647;
      data.data[i]=data.data[i+1]=data.data[i+2]=95+(seed%64);
      data.data[i+3]=255;
    }
    ctx.putImageData(data,0,0);
  });
  tooth.colorSpace=T.NoColorSpace;tooth.wrapS=tooth.wrapT=T.RepeatWrapping;tooth.repeat.set(4,2);
  paper.bumpMap=tooth;paper.bumpScale=.021;
  leather.bumpMap=tooth;leather.bumpScale=.042;
  const progress={value:0},time={value:0};
  paper.onBeforeCompile=s=>{
    s.uniforms.railway={value:drawing};s.uniforms.erase=progress;s.uniforms.clock=time;
    s.vertexShader='varying vec2 coord;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoord=uv;');
    s.fragmentShader='varying vec2 coord; uniform sampler2D railway; uniform float erase,clock;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=coord;
        float fibre=fract(52.982*fract(dot(floor(p*vec2(3800.,5200.)),vec2(.06711,.00584))));
        vec2 grid=abs(fract(p*vec2(39.,24.))-.5);
        diffuseColor.rgb*=1.-vec3(.16,.092,.052)*smoothstep(.455,.5,max(grid.x,grid.y));
        diffuseColor.rgb*=.916+.15*fibre;
        float motion=smoothstep(.3,3.5,clock)*(1.-smoothstep(.51,.61,p.y));
        p.x-=.035*motion;
        float wiped=smoothstep(-.03,.018,erase-coord.x+.024*fibre)
          *(1.-smoothstep(.12,.158,abs(coord.y-.411+.018*sin(coord.x*16.))));
        vec3 sketch=texture2D(railway,p).rgb;
        diffuseColor.rgb*=mix(sketch,vec3(.96),wiped);
      `);
  };
  const page=mesh(new T.PlaneGeometry(pageWidth,pageHeight),paper,paperCenter,.01,1.2);
  page.rotation.x=-Math.PI/2;page.receiveShadow=true;
  for(let i=0;i<4;i++){
    box(i%2?ivory:umber,paperCenter+.014*i,-.006-.008*i,1.2+.013*i,pageWidth,.01,pageHeight);
  }
  const lightBase=group(2.85,0,-3.15);
  const cylinder=(m,a,b,h,x,y,z,root)=>mesh(new T.CylinderGeometry(a,b,h,48),m,x,y,z,root);
  cylinder(green,1.02,1.25,.25,0,.14,0,lightBase);
  cylinder(brass,.9,1.02,.09,0,.31,0,lightBase);
  for(const s of [-1,1]){
    rod(brass,[0,.32,s*.19],[1.26,3.16,s*.19],.071,lightBase);
    rod(brass,[1.26,3.16,s*.19],[-1.68,5.22,s*.19],.071,lightBase);
  }
  for(const [x,y] of [[0,.33],[1.26,3.16],[-1.68,5.22]])
    cylinder(ink,.19,.19,.62,x,y,0,lightBase).rotation.x=Math.PI/2;
  const shade=group(-1.68,5.22,0,lightBase);
  cylinder(green,.44,1.41,1.23,0,-.79,0,shade);
  cylinder(brass,.44,.44,.28,0,-.11,0,shade);
  cylinder(brass,1.43,1.43,.076,0,-1.39,0,shade);
  cylinder(chalk,1.39,1.39,.04,0,-1.45,0,shade);
  mesh(new T.SphereGeometry(.36,32,20),chalk,0,-1.53,0,shade);
  const bulb=place(new T.PointLight(0xffab45,7,9),0,-1.78,0,shade);
  const glare=glow(0,-1.78,.14,5.2,0xff982a,1,shade);
  place(new T.DirectionalLight(0xffbd8a,.32),-7,3,4);
  const pool=place(new T.SpotLight(0xffbd62,190,16,.70,.70,2),0,-1.58,.02,shade);
  place(pool.target,-1.9,0,1.45);
  const rubber=rubberFinish();
  rubber.color.setHex(0xead4ac);
  const coat=rubber.onBeforeCompile;
  rubber.onBeforeCompile=s=>{
    coat(s);
    s.fragmentShader=s.fragmentShader.replace('float relief=','float relief=.19*(')
      .replace('-.73*scuff;','-.73*scuff);');
  };
  const eraser=rounded(rubber,0,0,0,1.54,3.32,1.21,.23);
  // Preserve the pore spacing of the original material in centimetres.
  eraser.geometry.scale(245,245,245);eraser.scale.setScalar(1/245);
  eraser.castShadow=true;
  // Soft contact under the rubber, including the instant it pivots on one edge.
  const occlusion=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q; void main(){
      q=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 q; void main(){
      vec2 d=max(abs(q)-vec2(.29,.197),0.);
      gl_FragColor=vec4(.028,.012,.004,.63*exp(-105.*dot(d,d)));
    }`});
  const contact=mesh(new T.PlaneGeometry(1,2.65),occlusion,0,.016,0);
  contact.rotation.order='YXZ';contact.rotation.x=-Math.PI/2;contact.rotation.y=-.08;
  const pencil=group(-2.95,.157,4.15);
  pencil.rotation.order="YXZ";pencil.rotation.y=-.19;
  const shaft=mesh(new T.CylinderGeometry(.142,.142,4.92,6),paint(0xbe4c1e),0,0,0,pencil);
  shaft.rotation.z=-Math.PI/2;
  for(const [x,a,b,h,m] of [[2.77,.038,.142,.63,ivory],[3.15,0,.041,.16,ink],[-2.49,.15,.15,.46,brass],[-2.84,.139,.139,.27,leather]])
    cylinder(m,a,b,h,x,0,0,pencil).rotation.z=-Math.PI/2;
  pencil.traverse(n=>{if(n.isMesh)n.castShadow=true;});
  const dust=motes(680,21,0xffdaa0,r=>[r()*13-7,r()*8,4-r()*9]);
  const crumbs=debris(set,155,0x806952,()=>{
    const phase=rand(),z=1.82+(rand()-.5)*1.82,sz=.009+rand()**2*.028;
    return (obj,t)=>{
      const hit=4.18+2.84*phase,age=Math.max(0,t-hit);
      obj.position.set(-4.7+ease(phase,0,1)*3.55+.27*Math.sin(phase*241),.029+sz+.32*Math.abs(Math.sin(age*9))*Math.exp(-age*4),z);
      obj.rotation.set(phase*12,phase*7,age*.32);
      obj.scale.setScalar(t>=hit?sz:0);obj.scale.x*=1.75;
    };
  });
  set.animate=t=>{
    time.value=t;dust.value=t*.29;
    const narrow=camera.aspect<.94;
    lightBase.position.x=narrow?1.62:2.85;
    // Keep the chair locked to a point on the sheet throughout the erasure.
    const pivot=narrow?-1.97:-.89;
    camera.position.set(pivot+.39,5.85,narrow?12.6:10.59);
    camera.lookAt(pivot,1.23,.68);
    shade.rotation.z=-.46+.135*Math.sin(2.8*t)*Math.exp(-.21*t);
    shade.rotation.x=-.35;
    bulb.intensity=4+ease(t,.34,1.25)*6;
    glare.material.opacity=.3+ease(t,.34,1.25)*.7;
    const fall=Math.max(0,Math.min(1,(t-2.91)/1.23));
    const rebound=Math.max(0,t-4.14);
    const angle=.048*Math.sin(5*t)*(1-ease(t,2.75,3.56))+Math.PI/2*fall**2
      -.065*Math.abs(Math.sin(14*rebound))*Math.exp(-6*rebound);
    const drag=ease(t,4.16,7.08);
    eraser.rotation.set(0,-.08,-angle,'YXZ');
    eraser.position.set(-4.1+1.28*Math.sin(angle)+drag*2.92,
      .24+1.43*Math.abs(Math.cos(angle))+.54*Math.abs(Math.sin(angle)),
      1.81+.13*Math.sin(drag*16));
    const flat=ease(angle,.9,1.57);
    contact.scale.x=2.69+2.74*flat;
    contact.position.x=eraser.position.x-1.29*Math.sin(angle)*(1-flat);
    contact.position.z=eraser.position.z;
    pencil.position.z=4.03+.37*ease(t,1.75,3.18);pencil.rotation.x=pencil.position.z/.142;
    progress.value=ease(t,4.03,4.34)*((eraser.position.x+.88-paperCenter)/pageWidth+.6)-.1;
    crumbs(t);
  };
  return set;
}
