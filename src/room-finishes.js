import * as T from '../vendor/three.module.js';
import {budget} from './quality.js?v=product-5';

export function roomTextures(){
  const loader=new T.TextureLoader(),tiles=[];
  let atlasReady,detailsReady,failAtlas,failDetails;
  const ready=Promise.all([new Promise((resolve,reject)=>{atlasReady=resolve;failAtlas=reject;}),
    new Promise((resolve,reject)=>{detailsReady=resolve;failDetails=reject;})]);
  ready.catch(()=>{});
  const atlas=loader.load(new URL('../assets/room/finishes.png',import.meta.url).href,()=>{
    for(const texture of tiles)texture.needsUpdate=true;
    atlasReady();
  },undefined,failAtlas);
  const details=loader.load(new URL('../assets/room/details.png',import.meta.url).href,detailsReady,undefined,failDetails);
  atlas.colorSpace=details.colorSpace=T.SRGBColorSpace;
  atlas.anisotropy=details.anisotropy=8;
  function tile(x,y,horizontal=false){
    const map=atlas.clone();
    map.offset.set(x+.01,y+.01);
    map.repeat.set(.48,.48);
    if(horizontal){
      map.rotation=Math.PI/2;
      map.offset.y+=.48;
    }
    tiles.push(map);
    return map;
  }
  return {ready,details,atlas,velvet:tile(.5,.5),wood:tile(0,0,true),grain:tile(0,0),ash:tile(.5,0)};
}

// Use the room's axes, so the pool of light stays on the furniture at any aspect.
export function lightRoom(scene,architecture,chair,platform,key,finishes,materials){
  const ambient=scene.children.find(n=>n.isHemisphereLight);
  const ambientPower=ambient.intensity,keyPower=key.intensity;
  const background=scene.background;
  const rig=new T.Group();
  architecture.add(rig);
  const main=new T.DirectionalLight(0xffd39b,10.1);
  main.position.set(-10,15,-12);
  main.castShadow=true;
  main.shadow.mapSize.set(budget.shadow,budget.shadow);
  Object.assign(main.shadow.camera,{left:-19,right:19,top:15,bottom:-15,near:.1,far:52});
  main.shadow.camera.updateProjectionMatrix();
  main.shadow.bias=-.00025;
  main.shadow.normalBias=.021;
  main.shadow.radius=2.5;
  const edge=new T.PointLight(0xff913b,40,7,2);
  const bounce=new T.DirectionalLight(0xe2f6ff,.45);
  bounce.position.set(-2,5,10);
  const left=new T.PointLight(0xffc18a,112,13,2);
  const right=new T.PointLight(0xffdbad,90,10,2);
  const glint=new T.PointLight(0xffe3c4,17,5,2);
  const softbox=new T.PointLight(0xffd3a2,24,6,2);
  rig.add(softbox,glint,left,right,main,main.target,edge,bounce,bounce.target);
  const powers=rig.children.filter(n=>n.isLight).map(n=>[n,n.intensity]);
  // A single set of finishes stays on the chair from its first appearance.
  // Velvet picks up a soft edge at grazing angles even in the lunar shot.
  const velvetScatter={value:0};
  const replacements=new Map();
  for(const [original,map,tint,roughness,metalness] of materials){
    const material=new T.MeshStandardMaterial({map,color:tint,roughness,metalness});
    if(map===finishes.velvet){
      material.bumpMap=map;
      material.bumpScale=.009;
      material.onBeforeCompile=shader=>{
        shader.uniforms.velvetScatter=velvetScatter;
        shader.fragmentShader='uniform float velvetScatter;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          // Diffuse scatter through the pile lifts detail in the velvet.
          vec3 fibre=sqrt(diffuseColor.rgb);
          diffuseColor.rgb+=velvetScatter*(.34*fibre+vec3(.09,.066,.061)*fibre.r);`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float nap=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight+=sqrt(max(diffuseColor.rgb,vec3(0.)))*(.013+.12*nap);
          #include <opaque_fragment>`);
      };
    }
    replacements.set(original,material);
  }
  for(const mesh of chair.children){
    mesh.material=replacements.get(mesh.material);
    mesh.castShadow=mesh.receiveShadow=true;
  }

  const boards=new T.MeshStandardMaterial({map:finishes.atlas,roughness:.94});
  boards.onBeforeCompile=shader=>{
    shader.uniforms.floorHorizon={value:background};
    shader.fragmentShader='uniform vec3 floorHorizon;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 p=(vMapUv-.5)*vec2(260.,-260.);
        vec2 tile=abs(fract(p/vec2(19.,24.)+vec2(.13,.25))*2.-1.);
        diffuseColor.rgb=texture2D(map,vec2(.009,.509)+tile*.482).rgb;
      `)
      .replace('#include <opaque_fragment>',`
        // Keep the boards visible beyond the rug, especially in portrait framing.
        float depthFalloff=mix(.11,.079,smoothstep(0.,8.,p.y));
        vec2 delta=(p-vec2(1.,-1.))*vec2(.09,depthFalloff);
        float pool=exp(-dot(delta,delta));
        // During a dissolve the projected horizon behind the platform
        // must stay visible right through the far end of the floor.
        diffuseColor.a*=smoothstep(-23.,-6.,p.y);
        outgoingLight*=vec3(1.16,.96,.78)*(.016+.48*pool)*smoothstep(-18.,-3.,p.y);
        #include <opaque_fragment>`)
      .replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
        gl_FragColor.rgb=mix(floorHorizon,gl_FragColor.rgb,smoothstep(-24.,-8.,p.y));`);
  };
  platform.material=boards;
  platform.receiveShadow=true;
  rig.visible=false;
  return (power,renderer,span,immersion)=>{
    velvetScatter.value=.21+.79*immersion;
    rig.visible=power>0;
    ambient.intensity=T.MathUtils.lerp(ambientPower,.11,power);
    key.intensity=keyPower*(1-power);
    if(!rig.visible)return;
    for(const [light,intensity] of powers)light.intensity=power*intensity;
    main.shadow.intensity=.91*power;
    softbox.position.set(.23*span-3.8,6.4,.6);
    glint.position.set(.23*span+3.9,4.2,3.5);
    edge.position.set(.23*span+2.8,6.8,.65);
    left.position.set(-.39*span,7.5,-.6);
    right.position.set(.43*span,7,-1);
    renderer.shadowMap.needsUpdate=true;
  };
}
