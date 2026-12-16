import * as T from '../vendor/three.module.js';

// All surfaces share a finite tungsten source. Values are scene-linear until
// the shoulder below, since a render target bypasses Three's tone mapping.
const light = `
  varying vec3 world;
  uniform vec3 lamp;
  uniform float power;
  float hash(vec2 p){
    vec3 p3=fract(p.xyx*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  vec3 illuminate(vec3 base,vec3 n,float visibility,float ao,float gloss,float shine){
    vec3 v=normalize(cameraPosition-world),d=lamp-world;
    vec3 l=normalize(d),h=normalize(l+v);
    float cone=dot(l,normalize(vec3(3.7,5.9,-2.55)));
    float beam=smoothstep(.46,.97,cone)*power*58./dot(d,d);
    float nl=max(0.,dot(n,l));
    float spec=pow(max(0.,dot(n,h)),shine)*gloss;
    vec3 key=vec3(1.,.637,.283)*beam*visibility;
    vec3 ambient=vec3(.026,.035,.024)*(.78+.22*n.y);
    // Warm light reflected by the sheet under the subject.
    vec3 bounce=vec3(.27,.148,.065)*exp(-.53*world.y)*(.58-.41*n.y);
    vec3 fill=vec3(.081,.071,.047)*max(0.,dot(n,vec3(-.61,.17,.77)));
    vec3 radiance=base*(ambient+fill+bounce*power)*ao+key*(base*nl+spec);
    return radiance/(1.+.62*radiance);
  }
`;

export function surface(uniforms,fragment){
  return new T.ShaderMaterial({uniforms,
    vertexShader:`
      varying vec3 world,local,norm;
      varying vec2 st;
      void main(){
        local=position; st=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        norm=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:light+`
      varying vec3 local,norm;
      varying vec2 st;
      `+fragment+`
      void main(){
        gl_FragColor=vec4(shade(),1.);
        #include <colorspace_fragment>
      }`
  });
}

export const rubberSurface=`
  uniform sampler2D rubber;
  vec3 shade(){
    // Wrap the graphite around both worn ends, in object space.
    vec2 p=vec2(.5-local.y/3.52,.5-local.x/1.66);
    p.x+=.085*(.59-abs(local.z))*sign(p.x-.5);
    p.y+=.32*(.59-abs(local.z))*sign(.5-p.y);
    vec3 texel=texture2D(rubber,p).rgb;
    float tooth=hash(floor(p*vec2(1350.,630.)));
    float pits=hash(floor(local.xy*102.+local.z*47.));
    float height=texel.g+.09*tooth;
    vec3 n=normalize(norm);
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec3 u=cross(dy,n),v=cross(n,dx);
    float det=dot(dx,u);
    n=normalize(n-.012*(u*dFdx(height)+v*dFdy(height))*sign(det)/max(.000001,abs(det)));
    float edge=pow(1.-max(0.,dot(n,normalize(cameraPosition-world))),3.);
    float occlusion=.22+.78*smoothstep(0.,.33,world.y);
    vec3 base=mix(texel,vec3(texel.r),.51)*(.947+.12*tooth-.49*smoothstep(.982,1.,pits));
    vec3 lit=illuminate(base,n,1.,occlusion,.085,22.);
    return lit+vec3(.16,.087,.034)*edge*occlusion;
  }
`;

export const pageSurface=`
  uniform sampler2D railway;
  uniform mat4 inverseRubber,inversePencil;
  uniform float erase,pressure,motion;
  float rubberDistance(vec3 p){
    vec3 d=abs(p)-vec3(.546,1.422,.366);
    return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-.216;
  }
  // March towards the lamp in the moving eraser's coordinate system.
  // The fraction of the bulb occluded increases as the gap closes.
  float penumbra(vec3 p,vec3 dir,float dist){
    float t=max(.015,dist),vis=1.;
    for(int i=0;i<13;i++){
      if(t>7. || vis<.005)break;
      float gap=rubberDistance(p+t*dir);
      vis=min(vis,5.4*gap/t);
      t+=max(.025,gap);
    }
    return smoothstep(-.04,1.,vis);
  }
  float pencilDistance(vec3 p){
    float radius=mix(.146,.008,smoothstep(2.53,3.21,p.x));
    p.x-=clamp(p.x,-2.98,3.19);
    return length(p)-radius;
  }
  vec3 shade(){
    vec3 p=(inverseRubber*vec4(world,1.)).xyz;
    vec3 dir=normalize(lamp-world);
    float dist=max(0.,rubberDistance(p));
    float vis=penumbra(p,mat3(inverseRubber)*dir,dist);
    vec3 q=(inversePencil*vec4(world,1.)).xyz;
    vec3 ray=mat3(inversePencil)*dir;
    float t=clamp(-dot(q.yz,ray.yz)/dot(ray.yz,ray.yz),0.,1.);
    float silhouette=pencilDistance(q+ray*t);
    vis*=smoothstep(-.014-.19*t,.014+.19*t,silhouette);
    float gap=max(0.,pencilDistance(q));
    float ao=(1.-.79*exp(-12.*dist)-.18*exp(-2.7*dist))*(1.-.9*exp(-20.*gap));
    vec2 coord=st;
    coord.x-=.028*motion*(1.-smoothstep(.46,.55,coord.y));
    vec3 art=texture2D(railway,coord).rgb;
    float fibre=hash(floor(st*vec2(2930.,1810.)));
    float drag=hash(vec2(floor(world.z*81.),0.));
    float track=abs(world.z-.79+.085*sin(world.x*3.4))+.095*drag+.073*fibre;
    float wiped=pressure*(1.-smoothstep(.6,.79,track))
        *smoothstep(-.11,.09,erase-world.x+.15*drag)*smoothstep(-4.87,-4.37,world.x+.11*fibre);
    vec3 trace=mix(vec3(.89,.848,.79),art,.045+.14*drag);
    vec3 base=mix(art,trace,wiped)*(.925+.144*fibre);
    vec3 n=normalize(norm+vec3(.038*(fibre-.5),0.,.035*(drag-.5)));
    return illuminate(base,n,vis,ao,.047,29.);
  }
`;

export const pencilSurface=`
  vec3 shade(){
    float x=local.x;
    float a=atan(local.z,local.y);
    float fleck=hash(floor(vec2(x*231.,a*34.)));
    float stria=hash(vec2(floor(a*83.+.7*sin(11.*x)),0.));
    vec3 n=normalize(norm);
    float gloss=.34,shine=75.;
    vec3 base=vec3(.48,.059,.012)*(.76+.26*stria+.1*fleck);
    vec3 wood=vec3(.85,.55,.31)*(.66+.31*stria+.165*fleck);
    if(x< -2.74){
      base=vec3(.51,.146,.094)*(.65+.4*fleck);
      gloss=.04;
    }else if(x< -2.24){
      float groove=cos(x*140.);
      float band=smoothstep(.102,.119,abs(x+2.49));
      float ridge=band*groove;
      base=vec3(.68,.51,.28)*(.62+.16*ridge+.19*fleck);
      n=normalize(n+vec3(.31*band*sin(x*140.),0.,0.));
      gloss=2.7;shine=58.;
    }else if(x>3.04+.008*stria){
      base=vec3(.038,.035,.032)*(.64+.52*fleck);
      gloss=.71;
    }else if(x>2.48+.073*cos(6.*a)+.023*stria || fleck>.985 && stria>.64){
      base=wood;gloss=.07;
    }
    float ao=.16+.84*smoothstep(.0,.15,world.y);
    return illuminate(base,n,1.,ao,gloss,shine);
  }
`;
