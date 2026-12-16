import * as T from '../vendor/three.module.js';
import {miniature} from './miniature.js?v=product-3';
import {plume} from './memory-plume.js?v=product-3';
import {suspendedRailway} from './suspended-railway.js?v=product-3';

let maps;
export function stationReady(){
  if(!maps){
    const loader=new T.TextureLoader();
    maps=['concourse','railcar','terminus','cobbles'].map(name=>{
      const map=loader.load(new URL('../assets/memories/'+name+'.jpg',import.meta.url).href);
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=8;
      return map;
    });
  }
  return maps.every(map=>map.image);
}

// Calibrate the hall in metres from the window at the far end. The reference
// has a shifted lens, so its vanishing point isn't the centre of the frame.
const width=1672,height=941,focal=1120,cx=944,cy=641,eye=1.46;
function vault(){
  const profile=[[-12.5,0]];
  for(let i=0;i<=48;i++){
    const a=i*Math.PI/48;
    profile.push([-12.5*Math.cos(a),6.25+10.4*Math.sin(a)]);
  }
  profile.push([12.5,0]);
  const vertices=[],indices=[];
  for(const [x,y] of profile){
    const i=vertices.length/3;
    vertices.push(x,y,-68,x,y,-2);
    if(i)indices.push(i-2,i-1,i,i,i-1,i+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  return geo;
}

function concourse(set,photo,cobbles){
  const {scene,camera,group,mesh}=set;
  const hall=group(0,0,0);
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace});
  const reflectedView=new T.Matrix4();
  const engine=new T.Vector3();
  const uniforms={engine:{value:engine},photo:{value:cobbles},pool:{value:target.texture},reflectedView:{value:reflectedView}};
  function surface(floor){
    return new T.ShaderMaterial({
      uniforms:floor?uniforms:{photo:{value:photo}},defines:floor?{PLATFORM:1}:{},
      side:T.DoubleSide,toneMapped:false,
      vertexShader:`varying vec3 v;
        void main(){
          v=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
        }`,
      fragmentShader:`varying vec3 v;
        uniform sampler2D photo;
        #ifdef PLATFORM
          uniform sampler2D pool;
          uniform mat4 reflectedView;
          uniform vec3 engine;
          float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
        #endif
        void main(){
          vec2 uv=(vec2(${cx}.,${height-cy}.)+vec2(v.x,v.y-${eye})*${focal}./-v.z)/vec2(${width}.,${height}.);
          vec3 color=texture2D(photo,uv).rgb;
          // Restore local contrast lost to filtering on high-density displays.
          vec3 low=textureLod(photo,uv,1.35).rgb;
          color+=clamp((color-low)*.24,-.18*color,.14*color);
          #ifdef PLATFORM
            vec4 clip=reflectedView*vec4(v,1.);
            vec2 st=clip.xy/clip.w*.5+.5;
            float wet=smoothstep(.02,.32,color.b);
            float rough=.011-.009*wet;
            vec2 p=v.xz;
            float ripple=hash(floor(p*vec2(4.,63.)))+hash(floor(p*53.))-1.;
            st+=vec2(.16,1.)*rough*ripple;
            vec4 image=texture2D(pool,st)*.32;
            for(int i=1;i<=2;i++){
              vec2 offset=vec2(.0006,rough)*float(i);
              image+=.17*(texture2D(pool,st+offset)+texture2D(pool,st-offset));
            }
            // Preserve the high frequency snow and specular texture between puddles.
            float gloss=(.16+.54*wet)*smoothstep(0.,.04,1.-st.y);
            color=color*(1.-image.a*gloss)+image.rgb*gloss;

            // The two headlamps travel over the slush. Stretch the highlights
            // in the direction of the incident light at shallow angles.
            float ahead=v.z-engine.z;
            float spread=.85+.13*max(0.,ahead);
            float dx=(abs(v.x-engine.x)-.88)/spread;
            float beam=exp(-dx*dx);
            float poolLight=smoothstep(0.,4.,ahead)*(1.-smoothstep(5.,14.,ahead));
            vec3 incoming=normalize(engine-vec3(0.,.57,0.)-v);
            vec3 halfRay=normalize(incoming+normalize(cameraPosition-v));
            float shine=exp(-21.*halfRay.x*halfRay.x-2.1*halfRay.z*halfRay.z);
            color+=vec3(1.,.53,.21)*poolLight*beam*(.018+shine*.36)*(.32+wet)*(.87+.39*ripple);
          #endif
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  const masonry=surface(false);
  mesh(vault(),masonry,0,0,0,hall);
  mesh(new T.PlaneGeometry(26,18),masonry,0,9,-68,hall);
  mesh(new T.PlaneGeometry(26,66),surface(true),0,0,-35,hall).rotation.x=-Math.PI/2;
  const clear=new T.Color();
  set.reflect=(renderer,size)=>{
    target.setSize(Math.ceil(size.x*.36),Math.ceil(size.y*.36));
    mirror.copy(camera,false);
    mirror.position.y*=-1;
    mirror.projectionMatrix.elements[9]*=-1;
    mirror.updateMatrixWorld();
    reflectedView.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    hall.visible=false;
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear,alpha);
    hall.visible=true;
  };
  const release=set.dispose;
  set.dispose=()=>{target.dispose();release();};
  return engine;
}

function stationClock(set,details){
  const {group,box,rod,mesh,paint,glow}=set;
  const clock=group(-.58,8.13,-16.5);
  const iron=paint(0x19262c,.38,.54),bronze=paint(0xaf7d46,.28,.57);
  const dial=new T.CircleGeometry(1.245,96);
  const uv=dial.attributes.uv;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(946+513*(uv.getX(i)-.5))/1254,1-(327-513*(uv.getY(i)-.5))/1254);
  }
  mesh(dial,new T.MeshBasicMaterial({map:details,toneMapped:false}),0,0,0,clock);
  mesh(new T.CylinderGeometry(1.28,1.28,.38,80),iron,0,0,-.21,clock).rotation.x=Math.PI/2;
  for(const [r,t,m] of [[1.25,.045,iron],[1.29,.015,bronze]])
    mesh(new T.TorusGeometry(r,t,10,96),m,0,0,.01,clock);
  for(const s of [-1,1]){
    rod(iron,[s*.63,1,-.2],[s*.63,8.5,-.2],.038,clock);
    rod(bronze,[s*.63,1.12,-.2],[s*.63,1.58,-.2],.07,clock);
  }
  glow(0,0,.16,5.6,0xffbb6a,.14,clock);
  // The brass bezel surrounds a photographed dial with fixed hands.
  // Cover the whole printed face, retaining the original metalwork.
  const face=set.canvasTexture(512,512,c=>{
    c.translate(256,256);
    const light=c.createRadialGradient(-22,-18,20,0,0,256);
    light.addColorStop(0,'#ffe2ad');
    light.addColorStop(.8,'#eabe85');
    light.addColorStop(1,'#946239');
    c.fillStyle=light;
    c.fillRect(-256,-256,512,512);
    c.fillStyle='#2c211b';
    c.font='bold 59px Georgia, serif';
    c.textAlign='center';
    c.textBaseline='middle';
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;
      c.save();
      c.rotate(a);
      if(i%5)c.fillRect(-1.5,-247,3,9);
      else c.fillRect(-3,-247,6,18);
      c.restore();
      if(i%5===0)c.fillText(i/5||12,188*Math.sin(a),-188*Math.cos(a)+3);
    }
  });
  mesh(new T.CircleGeometry(1.04,96),new T.MeshBasicMaterial({map:face,toneMapped:false}),0,0,.012,clock);
  const ink=set.lit(0x241d19);
  const hour=group(0,0,.03,clock),minute=group(0,0,.05,clock),second=group(0,0,.07,clock);
  box(ink,0,.245,0,.072,.69,.012,hour);
  box(ink,0,.365,0,.045,.94,.012,minute);
  box(set.lit(0x942516),0,.35,0,.019,1.14,.012,second);
  mesh(new T.CircleGeometry(.075,32),ink,0,0,.085,clock);
  function sync(now){
    const minutes=now.getMinutes()+now.getSeconds()/60;
    hour.rotation.z=-Math.PI/6*(now.getHours()%12+minutes/60);
    minute.rotation.z=-Math.PI/30*minutes;
    second.rotation.z=-Math.PI/30*now.getSeconds();
  }
  return {sync,clock};
}

export function glassStation(){
  stationReady();
  const [photo,atlas,details,cobbles]=maps;
  const set=miniature(46);
  const {scene,camera,place,motes}=set;
  scene.fog=new T.FogExp2(0x7997b9,.016);
  scene.add(new T.HemisphereLight(0xb4d9ff,0x687d9a,1.46));
  place(new T.DirectionalLight(0xc0e0ff,2.6),-3,8,-6);
  place(new T.DirectionalLight(0xffb467,1.7),-9,1,4);
  const engine=concourse(set,photo,cobbles);
  const drive=suspendedRailway(set,atlas,details,photo);
  const {sync,clock}=stationClock(set,details);
  const steam=[[-9,0,-15],[9,0,-23],[-8,.1,-33],[5,.1,-44]].map(([x,y,z],i)=>{
    const mist=place(plume(true,i*17.4),x,y,z);
    mist.scale.set(8,4+i*.6,1);
    return mist.material.uniforms.clock;
  });
  const snow=motes(1150,20,0xb5cde2,r=>[r()*23-11.5,r()*17,-2-r()*35]);
  set.animate=(time,now=new Date())=>{
    snow.value=time;
    for(const timer of steam)timer.value=time*.32;
    sync(now);

    // Keep the track in view as the train approaches in a portrait crop.
    const aspect=camera.aspect;
    const narrow=1-T.MathUtils.smoothstep(aspect,.46,1.46);
    const wide=Math.max(0,aspect/1.78-1);
    engine.copy(drive(time,narrow,wide));
    clock.position.z=-18.8*(1+wide);
    clock.position.x=T.MathUtils.lerp(-.58,-.06,narrow);
    const h=Math.min(896,1590/aspect),w=h*aspect;
    const offset=T.MathUtils.lerp(836,950-3*time,narrow);

    camera.position.set(-.22+.048*time,eye,-.052*time);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(.5*h/focal));
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=2*(offset-cx)/w;
    camera.projectionMatrix.elements[9]=.384; // Horizon at 69.2% from the top.
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  return set;
}
