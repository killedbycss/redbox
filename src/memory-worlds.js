import {optics} from './memory-optics.js?v=night-2';
import {paperDesk} from './paper-desk.js?v=night-2';
import {glassStation} from './glass-station.js?v=night-2';
import {foreground} from './memory-ground.js?v=night-2';
import {lighting} from './memory-motion.js?v=20';
import * as T from '../vendor/three.module.js';
import {model,atlas,projectionReady} from './memory-model.js?v=22';
import {orbit} from './memory-orbit.js?v=20';


export function createMemoryWorld(index,portrait=false){
  if(index===1)return paperDesk();
  if(index===2)return glassStation();
  const world=model(index,portrait);
  lighting(world,index);
  orbit(world);
  return world;
}

export function createMemoryWorlds(){
  const sets=[];
  let portrait,gpu,lastFrame;
  const idle=globalThis.requestIdleCallback?.bind(globalThis)??(fn=>setTimeout(fn,100));
  function warm(index,vertical){
    idle(()=>{
      if(portrait!==vertical)return;
      const world=sets[index]??=createMemoryWorld(index,vertical);
      if(gpu)idle(()=>{
        if(sets[index]!==world)return;
        // Upload the repeated structure and prime shader variants away from the cut.
        world.prepare(gpu);
        gpu.compileAsync(world.scene,world.camera).catch(e=>console.warn('Memory warmup',e));
      },{timeout:1500});
      if(index<2)warm(index+1,vertical);
    },{timeout:1800});
  }
  function layout(aspect,active){
    const vertical=aspect<.94;
    if(vertical===portrait)return;
    // Keep the previous projection during a rotation until the new layout
    // can supply the textures for both sides of the current transition.
    atlas(0,vertical);
    if(portrait!==undefined&&active?.some(i=>i===0&&!projectionReady(i,vertical)))return;
    sets[0]?.dispose();
    sets[0]=lastFrame=undefined;
    portrait=vertical;
    warm(0,vertical);
  }
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace}));
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace});
  const composite=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={rock:{value:null},clock:{value:0},world:{value:0},aspect:{value:1},previous:{value:targets[0].texture},current:{value:targets[1].texture},progress:{value:0},visibility:{value:0}};
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;uniform sampler2D previous,current,rock;uniform float progress,visibility,clock,world,aspect;
      ${foreground}
      ${optics}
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
          color*=1.+.21*exp(-24.*band*band);
          color+=vec3(.004,.007,.012)*exp(-4.*dot(p-.5,p-.5));
        }else if(id<1.5){
          float value=dot(color,vec3(.22,.69,.09));
          vec3 tungsten=color*vec3(1.14,.94,.67);
          vec3 shadows=color*vec3(.52,.81,.59)+vec3(.0004,.003,.001);
          color=mix(shadows,tungsten,smoothstep(.005,.22,value));
          color=pow(max(color,vec3(0.)),vec3(1.16));
          vec2 falloff=(p-vec2(.48,.42))*vec2(1.14,1.);
          color*=1.-.74*smoothstep(.042,.57,dot(falloff,falloff));
        }else{
          float snow=flakes(q,13.,.68)+.55*flakes(q,22.,.83);
          color=mix(color,vec3(1.),.25*snow);
          float mist=.075*exp(-67.*(p.y-.425)*(p.y-.425));
          color=mix(color,vec3(.20,.34,.56),mist);
          color*=1.-.39*dot(p-.5,p-.5);
        }
        return color;
      }
      void main(){
        float reveal=smoothstep(p.x*.22,p.x*.22+.78,progress);
        vec3 color=atmosphere(landscape(current,world),world);
        if(reveal<1.){
          float before=max(0.,world-1.);
          color=mix(atmosphere(landscape(previous,before),before),color,reveal);
        }
        // Keep shadow tint, highlight roll-off and grain continuous across cuts.
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(luma),color,.97);
        color*=mix(vec3(.95,.99,1.055),vec3(1.055,1.017,.97),smoothstep(.035,.65,luma));
        color*=1.08/(1.+.105*luma);
        color*=1.-mix(.36,.065,smoothstep(16.,17.3,clock))*dot(p-.5,p-.5);
        color+=emulsion()*(.043*min(color,vec3(.52))+.014*sqrt(max(color,vec3(0.))));
        gl_FragColor=vec4(mix(vec3(.012,.012,.011),color,visibility),1.);
        #include <colorspace_fragment>
      }`
  });
  composite.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const size=new T.Vector2();

  return {
    prepare(aspect,renderer){gpu=renderer??gpu;layout(aspect);},
    ready(index,aspect,progress){
      const active=index>0&&progress<1?[index-1,index]:[index];
      layout(aspect,active);
      return active.every(i=>i!==0||projectionReady(i,portrait));
    },
    render(renderer,index,progress,visibility,time){
      renderer.getDrawingBufferSize(size);

      // Tracking the arms alone does not move the trains, desk or snow.
      if(lastFrame===time&&output.width===size.x&&output.height===size.y)return output.texture;
      lastFrame=time;
      output.setSize(size.x,size.y);
      for(let i=0;i<2;i++){
        if(i===0&&progress===1)continue;
        targets[i].setSize(size.x,size.y);
        const key=Math.max(0,index+i-1),world=sets[key]??=createMemoryWorld(key,portrait);
        world.prepare(renderer);
        world.fit(size.x/size.y,0,true);
        world.animate?.(Math.max(0,time-8*key));
        world.reflect?.(renderer,size);
        if(key===1&&renderer.shadowMap)renderer.shadowMap.needsUpdate=true;
        renderer.setRenderTarget(targets[i]);renderer.render(world.scene,world.camera);
      }
      uniforms.rock.value=atlas(0,portrait);
      uniforms.clock.value=time;uniforms.world.value=index;uniforms.aspect.value=size.x/size.y;
      uniforms.progress.value=progress;uniforms.visibility.value=visibility;
      renderer.setRenderTarget(output);renderer.render(composite,camera);
      renderer.setRenderTarget(null);return output.texture;
    }
  };
}
