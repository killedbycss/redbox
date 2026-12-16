import {projectDetail} from './portrait-registration.js?v=product-3';
import {ShaderChunk} from '../vendor/three.module.js';

// Keep the vertex pigments and AO in the GLB. Only detail that responds
// to the lens resolution or the direction of the light is shaded here.
const features={
  Skin:{
    varying:'varying vec3 portraitPosition;',
    vertex:'portraitPosition=position*3.+vec3(0.,7.8,.55);',
    declarations:`
      float skinNoise(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.zyx+31.17);
        return fract((p.x+p.y)*p.z)-.5;
      }
      float pores(vec3 p){
        vec3 a=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        vec3 i=vec3(1.,0.,0.);
        return mix(
          mix(mix(skinNoise(a),skinNoise(a+i),t.x),
              mix(skinNoise(a+i.yxz),skinNoise(a+vec3(1.,1.,0.)),t.x),t.y),
          mix(mix(skinNoise(a+i.zyx),skinNoise(a+vec3(1.,0.,1.)),t.x),
              mix(skinNoise(a+vec3(0.,1.,1.)),skinNoise(a+1.),t.x),t.y),t.z);
      }`,
    pigment:`
      vec3 p=portraitPosition;
      float screenWidth=max(length(dFdx(p)),length(dFdy(p)));
      float fine=pores(p*48.)*(1.-smoothstep(.011,.036,screenWidth));
      float mottle=pores(p*13.);
      float front=smoothstep(.88,1.42,p.z);
      float oil=front*exp(-4.*p.x*p.x)*smoothstep(7.64,7.99,p.y);
      diffuseColor.rgb*=1.+vec3(.03,.055,.067)*mottle+fine*.124;
    `,
    finish:`
      roughnessFactor=clamp(.595-.126*oil+.08*mottle+.17*fine,.37,.77);
    `,
    normal:`
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(a,dx);
      float bump=.00037*fine+.000155*mottle;
      normal=normalize(normal-sign(det)*(a*dFdx(bump)+b*dFdy(bump))/max(abs(det),1e-9));
    `,
    light:`
      // Warm colour at the shadow terminator and a thin translucent edge.
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*vec3(.095,.048,.035)*(.45+edge);
    `
  },
  Hair:{
    vertex:'flow=uv;',
    varying:'varying vec2 flow;',
    pigment:`
      float u=flow.x+.008*sin(flow.y*8.+flow.x*11.);
      float freq=max(fwidth(u),.0001);
      float strand=sin(38.*u+1.8*sin(u*17.))*(1.-smoothstep(.046,.106,freq));
      float thread=sin(145.*u+.5*sin(113.*u))*(1.-smoothstep(.009,.036,freq));
      diffuseColor.rgb*=.94+.37*strand+.27*thread;
    `,
    finish:'roughnessFactor=.633-.062*strand-.045*thread;',
    light:`
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      outgoingLight=outgoingLight*(.86+.155*strand+.115*thread)+vec3(.016,.014,.012)*edge;
    `
  },
  Eyes:{
    light:`
      vec3 R=reflect(-normalize(vViewPosition),normal);
      float catchLight=pow(max(0.,dot(R,normalize(vec3(-.54,.65,1.)))),160.);
      outgoingLight=diffuseColor.rgb*.24+outgoingLight*.77+vec3(1.,.96,.9)*catchLight*.75;
    `
  }
};

export function finishPortrait(model,source){
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const mat=mesh.material;
    const layer=features[mat.name];
    if(!layer)return;
    const detail=mat.name==='Eyes'||mat.name==='Skin'?source:undefined;
    mat.customProgramCacheKey=()=> 'portrait-2-'+mat.name+(detail?.atlas?'atlas':detail?.name??'');
    mat.onBeforeCompile=shader=>{
      if(layer.vertex){
        const varying=layer.varying;
        shader.vertexShader=varying+'\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n'+layer.vertex);
        shader.fragmentShader=varying+(layer.declarations??'')+'\n'+shader.fragmentShader;
      }
      for(const [chunk,code] of [['color_fragment',layer.pigment],['roughnessmap_fragment',layer.finish],
        ['normal_fragment_maps',layer.normal]]){
        if(code)shader.fragmentShader=shader.fragmentShader.replace('#include <'+chunk+'>',
          '#include <'+chunk+'>\n'+code);
      }
      if(detail)projectDetail(shader,detail);
      if(mat.name==='Skin'){
        const wrapped=ShaderChunk.lights_physical_pars_fragment.replace(
          'vec3 irradiance = dotNL * directLight.color;',
          `float incidence=dot(geometryNormal,directLight.direction);
           vec3 wrap=vec3(.27,.126,.072);
           vec3 irradiance=max(vec3(0.),(incidence+wrap)/(1.+wrap))*directLight.color;`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',wrapped);
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        layer.light+'\n#include <opaque_fragment>');
    };
  });
}
