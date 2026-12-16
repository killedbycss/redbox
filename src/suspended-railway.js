import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

const length=12.8,halfWidth=1.37,halfHeight=1.39;
const axis=6.64,bodyY=axis-2.12;

// Project the two elevations onto a single continuous skin. Bend the shoulders
// of the roof more than the sill and keep the door jambs on the straight side.
function coachShell(returning){
  const g=new RoundedBoxGeometry(halfWidth*2,halfHeight*2,length,6,.35);
  const {position,normal,uv}=g.attributes;
  const view=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const face=Math.floor(6*i/position.count);
    const top=Math.max(0,(y-1.04)/.35);
    const u=x/halfWidth,v=z/(length*.5);
    const t=(halfHeight-y)/(halfHeight*2);
    // The original photographs include a curved silhouette and a small
    // amount of background. Follow that contour when sampling the atlas.
    const inset=Math.pow(Math.abs(u),7);
    const roof=331+145*inset;
    const flank=54+37*Math.pow(Math.abs(v),32);
    const side=face<2,along=face===0?-v:v;
    const [px,py]=returning?
      (side?[627+along*608,674+t*282]:
        [315+u*300,18+120*inset+t*(624-120*inset)]):
      side?[724+along*680,flank+t*(297-flank)]:
      face===4?[722+u*353,roof+t*(1053-roof)]:[722+u*230,face===2?70:287];
    uv.setXY(i,px/(returning?1254:1448),1-py/(returning?1254:1086));
    position.setXYZ(i,x*(1-.09*top*top),y,z-.12*u*u*Math.max(0,normal.getZ(i)));
    view.push(side||face===4?1:0);
  }
  g.setAttribute('panel',new T.Float32BufferAttribute(view,1));
  return g;
}

