import {rubyDrop} from './room-glass.js?v=product-3';
import {createAcrylic} from './materials.js?v=product-6';
import {headMount,boxWidth,boxHeight,boxGeometry} from './head-box.js?v=product-3';
import {holdGift,watchGift,reach} from './hand-poses.js?v=product-3';
import {mergeVertices} from '../vendor/addons/utils/BufferGeometryUtils.js';
import {createWhiteSands} from './white-sands.js?v=product-5';
import * as THREE from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {createRoomProps} from './room-props.js?v=product-5';
import {roomTextures,lightRoom} from './room-finishes.js?v=product-5';
import {smooth} from './story.js?v=product-3';
import {mergeStatic} from './merge-static.js?v=product-5';

export function createSeatedRoom(portraitLights=()=>new THREE.Group(),finishes=roomTextures()){
  const rig=portraitLights();
  const sources=rig.children.filter(n=>n.isLight).map(n=>[n,n.intensity]);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
  const roomBackground=scene.background;
  const twilight=new THREE.Color(0x79a6ff);
  // Fetch later scenes alongside room compilation, after the hero model.
  let memoryWorlds;
  const memoryAssets=import('./memory-worlds.js?v=product-35').then(module=>{
    module.requestMemoryTextures();
    memoryWorlds=module.createMemoryWorlds();
  });
  memoryAssets.catch(()=>{}); // prepareMemories handles failure when needed.
  scene.add(new THREE.HemisphereLight(0xffffff,0x777777,1.55));
  const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-7,10,1);scene.add(key);
  const fill=scene.children.find(n=>n.isHemisphereLight);
  const material=new THREE.MeshStandardMaterial({color:0x92918e,roughness:.88});
  const dark=new THREE.MeshStandardMaterial({color:0x353533,roughness:1});
  const chair=new THREE.Group();scene.add(chair);

  const props=createRoomProps(finishes);scene.add(props.root);
  let initial, bones, floorY=-5, baselineCamera,seatHip=2.2;
  const bodyOffset=new THREE.Vector3();
  const feetRest=new Map();
  function box(w,h,d,x,y,z,mat=material,parent=scene,round=0){
    const mesh=new THREE.Mesh(round?new RoundedBoxGeometry(w,h,d,4,round):new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const architecture=new THREE.Group();scene.add(architecture);
  const platform=new THREE.Mesh(new THREE.PlaneGeometry(260,260));
  platform.rotation.x=-Math.PI/2;platform.position.y=.01;architecture.add(platform);
  const upholstery=new THREE.MeshStandardMaterial({color:0xb0b0ad,roughness:.95});
  const trim=new THREE.MeshStandardMaterial({color:0x9b9b97,roughness:.7});
  function curved(points,radius,mat=trim){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,36,radius,10,false),mat);chair.add(mesh);return mesh;
  }
  box(2.74,.53,2.97,0,1.98,.18,upholstery,chair,.255);
  const lowerChair=[
    box(3.33,1.62,3.08,0,1.53,.32,upholstery,chair,.29),
    box(3.32,.18,3.09,0,.79,.32,trim,chair,.088)
  ];
  const profile=[[-1.46,.8],[-1.65,2.57],[-1.75,2.98],[-1.58,3.25],[-1.61,3.79],
    [-1.78,4.04],[-1.73,4.78],[-1.36,5.07],[-.95,4.95],[-.55,5.08],
    [-.26,5.39],[0,5.55]];
  const points=profile.concat(profile.slice(0,-1).reverse().map(([x,y])=>[-x,y]));
  const outline=new THREE.Shape();
  outline.moveTo(...points[0]);
  outline.splineThru(points.slice(1).map(p=>new THREE.Vector2(...p)));outline.closePath();
  function panel(width,height,z,depth,mat){
    const g=new THREE.ExtrudeGeometry(outline,{depth,bevelSize:.065,bevelThickness:.045,bevelSegments:4,curveSegments:15});
    const a=g.attributes.position;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)*width,y=.8+(a.getY(i)-.8)*height;
      a.setXYZ(i,x,y,z+a.getZ(i)+.065*y-.083*x*x);
    }
    g.deleteAttribute('normal');g.deleteAttribute('uv');
    const welded=mergeVertices(g);
    welded.computeVertexNormals();
    const {position,normal}=welded.attributes;
    for(let i=0;i<position.count;i++){
      if(Math.abs(normal.getZ(i))<.64)continue;
      const n=new THREE.Vector3(.166*position.getX(i),-.065,1).normalize().multiplyScalar(Math.sign(normal.getZ(i)));
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    const uv=new THREE.BufferAttribute(new Float32Array(position.count*2),2);
    for(let i=0;i<position.count;i++){
      uv.setXY(i,.5+position.getX(i)/3.95,(position.getY(i)-.6)/5.15);
    }
    welded.setAttribute('uv',uv);
    chair.add(new THREE.Mesh(welded,mat));
  }
  panel(1,1,1.36,.39,trim);
  panel(.905,.90,1.82,.16,upholstery);
  const seam=outline.getSpacedPoints(180).map(p=>{
    const x=p.x*.91,y=.8+(p.y-.8)*.905;
    return [x,y,2.028+.065*y-.083*x*x];
  });
  curved(seam,.029,dark);
  const studs=new THREE.InstancedMesh(new THREE.SphereGeometry(.024,8,6),trim,seam.length);
  seam.forEach(([x,y,z],i)=>studs.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,y,z+.022)));
  chair.add(studs);
  for(const sign of [-1,1]){
    curved([[0,5.39,2.17],[sign*.24,5.24,2.13],[sign*.43,5.04,2.09],[sign*.54,5.14,2.09],[sign*.42,5.19,2.09]],.047,material);
    box(.69,.88,2.96,sign*1.39,2.52,.23,upholstery,chair,.335);
    curved([[sign*1.55,.94,-1.2],[sign*1.66,.94,-.95],[sign*1.66,.94,1.43],[sign*1.48,.94,1.82],[0,.94,1.94]],.028,material);
    for(const z of [-.75,1.35]){
      lowerChair.push(
        curved([[sign*1.31,.87,z],[sign*1.43,.63,z+.09],[sign*1.34,.31,z+.19],[sign*1.42,.112,z+.32]],.102,trim),
        box(.22,.14,.26,sign*1.42,.11,z+.32,trim,chair,.065)
      );
    }
  }
  const moonlight=new THREE.Color(0xd6e3f3),windowLight=new THREE.Color(0xffbd68);
  const skyLight=new THREE.Color(0xd1e2ff),snowLight=new THREE.Color(0xced8ec);
  const reflected=new THREE.DirectionalLight();
  scene.add(reflected);
  const memorySun=new THREE.DirectionalLight();
  scene.add(memorySun,memorySun.target);
  memorySun.castShadow=true;
  memorySun.shadow.mapSize.set(1024,1024);
  memorySun.shadow.radius=3.6;
  Object.assign(memorySun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.2,far:35});
  memorySun.shadow.camera.updateProjectionMatrix();
  memorySun.shadow.bias=-.00035;
  memorySun.shadow.normalBias=.015;
  const cast=new THREE.Mesh(new THREE.PlaneGeometry(36,36),new THREE.ShadowMaterial({depthWrite:false}));
  cast.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 offsetFromChair;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n offsetFromChair=position.xy;');
    s.fragmentShader='varying vec2 offsetFromChair;\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',
      'gl_FragColor.a*=1.-smoothstep(1.4,5.6,length(offsetFromChair));\n#include <tonemapping_fragment>');
  };
  cast.rotation.x=-Math.PI/2;cast.receiveShadow=true;
  scene.add(cast);
  const roomKey=key.position.clone();
  const setRoomLight=lightRoom(scene,architecture,chair,platform,key,finishes,[
    [upholstery,finishes.velvet,0xffdbd1,.82,0],
    [trim,finishes.grain,0xc59b87,.27,.08],
    [material,finishes.wood,0xd0a283,.26,.14],
    [dark,null,0xbba17b,.36,.65]
  ]);
  // Broken reflections beneath the chair. Reuse the actual leg and seat
  // geometry so the contact points stay put through changes of aspect.
  const wetChair=new THREE.Group();
  scene.add(wetChair);
  const sheen=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{amount:{value:0},ground:{value:0}},
    vertexShader:`varying vec3 v;
      void main(){
        v=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`uniform float amount,ground;
      varying vec3 v;
      void main(){
        float h=max(ground-v.y,0.);
        float ripple=fract(52.982*fract(dot(floor(gl_FragCoord.xy*vec2(.25,.7)),vec2(.06711,.00584))));
        float fade=exp(-1.04*h)*(.47+.53*ripple);
        vec3 tint=mix(vec3(.005,.008,.012),vec3(.11,.013,.021),smoothstep(.42,1.12,h));
        gl_FragColor=vec4(tint,amount*.48*fade);
        #include <colorspace_fragment>
      }`
  });
  for(const part of lowerChair){
    const reflection=new THREE.Mesh(part.geometry,sheen);
    reflection.position.copy(part.position);
    wetChair.add(reflection);
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const context=shadowCanvas.getContext('2d');const gradient=context.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'rgba(0,0,0,.82)');gradient.addColorStop(1,'rgba(0,0,0,0)');context.fillStyle=gradient;context.fillRect(0,0,128,128);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));contact.rotation.x=-Math.PI/2;scene.add(contact);
  function shadow(parent,w,d,y){
    const plane=contact.clone();
    plane.material=contact.material.clone();
    plane.material.userData.shadow=true;
    plane.scale.set(w/6,d/6,1);plane.position.set(0,y,0);
    parent.add(plane);return plane;
  }
  for(const speaker of props.speakers.children)shadow(speaker,3.9,3.6,.08);
  shadow(props.books,5.5,3,.08);
  shadow(props.table,3.8,3.5,.08);
  const footShade=shadow(scene,3.4,2.6,0),visitorShade=shadow(scene,3.4,2.6,0);
  // Small contact patches stay attached to each foot through every camera move.
  for(const sign of [-1,1])for(const z of [-.75,1.35]){
    const patch=shadow(chair,1.18,1.02,.087);
    patch.position.set(sign*1.42,.087,z+.32);
    patch.material.opacity=.88;
  }
  const screen=new THREE.Group();scene.add(screen);
  const screenFrame=new THREE.MeshStandardMaterial({color:0x363735,roughness:.7});
  const screenPaper=new THREE.MeshStandardMaterial({color:0xf5f5f2,roughness:1,side:THREE.DoubleSide});
  const casing=box(1,.17,.18,0,0,0,material,screen,.04);
  const sheet=box(1,1,.025,0,0,0,screenPaper,screen);
  const leftBorder=box(.08,1,.04,0,0,.02,screenFrame,screen);
  const rightBorder=box(.08,1,.04,0,0,.02,screenFrame,screen);
  const bottomBar=box(1,.07,.07,0,0,.03,material,screen,.02);
  const floorRay=new THREE.Raycaster();
  const floorPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const roadInterior=new THREE.Vector3();
  const sands=createWhiteSands();scene.add(sands.root);scene.fog=new THREE.Fog(0xffffff,300,450);
  const actorScene=new THREE.Scene();
  // Carry the room lighting across the depth-layer switch, then fade it out.
  const doorwayLights=new THREE.Group();
  const doorwaySources=[];
  architecture.traverse(light=>{
    if(!light.isLight)return;
    const copy=light.clone();
    copy.castShadow=false;
    doorwayLights.add(copy);
    if(copy.target)doorwayLights.add(copy.target);
    doorwaySources.push({light,copy});
  });
  actorScene.add(doorwayLights);
  const skylight=new THREE.HemisphereLight(0xe1edff,0xd8caca,.84);
  const actorKey=new THREE.DirectionalLight(0xffe5bf,4.2);
  const rim=new THREE.DirectionalLight(0xfff3dc,3.1);
  const portraitFill=new THREE.DirectionalLight(0xfff3ed,0);
  const sandLight=new THREE.Color(0xfff6e9),sandBounce=new THREE.Color(0xe4dfd7);
  actorKey.castShadow=true;
  actorKey.shadow.mapSize.set(1024,1024);
  Object.assign(actorKey.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:50});
  actorKey.shadow.camera.updateProjectionMatrix();
  actorKey.shadow.bias=-.0003;
  actorKey.shadow.normalBias=.024;
  actorKey.shadow.intensity=.72;
  const shadowFloor=new THREE.Mesh(new THREE.PlaneGeometry(34,34),
    new THREE.ShadowMaterial({color:0x413d38,transparent:true,depthWrite:false}));
  // Filter the directional shadow on the floor only. Widen the penumbra
  // with separation from the casting surface, keeping the feet in focus.
  shadowFloor.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmask_pars_fragment>',`
      float getShadowMask(){
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 uvz=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
          if(any(greaterThan(abs(uvz.xy-.5),vec2(.48))))return 1.;
          float cover=0.;
          vec2 offset=vec2(.007,.002);
          for(int i=0;i<12;i++){
            float u=(float(i)+.5)/12.;
            float z=unpackRGBAToDepth(texture2D(directionalShadowMap[0],uvz.xy+offset*u));
            float gap=uvz.z-z;
            cover+=smoothstep(.001+.009*u,.003+.026*u,gap);
            offset=mat2(-.737,.675,-.675,-.737)*offset;
          }
          return 1.-.080*cover;
        #else
          return 1.;
        #endif
      }`);
  };
  shadowFloor.rotation.x=-Math.PI/2;
  shadowFloor.receiveShadow=true;
  actorScene.add(actorKey,actorKey.target,skylight,rim,portraitFill,shadowFloor);
  const roadGeometry=new THREE.BufferGeometry();roadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));roadGeometry.setIndex([0,1,2,0,2,3]);
  const whiteSurface=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false,transparent:true,depthWrite:false});
  sheet.material=whiteSurface;
  const roadMaterial=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const road=new THREE.Mesh(roadGeometry,roadMaterial);road.renderOrder=3;scene.add(road);
  let visitor,visitorBones,figureBounds;
  const transmission=new THREE.WebGLRenderTarget(1,1);
  const geometry=boxGeometry();
  const gift=new THREE.Mesh(geometry,createAcrylic(transmission.texture));
  geometry.computeBoundingBox();
  const transmissionCorners=[];
  for(const x of [geometry.boundingBox.min.x,geometry.boundingBox.max.x])
    for(const y of [geometry.boundingBox.min.y,geometry.boundingBox.max.y])
      for(const z of [geometry.boundingBox.min.z,geometry.boundingBox.max.z])
        transmissionCorners.push(new THREE.Vector4(x,y,z,1));
  const transmissionMatrix=new THREE.Matrix4(),transmissionPoint=new THREE.Vector4();
  function boundTransmission(){
    orbitCamera.updateMatrixWorld();
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(const object of [gift,mask].filter(object=>object.visible)){
    object.updateWorldMatrix(true,false);
    transmissionMatrix.multiplyMatrices(orbitCamera.projectionMatrix,orbitCamera.matrixWorldInverse).multiply(object.matrixWorld);
    for(const corner of transmissionCorners){
      const p=transmissionPoint.copy(corner).applyMatrix4(transmissionMatrix);
      if(p.w<=0){transmission.scissor.set(0,0,transmission.width,transmission.height);return;}
      const x=p.x/p.w,y=p.y/p.w;
      left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    }
    // The acrylic samples +/- .0048 in screen UVs. Keep a larger guard band
    // for bilinear filtering and derivative quads; viewport and resolution stay identical.
    const pad=Math.ceil(transmission.height*.010)+4;
    const clamp=(v,max)=>Math.max(0,Math.min(max,v));
    const x=clamp(Math.floor((left*.5+.5)*transmission.width)-pad,transmission.width);
    const y=clamp(Math.floor((bottom*.5+.5)*transmission.height)-pad,transmission.height);
    const endX=clamp(Math.ceil((right*.5+.5)*transmission.width)+pad,transmission.width);
    const endY=clamp(Math.ceil((top*.5+.5)*transmission.height)+pad,transmission.height);
    transmission.scissor.set(x,y,Math.max(0,endX-x),Math.max(0,endY-y));
  }
  const mask=new THREE.Mesh(geometry,createAcrylic(transmission.texture));
  mask.material.defines.SMOKED=1;
  mask.material.uniforms.resolution=gift.material.uniforms.resolution;
  for(const box of [gift,mask]){
    box.material.uniforms.glass.value=1;
    box.visible=false;
    actorScene.add(box);
  }
  const charcoal=new THREE.MeshStandardMaterial({color:0x141519,roughness:.62});
  function duplicateFigure(figure){
    const clone=figure.clone(true),originalNodes=[],clonedNodes=[];
    figure.traverse(node=>originalNodes.push(node));clone.traverse(node=>clonedNodes.push(node));
    const remap=new Map(originalNodes.map((node,i)=>[node,clonedNodes[i]]));
    const clonedSkeletons=new Map();
    originalNodes.forEach(node=>{if(node.isSkinnedMesh){
      const mesh=remap.get(node);
      if(!clonedSkeletons.has(node.skeleton))clonedSkeletons.set(node.skeleton,new THREE.Skeleton(
        node.skeleton.bones.map(bone=>remap.get(bone)),node.skeleton.boneInverses.map(matrix=>matrix.clone())
      ));
      mesh.skeleton=clonedSkeletons.get(node.skeleton);
      mesh.bindMatrix.copy(node.bindMatrix);mesh.bindMatrixInverse.copy(node.bindMatrixInverse);
    }});
    clone.traverse(node=>{if(node.isMesh)node.material=charcoal;});
    return clone;
  }
  function stepPose(actor,map,travel,amount,swingArms){
    const phase=travel*Math.PI/2.12;
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion);
    actor.updateMatrixWorld(true);
    for(const [side,sign] of [['L',1],['R',-1]]){
      const upper=map.get('upperleg01'+side)?.node;
      const knee=map.get('lowerleg01'+side)?.node;
      const foot=map.get('foot'+side)?.node;
      const rest=feetRest.get(side);
      if(!upper||!knee||!foot||!rest)continue;
      // The supporting foot moves back at walking speed. Only the returning foot lifts.
      const swing=sign*Math.sin(phase),lift=Math.max(0,sign*Math.cos(phase));
      const reach=amount*(.72*swing+.28*Math.asin(swing)*2/Math.PI);
      const bend=amount*(.08+.31*lift);
      const down=new THREE.Vector3(0,-1,0);
      aim(upper,knee,down.clone().addScaledVector(forward,.26*reach+bend));
      aim(knee,foot,down.clone().addScaledVector(forward,.26*reach-bend));
      const planted=actor.quaternion.clone().multiply(initial.quaternion.clone().invert()).multiply(rest.world);
      foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(planted);
      if(swingArms){
        const arm=map.get('upperarm01'+side)?.node,elbow=map.get('lowerarm01'+side)?.node;
        if(arm&&elbow){
          const axis=elbow.getWorldPosition(new THREE.Vector3()).sub(arm.getWorldPosition(new THREE.Vector3())).normalize();
          aim(arm,elbow,axis.addScaledVector(forward,-.15*reach));
        }
      }
    }
  }
  function handsToBox(map,boxPosition,amount,halfWidth=.62,onlySide){
    const left=map.get('upperarm01L')?.node,right=map.get('upperarm01R')?.node;
    if(!left||!right)return;
    const across=left.getWorldPosition(new THREE.Vector3()).sub(right.getWorldPosition(new THREE.Vector3())).setY(0).normalize();
    for(const [side,sign] of [['L',1],['R',-1]]){
      if(onlySide && side!==onlySide)continue;
      const arm=map.get('upperarm01'+side)?.node,elbow=map.get('lowerarm01'+side)?.node,wrist=map.get('wrist'+side)?.node;
      if(!arm||!elbow||!wrist)continue;
      const shoulder=arm.getWorldPosition(new THREE.Vector3());
      const end=boxPosition.clone().addScaledVector(across,sign*halfWidth).add(new THREE.Vector3(0,-.1,0));
      const a=shoulder.distanceTo(elbow.getWorldPosition(new THREE.Vector3())),b=elbow.getWorldPosition(new THREE.Vector3()).distanceTo(wrist.getWorldPosition(new THREE.Vector3()));
      const delta=end.clone().sub(shoulder),distance=THREE.MathUtils.clamp(delta.length(),.01,a+b-.01),axis=delta.normalize();
      const run=(a*a-b*b+distance*distance)/(2*distance);
      const outward=across.clone().multiplyScalar(sign).add(new THREE.Vector3(0,-1,0));
      const pole=outward.clone().addScaledVector(axis,-outward.dot(axis)).normalize();
      const joint=shoulder.clone().addScaledVector(axis,run).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-run*run)));
      const old=arm.quaternion.clone();aim(arm,elbow,joint.sub(shoulder));const posed=arm.quaternion.clone();arm.quaternion.copy(old).slerp(posed,amount);arm.updateWorldMatrix(false,true);
      const oldElbow=elbow.quaternion.clone();aim(elbow,wrist,end.sub(elbow.getWorldPosition(new THREE.Vector3())));const bent=elbow.quaternion.clone();elbow.quaternion.copy(oldElbow).slerp(bent,amount);elbow.updateWorldMatrix(false,true);
    }
  }
  // Face zero is local +Z, in front of the eyes, even after the seated turn.
  const cues=[
    {group:props.speakers,faces:[1,3],at:0},
    {group:props.table,faces:[2],at:4},
    {group:props.books,faces:[0],at:8}
  ];
  const reveals=cues.map(({group,at})=>{
    const start=at+.32;
    const materials=new Map();
    group.traverse(mesh=>{
      if(!mesh.material)return;
      if(!materials.has(mesh.material)){
        const copy=mesh.material.clone();
        copy.onBeforeCompile=mesh.material.onBeforeCompile;
        copy.customProgramCacheKey=mesh.material.customProgramCacheKey;
        materials.set(mesh.material,copy);
      }
      mesh.material=materials.get(mesh.material);
    });
    return {group,start,materials};
  });
  // Fade the complete room as one opaque image, leaving the walker in front.
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,uniforms:{alpha:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float alpha;void main(){gl_FragColor=vec4(1.,1.,1.,alpha);}'
  }));
  veil.frustumCulled=false;veil.renderOrder=2;scene.add(veil);
  const eyes=[],gazePivots=[];
  const skeletons=new Set();
  function bindEyes(figure){
    // Box3 updates the globe, but not its ancestors. After a replay those
    // matrices can still be at the end of the walk, far from the bind pose.
    figure.updateWorldMatrix(true,true);
    const head=figure.getObjectByName('head');
    for(const side of ['L','R']){
      const pieces=[];
      figure.traverse(node=>{
        if(node.isMesh && new RegExp('^Eye[ _]aperture[ _]'+side).test(node.name))pieces.push(node);
      });
      const globe=pieces.find(n=>n.material.name==='Eye stone');
      const pupil=pieces.find(n=>n.material.name==='Pupil clay');
      if(!globe||!pupil)continue;
      const pivot=new THREE.Group();
      const center=new THREE.Box3().setFromObject(globe,true).getCenter(new THREE.Vector3());
      pivot.position.copy(head.worldToLocal(center));
      head.add(pivot);
      for(const piece of pieces){
        eyes.push([piece,piece.parent,piece.matrix.clone()]);
        pivot.attach(piece);
      }
      const focus=new THREE.Box3().setFromObject(pupil,true).getCenter(new THREE.Vector3());
      const axis=pivot.worldToLocal(focus).normalize();
      pivot.position.addScaledVector(axis,-.006);
      gazePivots.push({pivot,axis});
    }
  }
  function lookAtGift(target,weight,absolute=false){
    for(const {pivot,axis} of gazePivots){
      if(absolute)pivot.quaternion.identity();
      const gaze=pivot.worldToLocal(target.clone()).normalize();
      const rotation=new THREE.Quaternion().setFromUnitVectors(axis,gaze);
      if(absolute)pivot.quaternion.slerp(rotation,weight);
      else pivot.quaternion.rotateTowards(rotation,.18*weight);
    }
  }
  const thought=new THREE.Group();scene.add(thought,rig);
  let alignThought,alignMask;
  for(let i=0;i<4;i++){const face=new THREE.Mesh(new THREE.PlaneGeometry(boxWidth,boxHeight),rubyDrop());face.rotation.y=i*Math.PI/2;face.position.set(Math.sin(i*Math.PI/2)*boxWidth/2,0,Math.cos(i*Math.PI/2)*boxWidth/2);thought.add(face);}
  const orbitCamera=new THREE.PerspectiveCamera();
  const elevatedCamera=new THREE.PerspectiveCamera(),deliveryCamera=new THREE.PerspectiveCamera();
  const v=new THREE.Vector3();
  const aimFrom=new THREE.Vector3(),aimOrigin=new THREE.Vector3(),aimDirection=new THREE.Vector3();
  const aimWorld=new THREE.Quaternion(),aimDelta=new THREE.Quaternion(),aimParent=new THREE.Quaternion();
  function aim(node,child,direction){
    const from=child.getWorldPosition(aimFrom).sub(node.getWorldPosition(aimOrigin)).normalize();
    const world=node.getWorldQuaternion(aimWorld);
    const delta=aimDelta.setFromUnitVectors(from,aimDirection.copy(direction).normalize());
    node.quaternion.copy(node.parent.getWorldQuaternion(aimParent).invert()).multiply(delta).multiply(world);
    node.updateWorldMatrix(false,true);
  }
  // Prepare only visible material variants for the current light rig. A
  // separate Group lets Three compile with the actual scene lighting without
  // traversing the hidden actors, props and room for every pose.
  async function prepareView(renderer,source){
    const visible=new THREE.Group();
    source.traverseVisible(node=>{
      if(node.material)visible.children.push(node);
    });
    renderer.setRenderTarget(null);
    await renderer.compileAsync(visible,orbitCamera,source);
    if(renderer.getContext().isContextLost())throw new Error('WebGL context lost during warm-up');
  }
  mergeStatic(chair);
  return {
    texturesReady:()=>!!finishes.atlas.image,
    reframe(camera){baselineCamera?.copy(camera);},
    async prepareMemories(renderer,aspect,onProgress){
      await memoryAssets;
      return memoryWorlds.preload(renderer,aspect,onProgress);
    },
    async preload(renderer,figure,camera,options){
      const aspect=camera?.aspect??renderer.domElement.clientWidth/renderer.domElement.clientHeight;
      await finishes.ready;
      if(!options?.skipMemories)await this.prepareMemories(renderer,aspect);
      if(!figure||!camera)return;
      this.begin(figure,camera);
      // Exercise every material variant, actor, memory and transmission pass
      // while the opaque loading grid still covers the canvas.
      // Each pose adds a light rig, material or render pass. The table,
      // speakers and books all share the frame at 18.5 seconds.
      const poses=options?.skipMemories?[[0,0],[8.5,0],[18.5,0],[61,.42],[61,1.6]]:
        [[0,0],[2.4,0],[8.5,0],[18.5,0],[20.6,0],[27,0],[28,0],[44,0],[60,0],[61,.2],[61,.42],[61,.9],[61,1.32],[61,1.6]];
      for(const [index,[seconds,route]] of poses.entries()){
        await this.render(seconds,figure,renderer,aspect,route,undefined,undefined,options,true);
        options?.onPrepare?.(.45+.55*(index+1)/poses.length);
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      this.reset(figure);
    },
    begin(figure,camera){
      memoryWorlds?.prepare(camera.aspect);
      baselineCamera=camera.clone();
      if(!eyes.length)bindEyes(figure);
      if(!visitor){
        visitor=duplicateFigure(figure);visitor.visible=false;actorScene.add(visitor);
        for(const actor of [figure,visitor])actor.traverse(node=>{
          if(node.isSkinnedMesh)skeletons.add(node.skeleton);
        });
        visitorBones=new Map();
        visitor.traverse(node=>{
          if(node.isBone)visitorBones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});
        });
        alignMask=headMount(visitor);
      }
      mask.visible=gift.visible=false;
      alignThought=headMount(figure);
      initial={position:figure.position.clone(),quaternion:figure.quaternion.clone(),scale:figure.scale.clone()};
      bones=new Map();figure.traverse(node=>{if(node.isBone)bones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
      figure.updateMatrixWorld(true);
      figureBounds??=new THREE.Box3().setFromObject(figure,true);
      floorY=figureBounds.min.y-.08;
      bodyOffset.copy(figureBounds.getCenter(new THREE.Vector3())).sub(figure.position);
      architecture.position.y=chair.position.y=props.root.position.y=floorY;
      chair.position.z=2.4;
      props.root.position.z=2.4;props.root.rotation.y=Math.atan2(-12,20);
      contact.position.set(0,floorY+.09,2.4);
      feetRest.clear();
      for(const side of ['L','R']){
        const node=bones.get('foot'+side)?.node;
        if(node)feetRest.set(side,{world:node.getWorldQuaternion(new THREE.Quaternion()),offset:node.getWorldPosition(new THREE.Vector3()).sub(figure.position),height:node.getWorldPosition(new THREE.Vector3()).y-floorY});
      }
      const knee=bones.get('lowerleg01L')?.node,foot=bones.get('footL')?.node;
      if(knee&&foot)seatHip=knee.getWorldPosition(new THREE.Vector3()).distanceTo(foot.getWorldPosition(new THREE.Vector3()))+(feetRest.get('L')?.height??.12);
      chair.scale.y=(seatHip-.12)/2.21;
    },
    reset(figure){if(!initial)return;figure.position.copy(initial.position);figure.quaternion.copy(initial.quaternion);figure.scale.copy(initial.scale);for(const {node,q} of bones.values())node.quaternion.copy(q);
      for(const {pivot} of gazePivots)pivot.quaternion.identity();
      for(const [eye,parent,local] of eyes){
        parent.add(eye);
        local.decompose(eye.position,eye.quaternion,eye.scale);
      }
      for(const {pivot} of gazePivots)pivot.removeFromParent();
      gazePivots.length=0;
      figure.updateMatrixWorld(true);
      eyes.length=0;initial=undefined;},
    render(seconds,figure,renderer,aspect,rawRoute=0,releaseProgress,preview,options={},preparing=false){
      options.shadowBox?.(0);
      scene.background=roomBackground;
      const route=Math.min(rawRoute,1);
      const delivery=THREE.MathUtils.clamp((rawRoute-1)/.6,0,1);
      const ascend=THREE.MathUtils.clamp((rawRoute-1.6)/.3,0,1);
      const turnTime=THREE.MathUtils.clamp((seconds-.87)/2.96,0,1);
      const turn=.24*turnTime+.76*smooth(turnTime);
      const approach=smooth((seconds-1.75)/2.12);
      const seated=smooth((seconds-3.95)/2.52);
      const lift=smooth((route-.078)/.114);
      const sit=seated*(1-lift);
      // Knees yield before the pelvis travels back. Weight stays over the
      // planted feet on the way up. The shoulders settle after contact.
      const settle=smooth((seconds-6.22)/1.36)*(1-lift);
      const shift=sit*sit*(3-2*sit);
      const lean=.39*Math.sin(Math.PI*sit)+.08*settle
        +.16*smooth((seconds-3.42)/.8)*(1-smooth((seconds-4.45)/1.25))
        +.31*smooth((route-.043)/.046)*(1-smooth((route-.123)/.067));
      const forwardShift=1.25*approach*(1-shift);
      if(!preview){
        for(const {node,q} of bones.values())node.quaternion.copy(q);
        figure.scale.copy(initial.scale);
        figure.position.copy(initial.position);
        figure.position.z+=2.4*approach-forwardShift;
        figure.position.x+=.085*Math.sin(turn*Math.PI*4)+.042*Math.sin(sit*Math.PI);
        figure.position.y-=.078*Math.sin(turnTime*Math.PI)**2+.038*Math.sin(turnTime*Math.PI*5)**2+.075*Math.sin(sit*Math.PI)+.066*approach*(1-sit)*(1-smooth((route-.183)/.017));
        figure.quaternion.copy(initial.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI*turn));
        figure.updateMatrixWorld(true);
        if(lean){
          // Let the shoulders round over the knees, without hinging the
          // entire back from the pelvis or arching the lumbar spine.
          const axis=new THREE.Vector3(1,0,0);
          for(const [name,angle] of [['spine05',-.19],['spine03',-.15],['spine01',-.18]]){
            const spine=bones.get(name).node;
            const neck=bones.get('neck01').node;
            const line=neck.getWorldPosition(v).sub(spine.getWorldPosition(new THREE.Vector3()));
            aim(spine,neck,line.applyAxisAngle(axis,angle*lean));
          }
        }
        if(settle){
          const nod=.067*settle+.064*Math.sin(Math.PI*settle);
          bones.get('neck01').node.rotateX(nod);
        }
        const hip=bones.get('upperleg01L')?.node;
        if(hip){const hipY=hip.getWorldPosition(v).y;figure.position.y-=(hipY-(floorY+seatHip+.36))*sit;}
        figure.updateMatrixWorld(true);
        for(const side of ['L','R']){
          const upper=bones.get('upperleg01'+side)?.node, lower=bones.get('lowerleg01'+side)?.node, foot=bones.get('foot'+side)?.node;
          if(upper&&lower&&foot){
            // Alternating half steps. Once a foot lands, its world-space
            // target stays fixed while the hips travel to and from the seat.
            const rest=feetRest.get(side);
            const stride=turnTime*5;
            const left=side==='L';
            const steps=left?[[0,.21],[2,.44],[4,.35]]:[[1,.42],[3,.58]];
            let yaw=0,clearance=0;
            for(const [start,sweep] of steps){
              const phase=smooth(stride-start);
              yaw+=sweep*phase;
              clearance+=Math.sin(Math.PI*phase)*.17;
            }
            const turnQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw*Math.PI);
            const ankle=rest.offset.clone().applyQuaternion(turnQ).add(initial.position);
            ankle.z+=(left?.57:.71)*yaw;
            ankle.y+=clearance;
            const h=upper.getWorldPosition(new THREE.Vector3());
            const k=lower.getWorldPosition(new THREE.Vector3());
            const a=h.distanceTo(k),b=k.distanceTo(foot.getWorldPosition(v));
            const axis=ankle.sub(h);
            const d=THREE.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.0001);
            axis.normalize();
            const along=(a*a-b*b+d*d)/(2*d);
            const bend=Math.sqrt(Math.max(0,a*a-along*along));
            const pole=new THREE.Vector3(left?.075:-.075,0,1).applyQuaternion(figure.quaternion);
            pole.addScaledVector(axis,-axis.dot(pole)).normalize();
            const thigh=axis.clone().multiplyScalar(along).addScaledVector(pole,bend);
            const solve=smooth(turnTime/.10);
            if(solve>0){
              const restUpper=upper.quaternion.clone(),restLower=lower.quaternion.clone();
              aim(upper,lower,thigh);
              aim(lower,foot,axis.multiplyScalar(d).sub(thigh));
              upper.quaternion.slerp(restUpper,1-solve);lower.quaternion.slerp(restLower,1-solve);
              upper.updateWorldMatrix(false,true);
              const planted=turnQ.multiply(rest.world);
              foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(planted);
              foot.updateWorldMatrix(false,true);
            }
          }
        }
        for(const [side,sign] of [['L',1],['R',-1]]) {
          const arm=bones.get('upperarm01'+side)?.node, elbow=bones.get('lowerarm01'+side)?.node, wrist=bones.get('wrist'+side)?.node;
          if(arm&&elbow&&wrist&&turnTime>0&&turnTime<1){
            const counter=Math.sin(Math.PI*turnTime);
            arm.rotateX(sign*.22*counter);elbow.rotateX(-.14*counter);
            arm.updateWorldMatrix(false,true);
          }
          if(arm&&elbow&&wrist&&sit>0){
            const upperDirection=new THREE.Vector3(-sign*.035,-1,-.24).normalize();
            const down=elbow.getWorldPosition(new THREE.Vector3()).sub(arm.getWorldPosition(new THREE.Vector3())).normalize();
            aim(arm,elbow,down.lerp(upperDirection,sit));
            const forearm=wrist.getWorldPosition(new THREE.Vector3()).sub(elbow.getWorldPosition(new THREE.Vector3())).normalize();
            aim(elbow,wrist,forearm.lerp(new THREE.Vector3(0,-.47,-1).normalize(),sit));
            const finger=bones.get('finger3-1'+side)?.node;
            if(finger){
              const axis=finger.getWorldPosition(new THREE.Vector3()).sub(wrist.getWorldPosition(new THREE.Vector3())).normalize();
              aim(wrist,finger,axis.lerp(new THREE.Vector3(0,-.55,-1),sit));
              const knee=bones.get('lowerleg01'+side).node.getWorldPosition(new THREE.Vector3());
              const palmRest=knee.add(new THREE.Vector3(-sign*.046,.51+.21*Math.sin(Math.PI*sit),.49));
              reach(bones,side,palmRest,new THREE.Vector3(-sign*.32,-1,.34),
                new THREE.Vector3(0,-.22,-1),new THREE.Vector3(sign,.16,0),smooth((sit-.12)/.78),.086);
            }
          }
        }
      }
      // Use the portrait camera for the entire transition, including the room.
      orbitCamera.copy(baselineCamera);
      orbitCamera.far=Math.max(baselineCamera.far,3000);
      const mobile=1-smooth((aspect-.75)/.65);

      const portrait=1-smooth((aspect-.68)/.17);
      const yaw=-.80;
      props.root.rotation.y=yaw;
      const roomNormal=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const roomRight=new THREE.Vector3(roomNormal.z,0,-roomNormal.x);
      const span=Math.max(19.8-3.6*portrait,12.85*aspect);
      const distanceToSeat=span/(2*Math.tan(THREE.MathUtils.degToRad(32.6/2))*aspect);
      const seat=new THREE.Vector3(0,floorY,2.4);
      const target=seat.clone().addScaledVector(roomRight,-.23*span);
      // Bring the chair into the shared shot while the sitter pivots. It is
      // stationary before the knees bend. The floor and camera aim stay fixed.
      const slide=1-smooth((seconds-.78)/2.85);
      chair.position.copy(seat);
      chair.position.x+=slide*Math.max(5.7,3.1*aspect+2);
      chair.position.z+=1.15*slide;
      contact.position.copy(chair.position).y+=.09;
      target.y+=THREE.MathUtils.lerp(3.88,2.45,portrait);
      const end=target.clone().addScaledVector(roomNormal,distanceToSeat);
      end.y+=2.05+portrait*1.65;
      props.speakers.children[0].position.x=-.671*span;
      props.speakers.children[1].position.x=.19*span;
      props.books.position.x=-.508*span;
      props.books.scale.setScalar(1.28-.05*portrait);
      props.speakers.scale.set(1,1.26-.06*portrait,1);
      props.speakers.position.z=-5;
      props.books.position.z=-5-3*portrait;
      props.speakers.children[0].position.x-=1.43-.73*portrait;
      props.speakers.children[1].position.x+=1.82-1.14*portrait;
      props.books.position.x-=.74-.38*portrait;
      props.table.scale.setScalar(1.17);
      props.table.position.z=THREE.MathUtils.lerp(2.55,3.15,portrait);
      props.table.position.x=-.124*span;
      props.rug.position.x=-.23*span;
      props.rug.scale.x=.73*span;props.rug.scale.z=THREE.MathUtils.lerp(6.8,15.4,portrait);
      const travel=smooth(seconds/4.32);
      const startAim=baselineCamera.getWorldDirection(new THREE.Vector3());
      const focus=new THREE.Vector3(-.15,baselineCamera.position.y,-.028);
      startAim.multiplyScalar(focus.sub(baselineCamera.position).dot(startAim)).add(baselineCamera.position);
      orbitCamera.position.lerp(end,travel);
      if(options?.pointer){
        const weight=smooth((seconds-4)/3)*(1-smooth((seconds-20)/4));
        orbitCamera.position.addScaledVector(roomRight,options.pointer.x*.105*weight);
        orbitCamera.position.y-=options.pointer.y*.045*weight;
      }
      orbitCamera.lookAt(startAim.lerp(target,travel));
      orbitCamera.fov=THREE.MathUtils.lerp(baselineCamera.fov,32.6,travel);
      orbitCamera.aspect=aspect;orbitCamera.updateProjectionMatrix();
      orbitCamera.projectionMatrix.elements[9]=THREE.MathUtils.lerp(.20,.315,portrait)*travel;
      orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      architecture.rotation.y=yaw;
      architecture.position.copy(seat).addScaledVector(roomRight,-.23*span);
      orbitCamera.updateMatrixWorld(true);
      const decor=seconds-8;
      alignThought(thought);
      for(const {faces,at} of cues){
        const t=(decor-at)/2;
        for(const i of faces){
          const face=thought.children[i];
          face.visible=t>0&&t<1;
          face.material.uniforms.phase.value=t;
        }
      }
      const clap=smooth((decor-11.45)/.72)*(1-smooth((decor-12.77)/.62));
      const shoulders=['L','R'].map(side=>bones.get('upperarm01'+side)?.node);
      const chest=shoulders.every(Boolean)
        ? shoulders[0].getWorldPosition(new THREE.Vector3()).lerp(shoulders[1].getWorldPosition(new THREE.Vector3()),.5)
        : figure.position.clone().add(new THREE.Vector3(0,1,0));
      if(clap>0){
        // Use the seated shoulder axis so the arms stay on their own side.
        const sideAxis=shoulders[0].getWorldPosition(new THREE.Vector3()).sub(chest).normalize();
        const contact=smooth((decor-12.14)/.19)*(1-smooth((decor-12.38)/.38));
        for(const [side,sign] of [['L',1],['R',-1]]){
          const outward=sideAxis.clone().multiplyScalar(sign);
          const target=chest.clone().addScaledVector(outward,.83-.715*contact);
          target.y-=.57-.13*contact+sign*.045;
          target.z-=1.52+.21*contact+sign*.04;
          const fingers=new THREE.Vector3(0,.76,-.65).addScaledVector(outward,-.19*(1-contact));
          reach(bones,side,target,outward.multiplyScalar(.7).add(new THREE.Vector3(0,-1,.16)),
            fingers,new THREE.Vector3(0,.65,.76),clap,.025);
        }
      }
      const swipeIndex=Math.floor((decor-18)/8);
      const memoryTime=decor-18.5;
      const requested=memoryTime>=0&&memoryTime<25.5?Math.min(2,Math.floor(memoryTime/8)):-1;
      const blend=requested<=0?1:smooth((memoryTime-requested*8)/1.35);
      const memoryIndex=requested>=0&&memoryWorlds?.ready(requested,aspect,blend)?requested:-1;
      const immersion=memoryIndex<0?0:smooth(memoryTime/1.5)*(1-smooth((memoryTime-24)/1.5));
      const beat=decor-18-swipeIndex*8;
      const swipe=swipeIndex>=0&&swipeIndex<4?smooth(beat/.6)*(1-smooth((beat-1.4)/.85)):0;
      if(swipe>0){
        const reach=chest.clone().add(new THREE.Vector3(-1.25+1.85*smooth((beat-.5)/.83),.06,-1.68));
        handsToBox(bones,reach,swipe,0,'R');
      }
      for(const side of ['L','R']){
        const wrist=bones.get('wrist'+side)?.node,tip=bones.get('finger3-1'+side)?.node;
        const weight=side==='R'?swipe:0;
        if(!wrist||!tip||!weight)continue;
        const axis=tip.getWorldPosition(new THREE.Vector3()).sub(wrist.getWorldPosition(new THREE.Vector3())).normalize();
        aim(wrist,tip,axis.lerp(new THREE.Vector3(0,.82,-.55),weight));
        if(swipe&&side==='R')for(const digit of [3,4,5])for(const joint of [1,2])
          bones.get('finger'+digit+'-'+joint+side)?.node.rotateX(.55*swipe);
      }
      const screenTime=decor-50;
      const deploy=smooth(screenTime/2.4);
      screen.visible=seconds>=8;
      const distance=orbitCamera.position.distanceTo(target)+3;
      const halfHeight=distance*Math.tan(THREE.MathUtils.degToRad(orbitCamera.fov/2));
      const screenWidth=Math.min(halfHeight*1.24,halfHeight*aspect*THREE.MathUtils.lerp(.76,1.13,mobile));
      // Fixed landscape canvas at every viewport size.
      const screenHeight=screenWidth/(5/3);
      screen.quaternion.copy(orbitCamera.quaternion);
      // Put the physical floor's vanishing point in the lower quarter of the screen.
      orbitCamera.updateMatrixWorld(true);
      const forward=new THREE.Vector3(0,0,-1).applyQuaternion(orbitCamera.quaternion);
      const horizontal=forward.clone().setY(0).normalize();
      const horizonPoint=orbitCamera.position.clone().addScaledVector(horizontal,100000).project(orbitCamera);
      const screenCenterY=horizonPoint.y+screenHeight/(4*halfHeight);
      const screenCenter=new THREE.Vector3(halfHeight*aspect*orbitCamera.projectionMatrix.elements[8],halfHeight*(screenCenterY+orbitCamera.projectionMatrix.elements[9]),-distance).applyQuaternion(orbitCamera.quaternion).add(orbitCamera.position);
      screen.position.copy(screenCenter);
      casing.position.y=screenHeight/2;casing.scale.x=screenWidth+.18;
      sheet.visible=leftBorder.visible=rightBorder.visible=bottomBar.visible=deploy>0;
      sheet.scale.set(screenWidth,screenHeight*deploy,1);sheet.position.y=screenHeight/2-screenHeight*deploy/2;
      for(const [border,sign] of [[leftBorder,-1],[rightBorder,1]]){border.scale.y=screenHeight*deploy;border.position.set(sign*screenWidth/2,sheet.position.y,.02);}
      bottomBar.scale.x=screenWidth+.1;bottomBar.position.y=screenHeight/2-screenHeight*deploy;
      casing.visible=leftBorder.visible=rightBorder.visible=bottomBar.visible=false;
      const extension=smooth(route/.095);
      road.visible=extension>0;
      const roadY=floorY+.095;
      // A single, constant-width floor road supplies the perspective on both sides
      // of the screen, with a white surface continuous with the screen.
      floorPlane.constant=-roadY;
      floorRay.setFromCamera(new THREE.Vector2(0,-.75),orbitCamera);
      const landing=floorRay.ray.intersectPlane(floorPlane,new THREE.Vector3()) ?? new THREE.Vector3(-2,roadY,0);
      floorRay.setFromCamera(new THREE.Vector2(0,horizonPoint.y),orbitCamera);
      const direction=floorRay.ray.direction.clone().setY(0).normalize();
      // End the road behind the chair, towards the screen, on its floor plane.
      const chairDepth=chair.position.clone().sub(landing).dot(direction);
      landing.addScaledVector(direction,chairDepth+2.7);
      const right=new THREE.Vector3().crossVectors(direction,new THREE.Vector3(0,1,0)).normalize();
      const approachDistance=options.shortWalk?7:19,walkDistance=options.shortWalk?14:45;
      const start=landing.clone().addScaledVector(direction,approachDistance);
      roadInterior.copy(landing).addScaledVector(direction,260);
      // Interpolate projected depth: a linear world-space reveal jumps forward
      // at the end and exposes the inner road immediately on the first scroll.
      const landingDepth=landing.clone().sub(orbitCamera.position).dot(direction);
      const farDepth=roadInterior.clone().sub(orbitCamera.position).dot(direction);
      const frontDepth=1/THREE.MathUtils.lerp(1/farDepth,1/landingDepth,extension);
      const near=landing.clone().addScaledVector(direction,frontDepth-landingDepth);
      const width=Math.min(2.45,screenWidth*.235)*smooth(route/.105);
      const rows=[[roadInterior,-width],[roadInterior,width],[near,width],[near,-width]];
      rows.forEach(([center,offset],i)=>{
        const point=center.clone().addScaledVector(right,offset);
        roadGeometry.attributes.position.setXYZ(i,point.x,point.y,point.z);
      });
      roadGeometry.attributes.position.needsUpdate=true;roadGeometry.computeBoundingSphere();
      // Every waypoint is on the same floor plane, including the long inner road.
      const stand=new THREE.Vector3(initial.position.x,initial.position.y,initial.position.z+2.4-1.25);
      const rootHeight=initial.position.y-floorY-.08;
      const atFloor=point=>point.clone().add(new THREE.Vector3(0,rootHeight,0));
      let walked=0;
      if(route>.20){
        let point;
        if(route<.32){
          const fraction=((route-.20)/.12)**1.55;
          point=stand.clone().lerp(atFloor(landing),fraction);
          walked=stand.distanceTo(atFloor(landing))*fraction;
        }else if(route<.50){
          const fraction=(route-.32)/.18;
          point=atFloor(landing.clone().lerp(start,fraction));
          walked=stand.distanceTo(atFloor(landing))+landing.distanceTo(start)*fraction;
        }else{
          const fraction=1-(1-(route-.50)/.50)**1.17;
          point=atFloor(start.clone().addScaledVector(direction,walkDistance*fraction));
          walked=stand.distanceTo(atFloor(landing))+landing.distanceTo(start)+walkDistance*fraction;
        }
        figure.position.copy(point);
        const heading=Math.atan2(direction.x,direction.z);
        const approachHeading=Math.atan2(landing.x-stand.x,landing.z-stand.z);
        const axis=new THREE.Vector3(0,1,0);
        const facing=new THREE.Quaternion().setFromAxisAngle(axis,approachHeading);
        facing.slerp(new THREE.Quaternion().setFromAxisAngle(axis,heading),smooth((route-.29)/.065));
        figure.quaternion.slerp(facing,smooth((route-.20)/.045));
        stepPose(figure,bones,walked,smooth((route-.20)/.03)*(1-smooth((route-.96)/.04)),true);
      }
      if(route>.20 && feetRest.size){
        figure.updateMatrixWorld(true);
        let sole=Infinity;
        for(const [side,rest] of feetRest){
          const ankle=bones.get('foot'+side).node.getWorldPosition(v);
          sole=Math.min(sole,ankle.y-rest.height+.08);
        }
        figure.position.y+=(roadY-sole)*smooth((route-.20)/.03);
      }
      if(!preview)figure.visible=true;
      const whiteout=smooth((route-.335)/.225);
      const daylight=smooth((route-.60)/.24);
      sands.update(start,direction,walkDistance,daylight);
      scene.fog.color.setHex(0xffffff);
      scene.fog.near=THREE.MathUtils.lerp(300,9,daylight);
      scene.fog.far=THREE.MathUtils.lerp(450,48,daylight);
      if(route>.33){
        // Cross-light the profile and keep the same key through the push-in.
        const focus=actorKey.target.position.copy(figure.position).addScaledVector(direction,2);
        const adapt=smooth((route-.33)/.11);
        actorKey.position.copy(focus).addScaledVector(right,-10-4*adapt).addScaledVector(direction,12-4*adapt);
        actorKey.position.y+=15;
        rim.position.copy(right).multiplyScalar(7).addScaledVector(direction,-5).setY(3);
        actorKey.color.setHex(0xffe5bf).lerp(sandLight,daylight);
        skylight.color.setHex(0xe1edff).lerp(scene.fog.color,daylight);
        skylight.groundColor.setHex(0xd8caca).lerp(sandBounce,daylight);
        rim.color.setHex(0xfff3dc).lerp(scene.fog.color,daylight);
        actorKey.intensity=THREE.MathUtils.lerp(10.8,3.9,adapt)+.39*daylight;
        skylight.intensity=.93-.09*adapt+.21*daylight;
        rim.intensity=adapt*(3.1+1.65*daylight);
        shadowFloor.position.copy(figure.position).setY(roadY+.002);
        shadowFloor.material.opacity=.18*whiteout;
        shadowFloor.visible=whiteout>0;
      }
      roadMaterial.opacity=1-smooth((route-.535)/.15);
      road.visible=extension>0&&roadMaterial.opacity>0;
      // Match the seated figure to each set, easing over the same dissolve.
      const power=smooth(seconds/2.65)*(1-immersion)*(1-whiteout);
      setRoomLight(power,renderer,span,immersion);
      const night=immersion*(1-smooth((memoryTime-8)/1.35));
      const warm=immersion*smooth((memoryTime-8)/1.35)*(1-smooth((memoryTime-16)/1.35));
      const winter=Math.max(0,immersion-night-warm);
      wetChair.visible=winter>0;
      if(wetChair.visible){
        wetChair.position.copy(chair.position);
        wetChair.scale.y=-chair.scale.y;
        sheen.uniforms.amount.value=winter;
        sheen.uniforms.ground.value=chair.position.y;
      }
      // Match each background in camera space. The chair keeps its fabric
      // throughout the dissolve and casts onto the photographed ground.
      memorySun.visible=reflected.visible=cast.visible=immersion>0;
      if(immersion>0){
        const side=(10.9*warm+8.4*winter-14*night)/immersion;
        const depth=(-2.94*warm-6.4*winter-4*night)/immersion;
        const centre=memorySun.target.position.copy(chair.position);
        cast.position.copy(centre);cast.position.y+=.04;
        cast.material.opacity=.21*immersion+.22*night+.26*warm+.13*winter;
        centre.y+=2.2;
        memorySun.position.copy(centre).addScaledVector(roomRight,side).addScaledVector(roomNormal,depth);
        memorySun.position.y+=8;
        memorySun.color.setHex(0xffb360).lerp(windowLight,warm/immersion).lerp(moonlight,night/immersion);
        memorySun.intensity=3.24*night+3.24*warm+3.65*winter;
        // Pick up the ground colour on the unlit side of the sitter.
        reflected.position.copy(roomNormal).multiplyScalar(5)
          .addScaledVector(roomRight,6*night-4*(warm+winter)).setY(2.5);
        reflected.color.copy(skyLight).lerp(windowLight,warm).lerp(twilight,winter);
        reflected.intensity=.66*night+.27*warm+.67*winter;
        if(winter>0){
          // The express passes to camera left. The spill peaks as it reaches the chair.
          const pass=Math.exp(-.19*(memoryTime-21.8)**2)*winter;
          reflected.color.lerp(windowLight,.10*winter+.52*pass);
          reflected.intensity+=.72*pass;
          reflected.position.addScaledVector(roomRight,-4*pass);
        }
        renderer.shadowMap.needsUpdate=true;
      }
      key.position.copy(roomKey);
      if(daylight>0){
        key.position.copy(right).multiplyScalar(-14).addScaledVector(direction,8).setY(15);
        key.color.setHex(0xfff4e8);
      }else key.color.setHex(0xffffff);
      fill.color.setHex(0xffffff).lerp(moonlight,night).lerp(windowLight,warm*.52).lerp(twilight,winter);
      fill.groundColor.setHex(0x777777).lerp(snowLight,winter);
      fill.intensity+=.43*night+.48*warm+.83*winter;
      fill.intensity-=1.55*immersion;
      key.intensity*=1-immersion;
      if(winter>0){
        key.position.copy(roomRight).multiplyScalar(-9).addScaledVector(roomNormal,-5).setY(5);
        key.color.lerp(skyLight,winter);
        key.intensity+=2.85*winter;
      }
      if(daylight>0){
        fill.color.lerp(scene.fog.color,daylight);fill.groundColor.lerp(sandBounce,daylight);
        fill.intensity=THREE.MathUtils.lerp(fill.intensity,1.46,daylight);
        key.intensity=THREE.MathUtils.lerp(key.intensity,3.6,daylight);
      }
      fill.intensity+=.82*smooth((route-.035)/.115)*(1-smooth((route-.33)/.12));
      rig.visible=travel<1 && sources.length>0;
      if(rig.visible){
        for(const [light,intensity] of sources)light.intensity=intensity*(1-travel);
        fill.intensity=.11*travel;
        key.intensity=0;
        renderer.shadowMap.needsUpdate=true;
      }
      if(preview)roomBackground.setRGB(.027,.027,.026);
      else roomBackground.setRGB(0,0,0).multiplyScalar(1-power).lerp(new THREE.Color(0xffffff),whiteout===1?1:0);
      contact.scale.set(1+.52*immersion-.31*winter,1+.42*immersion-.22*winter,1);
      chair.visible=architecture.visible=contact.visible=props.root.visible=whiteout<1;
      screen.visible=screenTime>=0 && whiteout<1;
      veil.visible=whiteout>0&&whiteout<1;
      veil.material.uniforms.alpha.value=whiteout;
      for(const mat of [platform.material,props.rug.material]){
        mat.opacity=1;mat.transparent=false;mat.depthWrite=true;
      }
      for(const {group,start,materials} of reveals){
        const speaker=group===props.speakers;
        const enter=smooth((decor-start)/1.45);
        const leave=smooth((decor-12.62)/(speaker?1.75:1.05));
        const alpha=enter*(1-leave)*(1-whiteout);
        if(speaker){
          group.position.z=-5-1.4*(1-enter+leave);
          group.scale.y*=.94+.06*alpha;
        }
        group.visible=alpha>0;
        if(!group.visible)continue;
        for(const mat of materials.values()){
          mat.opacity=alpha;mat.transparent=true;mat.depthWrite=!mat.userData.shadow;
        }
      }
      props.rug.visible=true;
      footShade.visible=route>.20 || (!preview && seconds<7);
      footShade.renderOrder=4;
      footShade.material.opacity=(.39-.20*daylight)*(seconds<7?1-seated:smooth((route-.20)/.04));
      footShade.position.copy(figure.position).setY(roadY+.02);
      visitorShade.visible=delivery>0;
      visitorShade.material.opacity=.35;
      whiteSurface.opacity=1;
      screen.scale.setScalar(1+whiteout*1.4);
      screen.position.lerp(new THREE.Vector3(0,0,-distance).applyQuaternion(orbitCamera.quaternion).add(orbitCamera.position),whiteout);
      // Keep the walker in front of the sheet up to the hand-off to the
      // foreground pass. Moving and scaling about the lens preserves framing.
      const clearance=1+6/distance*(1-smooth((route-.33)/.05));
      screen.position.sub(orbitCamera.position).multiplyScalar(clearance).add(orbitCamera.position);
      screen.scale.multiplyScalar(clearance);
      sheet.renderOrder=0;whiteSurface.depthTest=true;
      const rise=smooth((route-.38)/.28);
      if(rise>0){
        const centre=figure.position.clone().add(bodyOffset);
        const orbit=smooth((route-.62)/.38);
        const azimuth=Math.atan2(-direction.x,-direction.z)-orbit*1.43;
        const radius=20*THREE.MathUtils.clamp(.85/aspect,1,2.8);
        const elevated=elevatedCamera.copy(orbitCamera);
        elevated.position.copy(centre).add(new THREE.Vector3(radius*Math.sin(azimuth),radius*(.21-.15*orbit),radius*Math.cos(azimuth)));
        elevated.lookAt(centre);elevated.fov=42;
        orbitCamera.position.lerp(elevated.position,rise);orbitCamera.quaternion.slerp(elevated.quaternion,rise);
        orbitCamera.fov=THREE.MathUtils.lerp(orbitCamera.fov,42,rise);orbitCamera.updateProjectionMatrix();
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      portraitFill.position.copy(direction).addScaledVector(right,-.39).setY(.47);
      // Keep the back readable as the figure moves onto the actor layer.
      if(route>.33&&route<.5){
        portraitFill.position.copy(direction).negate().addScaledVector(right,-.36).setY(.55);
        portraitFill.intensity=2.35*(1-smooth((route-.33)/.17));
      }else portraitFill.intensity=.89*smooth((delivery-.23)/.61);
      const crossing=smooth((route-.33)/.115);
      doorwayLights.visible=route>.33&&crossing<1;
      if(doorwayLights.visible){
        for(const {light,copy} of doorwaySources){
          light.getWorldPosition(copy.position);
          if(copy.target)light.target.getWorldPosition(copy.target.position);
          copy.intensity=light.intensity*(1-crossing);
        }
        skylight.color.lerp(fill.color,1-crossing);
        skylight.groundColor.lerp(fill.groundColor,1-crossing);
        skylight.intensity=THREE.MathUtils.lerp(fill.intensity,skylight.intensity,crossing);
        actorKey.intensity*=crossing;
        portraitFill.intensity*=crossing;
        rim.intensity*=crossing;
      }
      for(const {pivot} of gazePivots)pivot.quaternion.identity();
      visitor.visible=delivery>0;
      mask.visible=gift.visible=delivery>0;
      if(delivery>0){
        for(const {node,q} of visitorBones.values())node.quaternion.copy(q);
        const approach=smooth(delivery/.36);
        const release=releaseProgress??THREE.MathUtils.clamp((delivery-.43)/.16,0,1);
        const retreat=smooth((delivery-.545)/.15);
        visitor.scale.copy(initial.scale);
        visitor.position.copy(figure.position).addScaledVector(direction,THREE.MathUtils.lerp(24,3.94,approach)+retreat*4.27);
        visitor.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-direction.x,-direction.z));
        visitorShade.position.copy(visitor.position).setY(roadY+.02);
        const forward=direction.clone().negate();
        const stride=20.06*approach-4.27*retreat;
        const walking=1-smooth((delivery-.28)/.08)+Math.sin(Math.PI*retreat);
        visitor.position.y+=.044*Math.sin(stride*Math.PI/1.06)*walking;
        stepPose(visitor,visitorBones,stride,walking,false);
        alignMask(mask);
        const offer=smooth((delivery-.28)/.135);
        const exchange=figure.position.clone().addScaledVector(direction,1.94);
        exchange.y+=1.20;
        gift.position.copy(visitor.position).addScaledVector(forward,1.40);
        gift.position.y+=.44+.029*walking*Math.sin(stride*1.48);
        gift.position.lerp(exchange,offer);
        gift.quaternion.copy(figure.quaternion);
        const handover=smooth((delivery-.39)/.08);
        const givePoint=gift.position.clone().addScaledVector(forward,-.075*handover);
        givePoint.y-=.17*handover;
        holdGift(visitorBones,givePoint,forward,release);
        // Reverse the approach on the receiving side once the giver's palms clear.
        const receive=smooth((delivery-.79)/.155);
        if(receive>0&&ascend===0){
          const takePoint=gift.position.clone();
          takePoint.y+=.13*Math.sin(Math.PI*receive);
          holdGift(bones,takePoint,direction,1-receive);
        }
        gift.material.uniforms.contact.value=smooth((delivery-.935)/.065);
        const attention=smooth((delivery-.07)/.34)*(1-smooth(ascend/.38));
        watchGift(bones,figure.quaternion,gift.position,attention);
        lookAtGift(gift.position,attention,options.scrub);

        // Keep the hand-off in profile. Move past the retreating visitor
        // and settle square to the box, with the sitter's eyes above it.
        const join=smooth(delivery/.31);
        const push=smooth((delivery-.30)/.39);
        const finish=smooth((delivery-.585)/.17);
        const narrow=THREE.MathUtils.clamp(.85/aspect,1,2.8);
        const sideDistance=THREE.MathUtils.lerp(20*narrow,7.2*narrow,push)*(1-finish);
        const clearance=(1.02+.66*(narrow-1))*Math.sin(Math.PI*finish);
        const frontDistance=THREE.MathUtils.clamp(.585+1.66/aspect,3.88,5.15);
        const close=deliveryCamera.copy(orbitCamera);
        const focus=exchange.clone();
        focus.y+=THREE.MathUtils.lerp(-.84,.52,smooth((delivery-.31)/.425));
        close.position.copy(focus).addScaledVector(right,-sideDistance-clearance)
          .addScaledVector(direction,frontDistance*finish+clearance*.38);
        close.position.y+=1.13*(1-finish);
        close.lookAt(focus);
        orbitCamera.position.lerp(close.position,join);
        orbitCamera.quaternion.slerp(close.quaternion,join);
        orbitCamera.fov=THREE.MathUtils.lerp(42,49,finish);orbitCamera.updateProjectionMatrix();
        if(ascend>0){

          figure.position.y+=.46*smooth(ascend/.72);
          figure.updateMatrixWorld(true);
          const mount={position:new THREE.Vector3(),quaternion:new THREE.Quaternion()};
          alignThought(mount);
          const attach=smooth((ascend-.025)/.59);
          gift.position.lerp(mount.position,attach);gift.quaternion.slerp(mount.quaternion,attach);
          // Keep actual palm contacts through the transfer, then separate
          // the hands outwards before letting the arms drop to the open pose.
          holdGift(bones,gift.position,direction,.39*smooth((ascend-.46)/.23));
          options.gestures?.ascend(ascend);
          options.shadowBox?.(smooth((ascend-.1)/.7),gift.position);
          const portraitDirection=new THREE.Vector3(Math.sin(.6252)*Math.cos(.1914),Math.sin(.1914),Math.cos(.6252)*Math.cos(.1914)).applyQuaternion(figure.quaternion);
          const finalCamera=deliveryCamera.clone();
          finalCamera.position.copy(mount.position).addScaledVector(portraitDirection,options.portraitRadius??Math.max(13,3.2/(.179*aspect)));
          finalCamera.lookAt(mount.position);finalCamera.fov=20.3;finalCamera.updateProjectionMatrix();
          finalCamera.projectionMatrix.elements[9]=-.213;
          const pull=smooth(ascend/.88);
          orbitCamera.position.lerp(finalCamera.position,pull);orbitCamera.quaternion.slerp(finalCamera.quaternion,pull);
          orbitCamera.fov=THREE.MathUtils.lerp(orbitCamera.fov,20.3,pull);orbitCamera.updateProjectionMatrix();
          orbitCamera.projectionMatrix.elements[9]=-.213*pull;
          orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
          shadowFloor.material.opacity*=1-smooth(ascend/.55);footShade.material.opacity*=1-smooth(ascend/.55);
          visitor.visible=mask.visible=false;
          sands.update(start,direction,walkDistance,daylight*(1-.82*smooth(ascend)));
        }
      }
      // Anchor the feet to one scan line across all three memories.
      if(immersion>0){
        // Widen the winter shot about the seat, keeping the street behind it.
        if(winter>0){
          orbitCamera.zoom=1-(.32-.25*portrait)*winter;
          orbitCamera.updateProjectionMatrix();
        }
        orbitCamera.updateMatrixWorld();
        const foot=chair.position.clone().project(orbitCamera);
        // Leave room for the replay and camera buttons on narrow screens.
        const chairX=.47-.105*(1-THREE.MathUtils.smoothstep(aspect,.48,.82));
        orbitCamera.projectionMatrix.elements[8]+=(foot.x-chairX)*winter;
        orbitCamera.projectionMatrix.elements[9]+=(foot.y+.754)*immersion;
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      if(memoryIndex>=0){
        scene.background=preparing?memoryWorlds.preparedBackground:
          memoryWorlds.render(renderer,memoryIndex,blend,immersion,memoryTime);
        renderer.shadowMap.needsUpdate=true;
        for(const mat of [platform.material,props.rug.material]){
          mat.transparent=true;mat.depthWrite=false;mat.opacity=1-immersion;
        }
        architecture.visible=props.root.visible=immersion<1;
      }
      const parent=figure.parent;
      if(!preview&&route<=.33&&parent!==scene)scene.add(figure);
      if(route>.33&&parent!==actorScene)actorScene.add(figure);
      // A shadow pass may have cached the previous pose under the next render
      // frame. Upload the face and the rigid eye pivots from the same pose.
      if(!preview){
        figure.updateMatrixWorld(true);
        if(visitor.visible)visitor.updateMatrixWorld(true);
        for(const skeleton of skeletons)skeleton.update();
      }
      const host=renderer.domElement.parentElement;
      if(props.table.visible&&decor>=4&&decor<8){
        const mark=props.table.localToWorld(new THREE.Vector3(.69-.38*portrait,1.58-.14*portrait,.78)).project(orbitCamera);
        host?.style.setProperty('--food-x',((.5+mark.x*.5)*100)+'%');
        host?.style.setProperty('--food-y',((.5-mark.y*.5)*100)+'%');
      }
      if(screen.visible&&route<.1){
        sheet.updateWorldMatrix(true,false);orbitCamera.updateMatrixWorld();
        const centre=sheet.localToWorld(new THREE.Vector3()).project(orbitCamera);
        const corner=sheet.localToWorld(new THREE.Vector3(.5,.5,0)).project(orbitCamera);
        host?.style.setProperty('--screen-size',Math.abs(corner.x-centre.x)*100+'vw');
        host?.style.setProperty('--screen-opacity',smooth((deploy-.55)/.45)*(1-smooth(route/.10)));
        host?.style.setProperty('--screen-x',`${(centre.x*.5+.5)*100}%`);
        host?.style.setProperty('--screen-y',`${(.5-centre.y*.5)*100}%`);
        host?.style.setProperty('--screen-width',`${Math.abs(corner.x-centre.x)*100}%`);
      }
      function renderLayers(target){
        renderer.setRenderTarget(target);
        renderer.render(scene,orbitCamera);
        if(route>.33){
          renderer.autoClear=false;
          renderer.clearDepth();
          renderer.shadowMap.needsUpdate=target===transmission||!gift.visible;
          renderer.render(actorScene,orbitCamera);
          renderer.autoClear=true;
        }
      }
      if(!preparing&&delivery>=.965&&gift.visible&&ascend===0)
        options.boxType?.(gift,orbitCamera,true,smooth((delivery-.915)/.085));
      if(preparing){
        const programs=[prepareView(renderer,scene)];
        if(route>.33)programs.push(prepareView(renderer,actorScene));
        return Promise.all(programs).then(draw);
      }
      draw();
      function draw(){
        if(gift.visible){
          // Sample the lit, unobstructed environment just as in the opening shot.
          const size=renderer.getDrawingBufferSize(gift.material.uniforms.resolution.value);
          transmission.setSize(Math.round(size.x*.72),Math.round(size.y*.72));
          boundTransmission();transmission.scissorTest=true;
          const showMask=mask.visible;
          gift.visible=mask.visible=false;
          renderLayers(transmission);
          gift.visible=true;mask.visible=showMask;
          transmission.scissorTest=false;
        }
        renderLayers(preview??null);
      }
      if(preview){renderer.setRenderTarget(null);return;}

    }
  };
}
