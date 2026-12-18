import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';

const V=T.Vector3;
const loader=new T.TextureLoader();
const textures=new Map();
function texture(name){
  if(!textures.has(name)){
    const map=loader.load(new URL('../assets/'+name+'.png',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    textures.set(name,map);
  }
  return textures.get(name);
}

// The wood and paper use the landscape atlas in either layout. Only
// the projected bedroom and lamp need a separate portrait photograph.
export function atlas(index,portrait){
  if(index===0)texture('ouroboros');
  if(index===1&&portrait)texture('memories/desk-portrait');
  return texture('memories/'+['orbit','desk','station'][index]);
}

function projection(index,portrait){
  if(index===1&&portrait)return texture('memories/desk-portrait');
  return atlas(index,portrait);
}

export function projectionReady(index,portrait){
  return !!atlas(index,portrait).image&&!!projection(index,portrait).image
    &&(index!==0||!!texture('ouroboros').image);
}

// Layout coordinates are measured in the two reference camera frames.
// d is distance along the optical axis in units of one focal length.
export function model(index,portrait){
  const [w,h]=portrait?[756,1344]:index?[2688,1512]:[2048,1152];
  const f=h*1.45, horizon=h*[.57,.44,.49][index],ground=horizon-h;
  const point=(x,y,d)=>new V((x-w/2)*d,(horizon-y)*d,-f*d);
  const depth=y=>ground/(horizon-y);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,w/h,20,20*f);
  const geometries=[];
  let seed=365;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const material=new T.ShaderMaterial({
    defines:index===1?{DESK:1}:index===0?{ORBIT:1}:{STATION:1},
    side:T.DoubleSide,toneMapped:false,
    uniforms:{photo:{value:projection(index,portrait)},mask:{value:index===0?texture('ouroboros'):null},vertical:{value:portrait},depthMap:{value:null},clay:{value:0},range:{value:new T.Vector2(camera.near,camera.far)},power:{value:0}},
    vertexShader:`attribute vec3 uvq;
      #ifdef COILS
      attribute vec2 wave;
      uniform vec2 phase;
      #endif
      varying vec3 coord,n;
      void main(){
        coord=uvq;
        n=normalMatrix*normal;
        vec3 pos=position;
        #ifdef COILS
        float x=dot(wave,phase);
        pos+=vec3(49.*x,80.*(wave.y*phase.x-wave.x*phase.y),42.*x);
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`uniform sampler2D photo,depthMap,mask; uniform bool vertical;
      uniform float clay,power;
      uniform vec2 range;
      varying vec3 coord,n;
      void main(){
        vec2 uv=coord.xy/coord.z;
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        #ifdef ORBIT
          vec3 direction=vec3(-7.,4.,-2.);
        #elif defined(DESK)
          vec3 direction=vec3(7.2,5.3,-1.95);
        #else
          vec3 direction=vec3(5.,6.,2.);
        #endif
        float key=max(0.,dot(N,normalize(direction)));
        float light=.48+.16*N.y+.64*key;
        vec3 surface=texture2D(photo,uv).rgb;
        vec2 texel=1./vec2(textureSize(depthMap,0));
        float z=max(max(texture2D(depthMap,uv+texel).r,texture2D(depthMap,uv-texel).r),
                    max(texture2D(depthMap,uv+vec2(texel.x,-texel.y)).r,texture2D(depthMap,uv+vec2(-texel.x,texel.y)).r));
        float nearest=range.x*range.y/(range.y-z*(range.y-range.x));
        // Detect surfaces hidden from the projection camera.
        float hidden=smoothstep(.01,.05,coord.z/nearest-1.);
        #ifdef ORBIT
          vec2 ref=vec2(uv.x,1.-uv.y)*(vertical?vec2(756.,1344.):vec2(2048.,1152.));
          if(vertical){
            ref+=vec2(700.,-16.);
            ref.y-=max(0.,ref.y-927.)*.48;
          }
          vec2 st=vec2(ref.x/2048.,1.-ref.y/1152.);
          surface=texture2D(photo,st).rgb;
          // Clip the unlit space outside the moving silhouette using the old,
          // evenly lit model. Exclude all three stationary streaks in the plate.
          float silhouette=texture2D(mask,st).g;
          if(clay<.5&&ref.y<913.&&ref.x>395.&&ref.x<1630.){
            if(silhouette<.057)discard;
            float left=distance(ref,vec2(793.,381.));
            float right=distance(ref,vec2(1534.,519.));
            float top=distance(ref,vec2(1379.,283.));
            float hot=min(left,min(right,top));
            vec2 shift=left<right&&left<top?vec2(16.,-19.):vec2(-9.,-24.);
            vec3 stone=texture2D(photo,st+shift/vec2(2048.,-1152.)).rgb;
            surface=mix(stone,surface,smoothstep(13.,32.,hot));
            if(ref.x>1520.&&abs(ref.y-519.-.116*(ref.x-1534.))<2.7)surface=stone;
            if(ref.x<792.&&ref.x>710.&&abs(ref.y-381.-.271*(ref.x-793.))<2.6)surface=stone;
            if(ref.x<1378.&&ref.x>1307.&&abs(ref.y-283.+.90*(ref.x-1379.))<2.8)surface=stone;
            if(ref.y>480.&&ref.y<550.&&ref.x>1025.&&ref.x<1100.)surface*=.38;
          }
          hidden=0.;
        #endif
        #ifdef STATION
          if(vertical){
            vec2 px=vec2(uv.x,1.-uv.y)*vec2(756.,1344.);
            vec2 ref=px*vec2(2.04,1.076)+vec2(680.,0.);
            surface=texture2D(photo,vec2(ref.x/2688.,1.-ref.y/1512.)).rgb;
          }
        #endif
        #ifdef DESK
          vec2 q=vec2(uv.x,1.-uv.y);
          bool narrow=vertical;
          vec2 bulb=narrow?vec2(373.,307.)/vec2(756.,1344.):vec2(.589,.151);
          vec2 delta=(q-bulb)*vec2(narrow?.5625:1.778,1.);
          float glow=exp(-dot(delta,delta)*(narrow?160.:96.));
          float beam=exp(-6.*pow(abs(delta.x+.25*delta.y),2.))*smoothstep(.0,.26,delta.y);
          surface+=power*vec3(1.,.967,.887)*(.135*glow+.016*beam);
        #endif
        vec3 bounce=texture2D(photo,uv,4.).rgb;
        vec3 color=mix(surface*(.86+.165*light),bounce*(.52+.29*light),hidden);
        color=mix(color,vec3(.34*light),clay);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  function add(g){
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    g.deleteAttribute('uv');
    if(!g.attributes.normal)g.computeVertexNormals();
    geometries.push(g);
    return g;
  }
  function batch(name){
    if(!geometries.length)return;
    const geo=mergeGeometries(geometries);
    geometries.length=0;
    const pos=geo.attributes.position,coords=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const z=-pos.getZ(i);
      coords[3*i]=.5*z+f*pos.getX(i)/w;
      coords[3*i+1]=(1-horizon/h)*z+f*pos.getY(i)/h;
      coords[3*i+2]=z;
    }
    geo.setAttribute('uvq',new T.BufferAttribute(coords,3));
    const obj=new T.Mesh(geo,material);obj.name=name;scene.add(obj);return obj;
  }
  const place=(g,p)=>add(g.translate(p.x,p.y,p.z));
  function box(x,y,d,b,a,t,r=0,angle=0,yaw=0){
    const g=r?new RoundedBoxGeometry(b,a,t,3,r):new T.BoxGeometry(b,a,t);
    place(g.rotateY(yaw).rotateZ(-angle).scale(d,d,d),point(x,y,d));
  }
  function ball(x,y,d,r,ry=r,rz=r,angle=0){
    return place(new T.SphereGeometry(1,24,16).scale(r*d,ry*d,rz*d).rotateZ(-angle),point(x,y,d));
  }
  function rod(a,b,r,s=r,sides=10){
    const A=point(...a),B=point(...b),dir=B.clone().sub(A);
    const g=new T.CylinderGeometry(s*b[2],r*a[2],dir.length(),sides);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.normalize()));
    place(g,A.lerp(B,.5));
  }
  function path(points,r,segments=64){
    const curve=new T.CatmullRomCurve3(points.map(p=>point(...p)));
    add(new T.TubeGeometry(curve,segments,r*points[0][2],8,false));
    return curve;
  }
  function solid(points,d,t,bevel=0){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2((x-w/2)*d,(horizon-y)*d)));
    const g=new T.ExtrudeGeometry(shape,{depth:t*d,bevelEnabled:bevel>0,bevelSize:bevel*d,bevelThickness:bevel*d,bevelSegments:3});
    add(g.translate(0,0,-(f+t)*d));
  }
  // Sample the actual horizontal support in perspective. A flat patch in the
  // near field keeps all four feet on the same level even on rocky terrain.
  function floor(edge,roughness){
    const g=new T.PlaneGeometry(1,1,200,112),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5;
      const x=w*(u*1.12-.06),y=T.MathUtils.lerp(h*1.1,edge(x),v);
      const q=point(x,y,depth(y));
      const noise=Math.sin(x*.021+y*.074)+.5*Math.cos(y*.11-x*.04)+random()*.48;
      const level=T.MathUtils.smoothstep(y/h,.81,.865)*T.MathUtils.smoothstep(u,.53,.63);
      p.setXYZ(i,q.x,ground+roughness*noise*(1-level),q.z);
    }
    g.computeVertexNormals();add(g);
    batch(['Lunar ground','Desktop','Snow'][index]);

  }
  const sky=new T.Mesh(new T.SphereGeometry(f*12,32,24),new T.ShaderMaterial({
    side:T.BackSide,toneMapped:false,
    uniforms:{high:{value:new T.Color([0x373737,0x818181,0xc3ced8][index])},low:{value:new T.Color([0x393939,0x616161,0xe6e5e3][index])}},
    vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 high,low;varying vec3 v;
      void main(){gl_FragColor=vec4(mix(low,high,smoothstep(-.1,.37,normalize(v).y)),1.);
      #include <colorspace_fragment>
      }`
  }));
  sky.name='Sky';scene.add(sky);
  if(index===0){
    // Sample only sky outside the moving loop. Continue its colours through
    // the centre and add fine stars, leaving the planets to their own meshes.
    sky.material.uniforms.photo=material.uniforms.photo;
    sky.material.uniforms.frustum={value:new T.Vector4(w/2+(portrait?700:0),horizon-(portrait?16:0),f,0)};
    sky.material.fragmentShader=`uniform sampler2D photo; uniform vec4 frustum; varying vec3 v;
      void main(){
        vec2 xy=frustum.xy+v.xy*vec2(1.,-1.)*frustum.z/max(1.,-v.z);
        vec2 uv=xy/vec2(2048.,1152.);
        vec2 from=uv*vec2(.18,.71);
        from.y+=.014*sin(xy.x*.017+sin(xy.y*.017));
        vec3 left=texture2D(photo,vec2(from.x,1.-from.y)).rgb;
        vec3 right=texture2D(photo,vec2(.88+from.x*.65,1.-from.y)).rgb;
        vec3 shade=mix(left,right,smoothstep(.0,.85,uv.x));
        shade=min(shade,vec3(.012,.017,.023));
        vec2 st=xy/13.;
        float rnd=fract(sin(dot(floor(st),vec2(32.17,71.3)))*8643.38);
        float stars=pow(rnd,13.)*exp(-320.*dot(fract(st)-.5,fract(st)-.5));
        float edge=max(1.-smoothstep(.16,.21,uv.x),smoothstep(.88,.92,uv.x));
        shade=mix(shade*.66+vec3(.063,.076,.1)*stars,texture2D(photo,vec2(uv.x,1.-uv.y)).rgb,edge*(1.-smoothstep(.61,.71,uv.y)));
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`;
  }
  let bake;
  let lastAspect,lastDrift;
  function fit(aspect,drift=0,seated=false){
    if(aspect===lastAspect&&drift===lastDrift)return;
    // Crop along one axis only, preserving the ground below the action.
    const vh=Math.min(h,w/aspect),vw=vh*aspect;
    const left=(w-vw)*.5,top=(h-vh)*(portrait||index===0?.48:.64);
    camera.aspect=aspect;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(vh/(2*f)));
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=2*(left+vw/2-w/2)/vw;
    camera.projectionMatrix.elements[9]=2*(horizon-top)/vh-1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.position.set(drift*h*.018,0,0);
    camera.lookAt(0,0,-f*2.15);
    camera.updateMatrixWorld();
    lastAspect=aspect;lastDrift=drift;
  }
  function prepare(renderer){
    if(bake)return;
    const width=Math.min(w,1800),height=Math.round(width*h/w);
    bake=new T.WebGLRenderTarget(width,height,{depthTexture:new T.DepthTexture(width,height)});
    const old=renderer.getRenderTarget();
    fit(w/h);
    // Only bake the reference-projected surfaces. Dynamic meshes are still
    // at their construction transforms until the first animation sample.
    const excluded=scene.children.filter(n=>n.visible&&n.material!==material&&!n.material?.defines?.COILS&&n!==sky);
    for(const object of excluded)object.visible=false;
    scene.overrideMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});
    renderer.setRenderTarget(bake);renderer.render(scene,camera);
    scene.overrideMaterial.dispose();scene.overrideMaterial=null;
    for(const object of excluded)object.visible=true;
    renderer.setRenderTarget(old);
    material.uniforms.depthMap.value=bake.depthTexture;
  }
  function dispose(){
    scene.traverse(n=>n.shadow?.dispose());
    scene.traverse(n=>{n.geometry?.dispose();for(const mat of [n.material].flat())if(mat&&mat!==material)mat.dispose();});
    material.dispose();bake?.dispose();
  }
  return {scene,camera,fit,prepare,dispose,material,portrait,w,h,f,horizon,ground,depth,point,random,add,place,batch,box,ball,rod,path,solid,floor,
    surfaceAtlas:{value:atlas(index,portrait)}};
}