function lacquer(atlas,hall){
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},hall:{value:hall}},
    vertexShader:`attribute float panel;
      varying vec2 coord; varying float face;
      varying vec3 v,n,local;
      void main(){
        coord=uv;face=panel;local=position;
        n=mat3(modelMatrix)*normal;
        v=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`uniform sampler2D atlas,hall;
      varying vec2 coord; varying float face;
      varying vec3 v,n,local;
      void main(){
        vec3 color=texture2D(atlas,coord).rgb;
        vec3 N=normalize(n),eye=normalize(cameraPosition-v);
        vec3 ray=reflect(-eye,N);
        float edge=pow(1.-max(dot(eye,N),0.),3.);
        float distanceToEye=length(cameraPosition-v);
        // Sample the windows and lamps along the wall hit by the reflected ray.
        float wall=(12.5-sign(ray.x)*v.x)/max(.08,abs(ray.x));
        vec3 hit=v+ray*wall;
        vec2 st=vec2(.16+.68*step(0.,ray.x),.38)+
          vec2(.115*sin(.23*hit.z),.042*(hit.y-3.));
        vec3 environment=texture2D(hall,clamp(st,.01,.99)).rgb;
        float glass=smoothstep(-.36,-.23,local.y)*(1.-smoothstep(.59,.72,local.y));
        float warm=smoothstep(.035,.42,color.r-color.b);
        float light=glass*warm+smoothstep(.48,.94,color.r);
        float pool=.5+.5*cos(v.z*.89+.6);
        vec3 ambient=mix(vec3(.59,.72,.91),vec3(1.13,.98,.92),pool);
        color*=mix(ambient,vec3(1.34,1.16,1.),clamp(light,0.,1.));
        color+=environment*(.032+.105*glass+.21*edge)*smoothstep(.0,.22,abs(ray.x));
        color+=vec3(.17,.29,.44)*pow(max(0.,ray.y),4.);
        color*=1.-.64*max(0.,-N.y);
        if(face<.5)color*=.22;
        float haze=1.-exp(-.00022*distanceToEye*distanceToEye);
        gl_FragColor=vec4(mix(color,vec3(.155,.264,.41),haze),1.);
        #include <colorspace_fragment>
      }`
  });
}

export function suspendedRailway(set,atlas,details,hall){
  const {group,mesh,box,rod,paint,glow,rounded,place,scene}=set;
  const iron=paint(0x283139,.46,.48),black=paint(0x121a20,.64,.28);
  const steel=paint(0x687581,.34,.55),brass=paint(0x906f47,.47,.59);
  const chassis=new T.PlaneGeometry(2.35,12.52);
  const uv=chassis.attributes.uv;
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,.012+.976*uv.getY(i),.012+.195*uv.getX(i));
  }
  const underside=new T.MeshBasicMaterial({map:details,color:0x9eaabe});
  // Use a strip of the underframe for the rolled steel rail webs.
  const web=details.clone();
  web.offset.set(.012,.012);web.repeat.set(.976,.194);web.needsUpdate=true;
  const girder=new T.MeshStandardMaterial({map:web,roughness:.52,metalness:.29});
  girder.addEventListener('dispose',()=>web.dispose());
  function track(x){
    const bridge=group(x,0,0);
    const beam=(...args)=>box(...args,bridge);
    const tie=(...args)=>rod(...args,bridge);
    for(const s of [-1,1]){
      const xx=s*.46;
      for(let z=2;z>=-64;z-=6)
        box(girder,xx,axis+.22,z,6,.43,.145,bridge,0,Math.PI/2,0);
      for(const h of [.02,.43])beam(steel,xx,axis+h,-31,.24,.065,74);
      beam(black,xx,axis-.05,-31,.17,.075,74);
      for(let z=1;z>-68;z-=4){
        beam(iron,xx,axis+.22,z,.185,.4,.095);
        beam(iron,xx,axis+.22,z+.13,.185,.4,.065);
        if(s===1)beam(iron,0,axis+.5,z,1.42,.16,.22);
        if((z-1)%8!==0)continue;
        const top=6.25+10.4*Math.sqrt(1-Math.pow((x+xx)/12.5,2));
        tie(iron,[xx,axis+.46,z],[xx,top,z],.065);
        tie(iron,[xx,axis+.54,z+s*2],[xx,axis+3.32,z],.052);
        for(const h of [.66,1.04,3.34])tie(steel,[xx,axis+h,z],[xx,axis+h+.12,z],.098);
        for(const dz of [-.067,.067])beam(steel,xx,axis+.29,z+dz,.21,.069,.04);
      }
    }
    return bridge;
  }
  function convoy(x,returning){
    const bridge=track(x);
    const shell=coachShell(returning),carPaint=lacquer(returning?details:atlas,hall);
    const root=group(x,bodyY,0);
    for(let i=0;i<3;i++){
      const z=-length*.5-i*(length+.48);
      mesh(shell,carPaint,0,0,z,root);
      // Bellows, recessed service trays and longitudinal stringers.
      if(i<2){
        for(let j=0;j<6;j++)box(j%2?iron:black,0,-.05,z-length*.5-.04-j*.08,2.21,2.28,.087,root);
      }
      box(black,0,-1.4,z,2.29,.12,12.4,root);
      mesh(chassis,underside,0,-1.464,z,root).rotation.x=Math.PI/2;
      for(let k=-5;k<=5;k++){
        box(black,0,-1.475,z+k,2.27,.044,.058,root);
        if(k%3===0)rod(black,[-.72,-1.5,z+k+.38],[.21,-1.5,z+k+.38],.132,root);
      }
      for(const s of [-1,1]){
        rod(iron,[s*.91,-1.51,z-6.1],[s*.91,-1.51,z+6.1],.049,root);
        rod(black,[s*1.01,-1.5,z-6.1],[s*1.01,-1.5,z+6.1],.032,root);
        box(steel,s*1.32,-1.29,z,.046,.048,12.14,root);
        box(steel,s*1.374,-.42,z,.027,.023,10.32,root);
        for(const end of [-1,1]){
          const door=z+5.52*end;
          rod(brass,[s*1.408,-.98,door],[s*1.408,.22,door],.022,root);
          for(const y of [-.98,.22])rod(brass,[s*1.34,y,door],[s*1.41,y,door],.028,root);
          // Twin roof bogies straddle the lower flange of each rail.
          const bogie=z+end*4.52;
          box(black,s*.46,1.57,bogie,.46,.43,2.14,root);
          box(iron,s*.6,1.86,bogie,.18,.44,1.79,root);
          for(const dz of [-.61,.61]){
            rod(black,[s*.2,1.96,bogie+dz],[s*.72,1.96,bogie+dz],.224,root);
            rod(steel,[s*.71,1.96,bogie+dz],[s*.76,1.96,bogie+dz],.092,root);
          }
        }
      }
    }
    rounded(iron,0,-1.39,-.15,2.44,.16,.23,.07,root);
    box(black,0,-1.43,.01,.52,.21,.25,root);
    for(const s of [-1,1]){
      const light=returning?0xff300b:0xffb457;
      const x=s*(returning ? .95 : .884),y=returning ? -.843 : -.574;
      glow(x,y,.077,returning ? .9 : 2.55,light,returning ? .46 : .58,root);
      glow(x,y,.085,.66,returning?light:0xffeabe,.68,root);
      rod(brass,[s*1.394,-.84,-.21],[s*1.394,.13,-.21],.023,root);
      for(const h of [-.84,.13])rod(brass,[s*1.394,h,-.21],[s*1.22,h,-.21],.024,root);
    }
    return {root,bridge};
  }
  const express=convoy(-4.55,false),local=convoy(4.55,true);
  const spill=place(new T.PointLight(0xffb469,12,9),0,0,0,scene);
  local.bridge.position.y=1.14;
  local.root.position.y=bodyY+local.bridge.position.y;
  return (time,narrow,wide)=>{
    const separation=T.MathUtils.lerp(4.55,2.52,narrow);
    express.root.position.x=express.bridge.position.x=-separation;
    local.root.position.x=local.bridge.position.x=separation;
    express.root.position.z=T.MathUtils.lerp(-17.2+1.66*time,-26.5+2.32*time,narrow)-wide*2.6;
    local.root.position.z=-10.6-2.21*time-7.9*narrow-wide*3.1;
    spill.position.copy(express.root.position);
    spill.position.z+=.88;
    return express.root.position;
  };
}
