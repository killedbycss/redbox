import {traffic} from './memory-traffic.js?v=18';
import {foreground} from './memory-ground.js?v=18';
import {lighting} from './memory-motion.js';
import * as T from '../vendor/three.module.js';
import {model,atlas} from './memory-model.js?v=18';
import {orbit} from './memory-orbit.js?v=18';
import {desk} from './memory-desk.js?v=18';
import {city} from './memory-city.js?v=18';

export function createMemoryWorld(index,portrait=false){
  const world=model(index,portrait);
  lighting(world);
  [orbit,desk,city][index](world);
  return world;
}

export function createMemoryWorlds(){
  const sets=[];
  let portrait;
  const idle=globalThis.requestIdleCallback?.bind(globalThis)??(fn=>setTimeout(fn,100));
  function warm(index,vertical){
    idle(()=>{
      if(portrait!==vertical)return;
      sets[index]??=createMemoryWorld(index,vertical);
      if(index<2)warm(index+1,vertical);
    },{timeout:1800});
  }
  function layout(aspect){
    const vertical=aspect<.94;
    if(vertical===portrait)return;
    for(const world of sets)world?.dispose();
    sets.length=0;
    portrait=vertical;
    for(let i=0;i<3;i++)atlas(i,portrait);
    warm(0,vertical);
  }
  let street;
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{samples:4}));
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace});
  const composite=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={trafficLayer:{value:null},rock:{value:null},snowfield:{value:null},clock:{value:0},world:{value:0},aspect:{value:1},previous:{value:targets[0].texture},current:{value:targets[1].texture},progress:{value:0},visibility:{value:0}};
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;uniform sampler2D previous,current,rock,snowfield,trafficLayer;uniform float progress,visibility,clock,world,aspect;
      ${foreground}
      float flakes(vec2 point,float density,float speed){
        vec2 q=point*density+vec2(.38*sin(clock*.62+point.y*4.),clock*speed);
        vec2 cell=floor(q);
        vec2 jitter=fract(sin(vec2(dot(cell,vec2(13.1,91.7)),dot(cell,vec2(72.4,14.8))))*1258.31);
        float d=length(fract(q)-(.15+jitter*.7));
        return (1.-smoothstep(.008,.048,d))*step(.65,jitter.x);
      }
      vec3 atmosphere(vec3 color,float id){
        vec2 q=p*vec2(aspect,1.);
        if(id<.5){
          // Passing light on the carved scales.
          float band=p.x+.34*p.y-.18*clock+.14;
          color*=1.+.18*exp(-24.*band*band);
        }else if(id<1.5){
          float power=smoothstep(9.76,10.08,clock);
          color*=mix(.45,1.,power);
        }else{
          vec4 actor=texture2D(trafficLayer,p);
          color=color*(1.-actor.a)+mix(actor.rgb,vec3(.54,.58,.64)*actor.a,.083);
          float snow=flakes(q,13.,.68)+.55*flakes(q,22.,.83);
          color=mix(color,vec3(1.),.53*snow);
        }
        return color;
      }
      void main(){
        float reveal=smoothstep(p.x*.22,p.x*.22+.78,progress);
        vec3 color=mix(atmosphere(landscape(previous,max(0.,world-1.)),max(0.,world-1.)),atmosphere(landscape(current,world),world),reveal);
        gl_FragColor=vec4(mix(vec3(.012,.012,.011),color,visibility),1.);
        #include <colorspace_fragment>
      }`
  });
  composite.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const size=new T.Vector2();
  return {
    prepare:layout,
    render(renderer,index,progress,visibility,time){
      renderer.getDrawingBufferSize(size);
      layout(size.x/size.y);
      for(const target of [...targets,output])target.setSize(size.x,size.y);
      for(let i=0;i<2;i++){
        if(i===0&&progress===1)continue;
        const key=Math.max(0,index+i-1),world=sets[key]??=createMemoryWorld(key,portrait);
        world.prepare(renderer);
        world.fit(size.x/size.y,0,true);
        world.animate?.(Math.max(0,time-8*key));
        renderer.setRenderTarget(targets[i]);renderer.render(world.scene,world.camera);
      }
      if(index===2){
        street??=traffic();
        street.render(renderer,size,time-16,portrait);
        uniforms.trafficLayer.value=street.target.texture;
      }
      uniforms.rock.value=atlas(0,portrait);uniforms.snowfield.value=atlas(2,portrait);
      uniforms.clock.value=time;uniforms.world.value=index;uniforms.aspect.value=size.x/size.y;
      uniforms.progress.value=progress;uniforms.visibility.value=visibility;
      renderer.setRenderTarget(output);renderer.render(composite,camera);
      renderer.setRenderTarget(null);return output.texture;
    }
  };
}
