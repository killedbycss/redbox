import {TextureLoader, SRGBColorSpace} from '../vendor/three.module.js';

// The two source portraits already in the project provide detail only on
// visible facial planes. These coordinates live on the full sculpt, never
// in camera or pane space. The back, silhouette, ears and neck use the GLB.
const sources={
  musk:`
    // Royal Society portrait, measurements in a 375 x 500 frame.
    float lower=1.-smoothstep(7.45,7.91,p.y);
    float x=173.6+101.*p.x+4.3*lower+25.*max(1.48-p.z,0.);
    float y=164.25-(p.y-8.206)*98.-4.65*p.x;
    y+=1.7*exp(-portraitSquare((p.y-7.8)/.19))-2.*lower;
    vec2 coord=vec2(x/375.,1.-y/500.);
    float bounds=smoothstep(115.,138.,x)*(1.-smoothstep(218.,247.,x));
    bounds*=smoothstep(84.,108.,y)*(1.-smoothstep(256.,279.,y));
    vec3 photo=texture2D(sourcePortrait,coord).rgb;
    // Balance the right-hand softbox so the scene's key can turn the face.
    photo*=mix(1.29,.65,smoothstep(125.,215.,x));
    photo=photo*vec3(.94,.815,.72);
    photo=photo/(1.+.26*photo)+.018*base;
    float influence=.905;
  `,
  dostoevsky:`
    // N. Doss portrait, measurements in a 475 x 600 frame. Perspective
    // shifts the projecting bridge towards the visible right cheek.
    float x=255.+92.*p.x+39.*(p.z-1.47);
    float y=156.-(p.y-8.187)*97.-6.*p.x;
    vec2 coord=vec2(x/475.,1.-y/600.);
    float bounds=smoothstep(168.,197.,x)*(1.-smoothstep(291.,309.,x));
    bounds*=smoothstep(65.,110.,y)*(1.-smoothstep(222.,250.,y));
    float value=texture2D(sourcePortrait,coord).r;
    vec3 photo=vec3(.72,.42,.275)*pow(value,.68);
    photo*=mix(.73,1.23,smoothstep(199.,291.,x));
    float influence=.86;
  `
};
const cache=new Map();
export async function registerPortrait(name){
  if(!sources[name])return;
  if(!cache.has(name))cache.set(name,(async()=>{
    const url=new URL('../assets/gallery/'+name+'-relief.jpg',import.meta.url);
    const texture=await new TextureLoader().loadAsync(url.href);
    texture.colorSpace=SRGBColorSpace;
    return {name,texture};
  })().catch(error=>{
    cache.delete(name);
    console.warn('Using vertex pigments only',name,error);
  }));
  return cache.get(name);
}

export function projectDetail(shader,source){
  shader.uniforms.sourcePortrait={value:source.texture};
  shader.vertexShader='varying vec3 headSpace;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nheadSpace=position*3.+vec3(0.,7.8,.55);');
  shader.fragmentShader=`
    varying vec3 headSpace;
    uniform sampler2D sourcePortrait;
    float portraitSquare(float a){return a*a;}
    float sourceWeight;
    vec3 registerSurface(vec3 base,vec3 p){
      ${sources[source.name]}
      float coverage=bounds*smoothstep(1.18,1.405,p.z);
      sourceWeight=coverage*influence;
      return mix(base,photo,sourceWeight);
    }
  `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
    'diffuseColor.rgb=registerSurface(diffuseColor.rgb,headSpace);\n#include <roughnessmap_fragment>')
    .replace('#include <opaque_fragment>',`
      // The source has residual portrait lighting. Compress the second
      // key light only inside the projection to avoid double eye shadows.
      outgoingLight=mix(outgoingLight,diffuseColor.rgb*.96,sourceWeight*.46);
      #include <opaque_fragment>
    `);
}
