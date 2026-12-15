import * as T from '../vendor/three.module.js';
import {miniature} from './miniature.js';

export function glassStation(){
  const set=miniature(48);
  const {scene,camera,rand,paint,lit,mesh,place,group,box,rod,rounded,glow,motes,canvasTexture}=set;
  scene.background=new T.Color(0x304868);
  scene.fog=new T.FogExp2(0x385782,.0165);
  scene.add(new T.HemisphereLight(0x94baff,0x42496e,1.04));
  place(new T.DirectionalLight(0x9ccfff,2.24),-6,12,-7);
  place(new T.DirectionalLight(0xffba70,1.16),9,1,3);
  place(new T.PointLight(0xff9a3c,80,17),-7,5,-3);
  place(new T.PointLight(0xffae59,68,17),8,5,-9);
  const iron=paint(0x254060,.37,.37),brass=paint(0xefad50,.28,.49),trim=paint(0x466481,.33,.33);
  const masonry=paint(0x52617f),snow=paint(0xe4f4ff),dark=paint(0x151c27);
  const gold=lit(0xffac51),ivory=lit(0xffdf91),cool=lit(0x5981ab),frost=lit(0x6e95b8);
  const sky=mesh(new T.SphereGeometry(135,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray; void main(){
      ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+ray,1.);
    }`,
    fragmentShader:`varying vec3 ray; void main(){
      vec3 d=normalize(ray);
      vec3 color=mix(vec3(.225,.328,.59),vec3(.009,.033,.113),smoothstep(.01,.54,d.y));
      color+=vec3(.36,.145,.047)*exp(-55.*(d.y-.035)*(d.y-.035));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`}),0,0,0);
  sky.renderOrder=-2;
  // A glazed barrel vault. The far ribs converge behind the hanging clock.
  const roof=mesh(new T.CylinderGeometry(14.1,14.1,106,72,1,true,-Math.PI/2,Math.PI),
    new T.MeshBasicMaterial({color:0x6682bc,side:T.DoubleSide,transparent:true,opacity:.19,depthWrite:false}),0,7,-31);
  roof.rotation.x=Math.PI/2;
  const arch=(i,r,z)=>[Math.cos(i*Math.PI/36)*r,7+Math.sin(i*Math.PI/36)*r,z];
  for(let i=0;i<=36;i++){
    const [x,y]=arch(i,14,0);
    box(i%3?trim:iron,x,y,-30,.076,.09,102);
    if(i%3===0)box(frost,x,y+.07,-30,.04,.025,102);
  }
  for(let z=18;z>=-72;z-=6){
    for(let i=0;i<36;i++){
      const a=arch(i,14,z),b=arch(i+1,14,z),c=arch(i,13.22,z),d=arch(i+1,13.22,z);
      rod(iron,a,b,.108);rod(iron,c,d,.084);rod(trim,i%2?a:c,i%2?d:b,.048);
      if(i%3===0)rod(brass,c,a,.043);
      if(i%6===2&&z>=-42){
        rod(ivory,c,d,.033);
        glow(c[0],c[1]-.14,z,3.65,0xff9a42,.30);
      }
    }
    for(const s of [-1,1]){
      const x=13.65*s;
      box(masonry,x,3.5,z,.74,7,.85);
      box(iron,x-s*.41,3.5,z,.21,7,.34);
      for(const h of [.5,1.1,6.3,6.82])box(brass,x,h,z,1.09,.14,1.14);
      rod(iron,[x,4,z],[x*.79,14,z],.13);
      for(let i=0;i<5;i++)for(let level=0;level<3;level++){
        const height=1.02+level*2.15;
        box(rand()<.72?gold:cool,x+s*.48,height,z-i-1,.12,1.82,.91);
        box(iron,x+s*.31,height,z-i-1,.1,1.92,.045);
      }
      box(iron,x+s*.27,.54,z,.18,1.08,6);
      for(const y of [1.1,2.06,3.18,4.02,5.33,6.25]){
        box(trim,x+s*.26,y,z,.16,.066,6);
      }
      box(snow,x-s*.62,.22,z,1.6,.44,6);
      box(brass,x-s*.77,4.85,z,1.15,.15,6);
      box(ivory,x-s*1.39,4.82,z,.046,.092,6);
      if(z>=-36)glow(x-s*1.42,4.6,z+.24,10,0xff9445,.34);
    }
  }
  // A stepped skyline with luminous crowns beyond the open ends of the hall.
  for(let i=-24;i<=24;i++){
    const h=3+rand()*18;
    const z=-68+rand()*7;
    box(masonry,i*1.57,h*.5,z,1.4,h,2);
    box(brass,i*1.57,h+.31,z,.98,.62,1.32);
    rod(iron,[i*1.57,h+.64,z],[i*1.57,h+1.96,z],.066);
    const tower=i*1.57;
    box(trim,tower,h-.22,z+1,1.5,.19,.21);
    for(const s of [-1,1])box(iron,tower+.62*s,h/2,z+1.08,.083,h,.15);
    for(let y=2;y<h-.5;y+=1.34){
      const window=rand()>.58?gold:cool;
      box(window,tower,y,z+1.03,1.07,.68,.05);
      for(const dx of [-.18,.18])box(iron,tower+dx,y,z+1.09,.059,.69,.035);
      box(iron,tower,y-.19,z+1.085,1.1,.055,.045);
    }
    if(i%4===0){
      box(brass,tower,h+1.12,z,.51,1.41,.62);
      box(ivory,tower,h+1.86,z,.32,.11,.42);
      rod(trim,[tower,h+1.9,z],[tower,h+3.3,z],.04);
    }
  }
  // Reflect the hall from a second eye below the platform. Ripples and
  // tile seams break up the highlights without blurring the main image.
  const mirror=new T.PerspectiveCamera();
  const reflection=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace});
  const reflectedView=new T.Matrix4();
  const floor=new T.ShaderMaterial({
    uniforms:{pool:{value:reflection.texture},reflectedView:{value:reflectedView}},
    vertexShader:`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader:`varying vec3 v; uniform sampler2D pool;uniform mat4 reflectedView;
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
      void main(){
        vec2 p=v.xz, tile=p/vec2(2.,3.);
        float grit=hash(floor(p*130.));
        float wet=.5+.25*sin(p.y*8.+sin(p.x*6.))+.25*cos(p.x*4.6+p.y*5.);
        vec2 q=abs(fract(tile)-.5);
        float joint=smoothstep(.493,.5,max(q.x,q.y));
        vec4 clip=reflectedView*vec4(v,1.);
        vec2 uv=.5+.5*clip.xy/clip.w;
        float rough=.005+.012*wet;
        uv+=vec2(.16,1.)*rough*(grit+hash(floor(p*vec2(3.,27.)))-1.);
        vec3 bounce=texture2D(pool,uv).rgb*.40;
        for(int i=1;i<=2;i++){
          vec2 stepUV=vec2(0.,rough*float(i));
          bounce+=.15*(texture2D(pool,uv+stepUV).rgb+texture2D(pool,uv-stepUV).rgb);
        }
        float lamp=exp(-.62*abs(abs(p.x)-7.8));
        float pools=pow(.5+.5*cos(p.y*.7854),4.);
        float fresnel=pow(1.-abs(normalize(cameraPosition-v).y),3.);
        vec3 stone=vec3(.031,.056,.104)*(.64+.43*grit+.29*hash(floor(tile)));
        vec3 color=stone+bounce*(.25+.49*fresnel+.14*wet);
        color+=vec3(.86,.32,.055)*lamp*(.16+.8*pools)*(.61+.38*grit);
        color*=1.-.56*joint;
        float track=1.-smoothstep(.014,.047,abs(abs(abs(p.x)-5.4)-.6));
        color=mix(color,vec3(.34,.21,.075)+bounce,track*.74);
        color=mix(color,vec3(.054,.116,.27),smoothstep(25.,70.,distance(cameraPosition,v)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`});
  const platform=mesh(new T.PlaneGeometry(170,176),floor,0,0,-31);
  platform.rotation.x=-Math.PI/2;
  const aim=new T.Vector3();
  set.reflect=(renderer,size)=>{
    reflection.setSize(Math.ceil(size.x*.34),Math.ceil(size.y*.34));
    mirror.copy(camera,false);
    mirror.position.y*=-1;
    camera.getWorldDirection(aim).add(camera.position);
    aim.y*=-1;
    mirror.lookAt(aim);mirror.updateMatrixWorld();
    reflectedView.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const previous=renderer.getRenderTarget();
    platform.visible=false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(previous);
    platform.visible=true;
  };
  const release=set.dispose;
  set.dispose=()=>{reflection.dispose();release();};
  for(const s of [-1,1]){
    box(snow,s*10,.13,-26,4,.26,88);
    for(const x of [7.8,7.96,11.94])box(brass,x*s,.27,-26,.065,.035,88);
    for(let z=8;z>=-48;z-=8){
      const x=s*8.4;
      rod(iron,[x,.24,z],[x,3.66,z],.058);
      rod(brass,[x,.22,z],[x,.89,z],.134);
      box(iron,x,3.6,z,.48,.105,.48);
      box(ivory,x,3.94,z,.31,.58,.31);
      for(const a of [-.16,.16])for(const b of [-.16,.16])
        box(iron,x+a,3.94,z+b,.028,.62,.028);
      for(const y of [.39,.92,3.35,3.66,4.18])rod(brass,[x,y,z],[x,y+.05,z],.166);
      box(brass,x,4.26,z,.53,.14,.53);
      if(z>-32){
        glow(x,3.9,z+.2,6.3,0xff9b36,.77);
        glow(x,3.9,z+.26,2.35,0xffc468,.85);
      }
    }
  }
  // Three-point suspension and continuous bogie rails above the floor.
  function viaduct(x,y,z,yaw){
    const parent=group(x,y,z);parent.rotation.y=yaw;
    for(const side of [-1,1]){
      box(iron,0,.16,side*.6,104,.35,.23,parent);
      box(brass,0,-.05,side*.6,104,.08,.26,parent);
      box(gold,0,.05,side*.74,104,.048,.032,parent);
      for(let i=-48;i<=48;i+=4){
        rod(iron,[i,0,side*.6],[i,13,side*.94],.052,parent);
        rod(trim,[i,0,side*.6],[i+1.3,2,side*.6],.063,parent);
        box(iron,i,.31,0,.225,.22,1.72,parent);
      }
    }
    return parent;
  }
  const vermilion=paint(0xbb2313,.28,.32),blue=paint(0x006b63,.32,.38),enamel=paint(0xffda8c,.32,.28);
  const windshield=paint(0x163a40,.16,.26);
  const trainEmblem=canvasTexture(256,96,ctx=>{
    ctx.fillStyle='#16292c';ctx.fillRect(0,0,256,96);
    ctx.fillStyle='#ffe8ae';ctx.textAlign='center';ctx.font='bold 70px Georgia';ctx.fillText('№ 07',128,74);
  });
  function train(track,paintwork){
    const root=group(0,0,0,track);
    const plate=mesh(new T.PlaneGeometry(1.05,.32),new T.MeshBasicMaterial({map:trainEmblem}),4.155,-.85,0,root);
    plate.rotation.y=Math.PI/2;
    rounded(paintwork,4.04,-2.49,0,.48,.96,2.19,.23,root);
    rounded(iron,4.06,-2.9,0,.48,.21,2.28,.095,root);
    for(let i=0;i<6;i++)box(brass,4.295,-2.31-i*.066,0,.046,.025,.61,root);
    for(let car=0;car<5;car++){
      const x=-car*8.42;
      rounded(paintwork,x,-1.84,0,8.16,2.38,2.43,.55,root);
      rounded(enamel,x,-1.58,0,8.17,1.46,2.47,.39,root);
      rounded(trim,x,-.65,0,7.81,.43,2.16,.19,root);
      box(dark,x-4.15,-1.94,0,.39,1.75,1.4,root);
      for(const s of [-1,1]){
        box(iron,x+2.4*s,-.32,0,1.13,.68,1.52,root);
        for(const h of [-2.35,-2.68])box(brass,x,h,s*1.2,7.66,.072,.06,root);
        box(brass,x,-.94,s*1.238,7.67,.043,.05,root);
        box(brass,x,-2.14,s*1.237,7.67,.045,.053,root);
        for(let j=-4;j<=4;j++){
          const u=x+j*.827;
          box(iron,u,-1.56,s*1.239,.775,1.01,.052,root);
          box(rand()<.75?ivory:gold,u,-1.56,s*1.27,.674,.898,.022,root);
          box(brass,u,-1.31,s*1.297,.71,.037,.04,root);
          if(j%3===0&&car<3)glow(u,-1.55,s*1.42,4.5,0xff9124,.26,root);
          if(rand()>.45){
            const passenger=u+rand()*.24-.12;
            box(masonry,passenger,-1.931,s*1.294,.34,.17,.022,root);
            rod(dark,[passenger,-1.92,s*1.3],[passenger,-1.69,s*1.3],.105,root);
          }
        }
        if(car===0){
          for(let i=0;i<8;i++)box(brass,4.24,-2.7+i*.063,s*.35,.035,.026,.034,root);
          rounded(brass,4.09,-1.57,s*.475,.136,1,.92,.062,root);
          rounded(windshield,4.151,-1.57,s*.475,.11,.91,.84,.052,root);
          box(cool,4.211,-1.31,s*.475,.013,.29,.78,root);
          rod(trim,[4.22,-1.96,s*.67],[4.22,-1.56,s*.32],.022,root);
          rod(brass,[4.18,-2.43,s*.73],[4.34,-2.43,s*.73],.22,root);
          rod(ivory,[4.34,-2.43,s*.73],[4.38,-2.43,s*.73],.151,root);
          rod(enamel,[4.3,-2.11,s*.96],[4.3,-2.24,0],.041,root);
          glow(4.43,-2.43,s*.73,3.4,0xffdc8e,.96,root);
        }
      }
    }
    return root;
  }
  const express=train(viaduct(-5,8,-17,-1.44),vermilion);
  const shuttle=train(viaduct(0,12.5,-16,.28),blue);
  // The station clock is suspended on cables, independent of the trains.
  const clock=group(-.3,9.5,-6);
  const dial=canvasTexture(768,768,c=>{
    c.translate(384,384);c.fillStyle='#ffe8a9';c.fillRect(-384,-384,768,768);
    c.fillStyle=c.strokeStyle='#312218';c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<60;i++){
      if(i%5===0){c.font='bold 65px Georgia';c.fillText(i/5||12,0,-271);}
      c.fillRect(-4,-367,8,i%5===0?51:23);c.rotate(Math.PI/30);
    }
    for(const [a,len,w] of [[-1.1,183,22],[.92,264,13]]){
      c.save();c.rotate(a);c.fillRect(-w/2,-len,w,len+31);c.restore();
    }
    c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.fill();
  });
  mesh(new T.CircleGeometry(1.46,96),new T.MeshBasicMaterial({map:dial,toneMapped:false}),0,0,0,clock);
  for(const [r,t,m] of [[1.48,.113,iron],[1.61,.047,brass],[1.36,.025,brass]])
    mesh(new T.TorusGeometry(r,t,10,96),m,0,0,.01,clock);
  for(const s of [-1,1])rod(brass,[s*.83,1.32,0],[s*.83,11,0],.047,clock);
  glow(0,0,.2,9.3,0xffad49,.33,clock);
  const second=group(0,0,.06,clock);
  box(vermilion,0,.43,0,.026,1.55,.023,second);
  const snowTime=motes(2900,34,0xe7f8ff,r=>[r()*28-14,r()*22,15-r()*48]);
  set.animate=time=>{
    snowTime.value=time;
    second.rotation.z=-Math.PI*(.42+time/30);
    express.position.x=2.7*time-1.4;shuttle.position.x=22-time*4.25;
    const narrow=camera.aspect<.94;
    camera.position.set(narrow?1.8:3.7-.18*time,3.54,16-.29*time);
    camera.lookAt(narrow?-1.4:0,6.67,-16);
  };
  return set;
}
