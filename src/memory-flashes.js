import {plume,turbulence} from './memory-plume.js?v=product-3';
import * as T from '../vendor/three.module.js';

// The emitter, moving pulse and impact share a coordinate system measured
// along the ray, in the same reference pixels as the stone vertices.
const vertexShader=`
  varying vec2 xy;
  void main(){
    xy=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec2 xy;
  uniform float span,age,scale;
  ${turbulence}
  float glare(vec2 p){
    return 1.5*exp(-dot(p,p)*.093)+.23*exp(-dot(p,p)*.008)+.053*exp(-dot(p,p)*.00095);
  }
  void main(){
    vec2 p=xy-vec2(span,0.);
    float travel=.05+span*.0004;
    float hit=age-travel;
    float muzzle=smoothstep(0.,.028,age)*(1.-smoothstep(.15,.44,age));
    float burn=smoothstep(-.012,.026,hit)*(1.-smoothstep(.21,.74,hit));
    float u=clamp(xy.x/span,0.,1.);
    float localTime=age-u*travel;
    float pulse=smoothstep(0.,.017,localTime)*(1.-smoothstep(.22,.34,localTime));
    float width=max(.8,fwidth(xy.y));
    float core=exp(-2.7*pow(abs(xy.y)/width,2.))/width+.044*exp(-.15*xy.y*xy.y);
    float streak=core*pulse*step(0.,xy.x)*step(xy.x,span);
    vec3 blue=vec3(.39,.70,1.),amber=vec3(1.,.69,.39);
    vec3 color=blue*glare(xy)*muzzle;
    color+=mix(blue,amber,smoothstep(.35,1.,u))*streak*(.93+.13*cos(age*91.));
    color+=amber*glare(p)*burn*(1.+.16*sin(91.*hit));
    color+=vec3(.052,.112,.21)*glare(xy+vec2(50.*scale,0.))*(.28+.72*muzzle);
    // Vented dust grows and drifts away after the flash.
    vec2 cloud=(p-vec2(-19.,33.)*hit)/(9.+max(hit,0.)*30.);
    float smoke=noise(cloud*2.+hit)*.64+noise(cloud*5.-hit)*.36;
    color+=vec3(.076,.09,.104)*smoke*exp(-dot(cloud,cloud))*smoothstep(0.,.17,hit)*(1.-smoothstep(.29,1.2,hit));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

export function flashes(m,coils,P){
  const {scene,point,w,horizon,f}=m;
  const vertices=coils.geometry.attributes.position;
  const material=new T.MeshStandardMaterial({color:0x656975,emissive:0x15191d,metalness:.35,roughness:.45});
  const detail=new T.MeshStandardMaterial({color:0xc6c0b9,emissive:0x292a2f,roughness:.68});
  function track(tx,ty){
    const [X,Y]=P(tx,ty,1);
    let closest=Infinity,anchor=0,ox=0,oy=0;
    for(let j=0;j<vertices.count;j++){
      const d=-vertices.getZ(j)/f,dx=vertices.getX(j)/d+w*.5-X,dy=horizon-vertices.getY(j)/d-Y;
      const score=dx*dx+dy*dy;
      if(score<closest){closest=score;anchor=j;ox=dx;oy=dy;}
    }
    const at=new T.Vector2();
    return ()=>{
      const d=-vertices.getZ(anchor)/f;
      return at.set(vertices.getX(anchor)/d+w*.5-ox,horizon-vertices.getY(anchor)/d-oy);
    };
  }
  const vents=[[920,673,-.26,93],[1252,732,2.79,71],[658,510,3.3,76],[1410,211,-.43,88],[1264,252,2.89,60]].map(([x,y,angle,length],i)=>{
    const steam=plume(false,i*18.3),position=track(x,y);
    steam.rotation.z=angle;steam.scale.set(length*1.42,length*1.8,1);
    scene.add(steam);
    return t=>{
      const at=position();
      steam.position.copy(point(at.x,at.y,1.67));
      steam.material.uniforms.clock.value=t;
    };
  });
  const shots=[
    m.portrait?[946,307,848,327,1.83,1.69,.56]:[524,307,793,381,1.83,1.69,1],
    m.portrait?[1104,623,1087,725,1.89,1.36,.55]:[1730,539,1534,519,1.89,1.36,.88],
    [1277,375,m.portrait?1321:1379,m.portrait?244:283,1.94,1.16,.51]
  ].map(([x,y,tx,ty,start,period,scale],i)=>{
    const ship=new T.Group();
    function hull(a,b,c,l,r,d,mat){
      const part=new T.Mesh(new T.BoxGeometry(l,r,d),mat);
      part.position.set(a,b,c);ship.add(part);
    }
    hull(-31,0,0,53,8,9,material);
    for(const s of [-1,1]){
      hull(-41,s*6,0,27,4,5,material);
      hull(-50,s*6,2,8,3,4,detail);
      hull(-12,s*2,1,24,1.5,2,detail);
    }
    for(let j=0;j<5;j++)hull(-23-5*j,0,4,2,11,4,j%2?material:detail);
    const uniforms={span:{value:0},age:{value:0},scale:{value:scale}};
    const fx=new T.Mesh(new T.PlaneGeometry(540,200).translate(170,0,0),
      new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthWrite:false,transparent:true,
        blending:T.AdditiveBlending,toneMapped:false}));
    ship.name='Orbiter '+(i+1);fx.name='Light pulse '+(i+1);
    fx.renderOrder=2;
    scene.add(ship,fx);
    const position=track(tx,ty);
    return t=>{
      const age=(t-start+period*3)%period;
      const {x:rx,y:ry}=position();
      const climb=i===1&&!m.portrait?155*T.MathUtils.smootherstep(t,2.15,5.35):0;
      const [sx,sy]=P(x+7*Math.sin(t*.86+i),y+11*Math.sin(t*.73+i*2)-climb,1);
      const angle=Math.atan2(sy-ry,rx-sx);
      const z=1.64;
      ship.position.copy(point(sx,sy,z));ship.rotation.z=angle;ship.scale.setScalar(scale*z);
      fx.position.copy(ship.position);fx.rotation.z=angle;fx.scale.setScalar(z);
      uniforms.span.value=Math.hypot(rx-sx,ry-sy);
      uniforms.age.value=age;
    };
  });
  return t=>{for(const update of shots)update(t);for(const update of vents)update(t);};
}
