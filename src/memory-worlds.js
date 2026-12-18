import {optics} from './memory-optics.js?v=product-3';
import {paperDesk,deskReady} from './paper-desk.js?v=product-26';
import {budget} from './quality.js?v=product-5';
import {glassStation,stationReady} from './glass-station.js?v=product-3';
import {foreground} from './memory-ground.js?v=product-3';
import {lighting} from './memory-motion.js?v=product-3';
import * as T from '../vendor/three.module.js';
import {model,atlas,projectionReady} from './memory-model.js?v=product-26';
import {orbit} from './memory-orbit.js?v=product-26';


export function requestMemoryTextures(){
  atlas(0,false);
  deskReady();
  stationReady();
}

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
  let portrait,gpu,lastFrame,lastTick,eager=true;
  const idle=globalThis.requestIdleCallback?.bind(globalThis)??(fn=>requestAnimationFrame(()=>setTimeout(fn,0)));
  // Yield between geometry, texture uploads and the first draw.
  const backgroundSlot=()=>new Promise(resolve=>idle(()=>resolve(),{timeout:180}));
  function warm(index,vertical){
    idle(()=>{
      if(eager||portrait!==vertical)return;
      const world=sets[index]??=createMemoryWorld(index,vertical);
      if(gpu)idle(()=>{
        if(eager||sets[index]!==world)return;
        // Upload the repeated structure and prime shader variants away from the cut.
        world.prepare(gpu);
        // Start compilation without polling materials that a resize can dispose.
        gpu.compile(world.scene,world.camera);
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
    if(!eager)warm(0,vertical);
  }
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{samples:budget.high?budget.samples:0,colorSpace:T.SRGBColorSpace}));
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace});
  const composite=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={rock:{value:null},clock:{value:0},world:{value:0},aspect:{value:1},previous:{value:targets[0].texture},current:{value:targets[1].texture},progress:{value:0},visibility:{value:0}};
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;uniform sampler2D previous,current,rock;uniform float progress,visibility,clock,world,aspect;
      ${foreground}
      ${optics}
      vec3 atmosphere(vec3 color,float id){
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
          color*=1.-.28*dot(p-.5,p-.5);
        }
        return color;
      }
      void main(){
        float reveal=smoothstep(p.x*.22,p.x*.22+.78,progress);
        vec3 color=vec3(0.);
        if(reveal>0.)color=atmosphere(landscape(current,world),world);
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
        gl_FragColor=vec4(mix(vec3(0.),color,visibility),1.);
        #include <colorspace_fragment>
      }`
  });
  composite.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const size=new T.Vector2();

  return {
    async preload(renderer,aspect,onProgress){
      eager=true;gpu=renderer;layout(aspect);deskReady();stationReady();
      for(let index=0;index<3;index++){
        await backgroundSlot();
        const world=sets[index]??=createMemoryWorld(index,portrait);
        world.fit(aspect,0,true);
        // All texture requests have now been issued; wait for decode before upload.
        const started=performance.now();
        while(!(index===0?projectionReady(0,portrait):index===1?deskReady():stationReady())){
          if(performance.now()-started>120000)throw new Error('Memory textures did not load');
          await new Promise(resolve=>setTimeout(resolve,35));
        }
        await backgroundSlot();
        if(world!==sets[index]){index--;continue;}
        world.prepare(renderer);
        await backgroundSlot();
        if(world!==sets[index]){index--;continue;}
        // Allocate the actual framebuffers and issue all draws, but shade
        // only a tile while this world is off screen.
        for(const target of [...targets,output])target.scissorTest=true;
        const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate;
        try{
          this.render(renderer,index,index===0?1:.5,1,8*index+1);
        }finally{
          for(const target of [...targets,output])target.scissorTest=false;
          renderer.setRenderTarget(previous);
          renderer.shadowMap.needsUpdate=shadow;
        }
        lastFrame=undefined;
        onProgress?.(index+1);
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      lastFrame=undefined;
      eager=false;
    },
    get preparedBackground(){return output.texture;},
    prepare(aspect,renderer){gpu=renderer??gpu;stationReady();layout(aspect);},
    ready(index,aspect,progress){
      const active=index>0&&progress<1?[index-1,index]:[index];
      layout(aspect,active);
      return active.every(i=>i===2?stationReady():i!==0||projectionReady(i,portrait));
    },
    render(renderer,index,progress,visibility,time){
      renderer.getDrawingBufferSize(size);
      // The moving background has its own depth and colour attachments.
      // Keep the seated figure and typography at the main view resolution.
      if(!budget.high)size.multiplyScalar(Math.min(1,Math.sqrt((budget.low?380000:930000)/(size.x*size.y)))).floor();

      // Tracking the arms alone does not move the trains, desk or snow.
      const tick=index===2?Math.floor(Date.now()/1000):null;
      if(lastFrame===time&&lastTick===tick&&uniforms.world.value===index&&uniforms.progress.value===progress&&uniforms.visibility.value===visibility&&output.width===size.x&&output.height===size.y)return output.texture;
      lastFrame=time;lastTick=tick;
      output.setSize(size.x,size.y);
      if(output.scissorTest)output.scissor.set(0,0,24,24);
      for(let i=0;i<2;i++){
        if((i===0&&progress===1)||(i===1&&progress===0))continue;
        targets[i].setSize(size.x,size.y);
        if(targets[i].scissorTest)targets[i].scissor.set(0,0,24,24);
        const key=Math.max(0,index+i-1),world=sets[key]??=createMemoryWorld(key,portrait);
        world.prepare(renderer);
        world.fit(size.x/size.y,0,true);
        world.animate?.(Math.max(0,time-8*key),key===2?new Date(tick*1000):undefined);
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
