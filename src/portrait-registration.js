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
// Eye centre in pixels, pixels per unit across the eyes, roll, then
// vertical anchors for nostrils and lip seam (model Y, atlas Y).
const landmarks={
  aster:     [[268,211,193,-6],[7.75,294,7.47,356]],
  tsoi:      [[774,208,187, 5],[7.78,298,7.48,353]],
  kojima:    [[1290,207,211,0],[7.83,311,7.59,366]],
  pasternak: [[271,720,225,-7],[7.65,825,7.39,889]],
  socrates:  [[782,701,208, 2],[7.94,768,7.55,832]]
};
const atlasProjection=`
  float eyeY=8.20;
  float noseY=anchors.x;
  float mouthY=anchors.z;
  float y=eyes.y+(eyeY-p.y)*(anchors.y-eyes.y)/(eyeY-noseY);
  float below=anchors.y+(noseY-p.y)*(anchors.w-anchors.y)/(noseY-mouthY);
  y=mix(y,below,smoothstep(-.055,.055,noseY-p.y));
  y+=eyes.w*p.x;
  float x=eyes.x+p.x*eyes.z;
  vec2 coord=vec2(x/1536.,1.-y/1024.);
  float bounds=(1.-smoothstep(91.,140.,abs(x-eyes.x)))
    *smoothstep(-171.,-81.,y-eyes.y)*(1.-smoothstep(193.,240.,y-eyes.y));
  vec3 photo=texture2D(sourcePortrait,coord).rgb*vec3(.95,.89,.82);
  float influence=.955;
  // Ease the residual studio exposure into the surrounding vertex colour.
  photo=mix(photo,base,.21*(1.-smoothstep(-105.,-22.,y-eyes.y)));
`;
const cache=new Map();
export async function registerPortrait(name){
  const atlas=landmarks[name];
  if(!sources[name]&&!atlas)return;
  const file=atlas?'skin-atlas.jpg':name+'-relief.jpg';
  if(!cache.has(file)){
    const url=new URL('../assets/gallery/'+file,import.meta.url);
    cache.set(file,new TextureLoader().loadAsync(url.href).then(texture=>{
      texture.colorSpace=SRGBColorSpace;
      return texture;
    }).catch(error=>{
      cache.delete(file);
      console.warn('Using vertex pigments only',file,error);
    }));
  }
  const texture=await cache.get(file);
  if(texture)return {name,texture,atlas};
}

export function projectDetail(shader,source){
  if(source.atlas){
    shader.uniforms.eyes={value:source.atlas[0]};
    shader.uniforms.anchors={value:source.atlas[1]};
  }
  shader.uniforms.sourcePortrait={value:source.texture};
  shader.vertexShader='varying vec3 headSpace;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nheadSpace=position*3.+vec3(0.,7.8,.55);');
  shader.fragmentShader=`
    varying vec3 headSpace;
    uniform sampler2D sourcePortrait;
    ${source.atlas?'uniform vec4 eyes, anchors;':''}
    float portraitSquare(float a){return a*a;}
    float sourceWeight;
    vec3 registerSurface(vec3 base,vec3 p){
      ${source.atlas?atlasProjection:sources[source.name]}
      float coverage=bounds*smoothstep(1.065,1.36,p.z);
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
