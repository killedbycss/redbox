import * as T from '../vendor/three.module.js';
import {model,atlas} from './memory-model.js';
import {orbit} from './memory-orbit.js';
import {desk} from './memory-desk.js';
import {city} from './memory-city.js';

export function createMemoryWorld(index,portrait=false){
  const world=model(index,portrait);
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
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{samples:4}));
  const output=new T.WebGLRenderTarget(1,1,{depthBuffer:false,colorSpace:T.SRGBColorSpace});
  const composite=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={previous:{value:targets[0].texture},current:{value:targets[1].texture},progress:{value:0},visibility:{value:0}};
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;uniform sampler2D previous,current;uniform float progress,visibility;
      void main(){
        float reveal=smoothstep(p.x*.22,p.x*.22+.78,progress);
        vec3 color=mix(texture2D(previous,p).rgb,texture2D(current,p).rgb,reveal);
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
        world.fit(size.x/size.y,Math.sin((time-key*8-4)*.35),true);
        renderer.setRenderTarget(targets[i]);renderer.render(world.scene,world.camera);
      }
      uniforms.progress.value=progress;uniforms.visibility.value=visibility;
      renderer.setRenderTarget(output);renderer.render(composite,camera);
      renderer.setRenderTarget(null);return output.texture;
    }
  };
}
