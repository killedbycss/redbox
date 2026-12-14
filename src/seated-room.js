import {createMemoryGround} from './memory-ground.js';
import {createForest} from './forest.js';
import * as THREE from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {createMemoryWorlds} from './memory-worlds.js?v=15';
import {createRoomProps} from './room-props.js?v=14';
import {smooth} from './story.js';

export function createSeatedRoom(){
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
  const roomBackground=scene.background;
  const memoryWorlds=createMemoryWorlds();
  const support=createMemoryGround();scene.add(support.mesh);
  scene.add(new THREE.HemisphereLight(0xffffff,0x777777,1.55));
  const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-7,10,1);scene.add(key);
  const material=new THREE.MeshStandardMaterial({color:0x92918e,roughness:.88});
  const dark=new THREE.MeshStandardMaterial({color:0x353533,roughness:1});
  const chair=new THREE.Group();scene.add(chair);
  const props=createRoomProps();scene.add(props.root);
  let initial, bones, floorY=-5, baselineCamera,seatHip=2.2;
  const bodyOffset=new THREE.Vector3();
  const feetRest=new Map();
  function box(w,h,d,x,y,z,mat=material,parent=scene,round=0){
    const mesh=new THREE.Mesh(round?new RoundedBoxGeometry(w,h,d,4,round):new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const architecture=new THREE.Group();scene.add(architecture);
  const platform=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshBasicMaterial({color:0xffffff}));
  platform.rotation.x=-Math.PI/2;platform.position.y=.01;architecture.add(platform);
  platform.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=(floorUV-.5)*260.;
      float plank=p.x/.72;
      float joint=p.y/5.8+fract(floor(plank)*.618);
      vec2 width=max(fwidth(vec2(plank,p.y/5.8)),vec2(.0001));
      vec2 line=1.-smoothstep(vec2(0.),width,abs(fract(vec2(plank,joint)+.5)-.5));
      float seams=max(line.x*min(1.,.017/width.x),line.y*min(1.,.002/width.y));
      float pool=exp(-dot(p*vec2(.055,.078),p*vec2(.055,.078)));
      float level=(.18+.20*pool)*(1.-.34*seams);
      diffuseColor.rgb=mix(vec3(.035),vec3(level),smoothstep(-24.,-4.,p.y));
    `).replace('#include <common>','#include <common>\nvarying vec2 floorUV;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
      gl_FragColor.rgb=mix(vec3(.012,.012,.011),gl_FragColor.rgb,smoothstep(-24.,-8.,p.y));`);
    shader.vertexShader='varying vec2 floorUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloorUV=vec2(uv.x,1.-uv.y);');
  };
  const upholstery=new THREE.MeshStandardMaterial({color:0xb0b0ad,roughness:.95});
  const trim=new THREE.MeshStandardMaterial({color:0x9b9b97,roughness:.7});
  function curved(points,radius,mat=trim){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,36,radius,10,false),mat);chair.add(mesh);return mesh;
  }
  box(2.9,.42,2.8,0,2,.25,upholstery,chair,.2);
  box(3.1,.18,2.9,0,1.72,.3,trim,chair,.08);
  box(2.94,1.14,2.7,0,1.18,.34,upholstery,chair,.16);
  const outline=new THREE.Shape();
  outline.moveTo(-1.45,1.9);
  outline.bezierCurveTo(-1.7,3.2,-1.6,4.4,-1.75,5.65);
  outline.bezierCurveTo(-1.9,6.25,-1.35,6.5,-1.05,6.17);
  outline.bezierCurveTo(-.65,5.95,-.45,6.65,0,6.55);
  outline.bezierCurveTo(.45,6.65,.65,5.95,1.05,6.17);
  outline.bezierCurveTo(1.35,6.5,1.9,6.25,1.75,5.65);
  outline.bezierCurveTo(1.6,4.4,1.7,3.2,1.45,1.9);outline.closePath();
  const shell=new THREE.ExtrudeGeometry(outline,{depth:.24,bevelEnabled:true,bevelSize:.10,bevelThickness:.09,bevelSegments:4,curveSegments:24});
  const shellPoints=shell.attributes.position;
  for(let i=0;i<shellPoints.count;i++)shellPoints.setZ(i,shellPoints.getZ(i)+Math.max(0,shellPoints.getY(i)-2)*.07);
  shell.computeVertexNormals();
  const back=new THREE.Mesh(shell,trim);back.position.set(0,-.48,1.5);back.scale.y=.92;chair.add(back);
  const inset=new THREE.Mesh(shell,upholstery);inset.scale.set(.88,.80,.5);inset.position.set(0,0,1.32);chair.add(inset);
  // Continuous rolled trim follows the carved silhouette.
  const contour=outline.getPoints(100).map(p=>[p.x,p.y*.92-.48,1.86+Math.max(0,p.y-2)*.07]);
  curved(contour,.055,material);
  for(const sign of [-1,1])curved([[sign*1.44,1.6,1.7],[sign*1.7,2.3,1.8],[sign*1.57,3.5,1.95],[sign*1.7,4.7,2.05],[sign*1.4,5.2,2.1]],.065,material);
  for(const sign of [-1,1]){
    box(.65,1.14,2.55,sign*1.38,2.28,.35,upholstery,chair,.28);
    curved([[sign*1.4,2.72,-1],[sign*1.55,2.92,-.65],[sign*1.5,3.00,.3],[sign*1.4,3.6,1.4]],.26,upholstery);
    for(const z of [-.75,1.35])curved([[sign*1.22,1.8,z],[sign*1.37,1.3,z+.12],[sign*1.13,.65,z+.17],[sign*1.42,.12,z+.32]],.12);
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
  const forest=createForest();scene.add(forest.root);scene.fog=new THREE.Fog(0xffffff,300,450);
  const actorScene=new THREE.Scene();actorScene.add(new THREE.HemisphereLight(0xffffff,0x777777,1.55));
  const actorKey=key.clone();actorScene.add(actorKey);
  const roadGeometry=new THREE.BufferGeometry();roadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(18),3));roadGeometry.setIndex([0,1,2,0,2,3,3,2,4,3,4,5]);
  const whiteSurface=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false,transparent:true,depthWrite:false});
  sheet.material=whiteSurface;
  const roadMaterial=new THREE.MeshBasicMaterial({color:0x999999,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
  const road=new THREE.Mesh(roadGeometry,roadMaterial);road.renderOrder=3;scene.add(road);
  let visitor,visitorBones;
  const gift=new THREE.Mesh(new RoundedBoxGeometry(1.17,1.17,1.17,4,.025),new THREE.MeshStandardMaterial({color:0xb51b23,roughness:.36}));
  gift.visible=false;actorScene.add(gift);
  function duplicateFigure(figure){
    const clone=figure.clone(true),originalNodes=[],clonedNodes=[];
    figure.traverse(node=>originalNodes.push(node));clone.traverse(node=>clonedNodes.push(node));
    const remap=new Map(originalNodes.map((node,i)=>[node,clonedNodes[i]]));
    originalNodes.forEach(node=>{if(node.isSkinnedMesh){const mesh=remap.get(node);mesh.skeleton=new THREE.Skeleton(node.skeleton.bones.map(bone=>remap.get(bone)),node.skeleton.boneInverses.map(matrix=>matrix.clone()));mesh.bindMatrix.copy(node.bindMatrix);mesh.bindMatrixInverse.copy(node.bindMatrixInverse);}});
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
  const reveals=[[props.speakers,2],[props.table,6],[props.books,10]].map(([group,start])=>{
    const materials=new Map();
    group.traverse(mesh=>{
      if(!mesh.material)return;
      if(!materials.has(mesh.material))materials.set(mesh.material,mesh.material.clone());
      mesh.material=materials.get(mesh.material);
    });
    return {group,start,materials};
  });
  const roomMaterials=[material,dark,upholstery,trim,architecture.children[0].material,contact.material];
  props.root.traverse(node=>{if(node.material&&!roomMaterials.includes(node.material))roomMaterials.push(node.material);});
  const thought=new THREE.Group();scene.add(thought);
  for(let i=0;i<4;i++){const face=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));face.rotation.y=i*Math.PI/2;face.position.set(Math.sin(i*Math.PI/2)*.585,0,Math.cos(i*Math.PI/2)*.585);thought.add(face);}
  const orbitCamera=new THREE.PerspectiveCamera();
  const v=new THREE.Vector3();
  function aim(node,child,direction){
    const from=child.getWorldPosition(new THREE.Vector3()).sub(node.getWorldPosition(new THREE.Vector3())).normalize();
    const world=node.getWorldQuaternion(new THREE.Quaternion());
    const delta=new THREE.Quaternion().setFromUnitVectors(from,direction.clone().normalize());
    node.quaternion.copy(node.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(delta).multiply(world);
    node.updateWorldMatrix(false,true);
  }
  return {
    preload(renderer){return renderer.compileAsync(scene,orbitCamera);},
    begin(figure,camera){
      memoryWorlds.prepare(camera.aspect);
      baselineCamera=camera.clone();
      if(visitor)actorScene.remove(visitor);
      visitor=duplicateFigure(figure);visitor.visible=false;actorScene.add(visitor);
      visitorBones=new Map();visitor.traverse(node=>{if(node.isBone)visitorBones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
      gift.visible=false;
      initial={position:figure.position.clone(),quaternion:figure.quaternion.clone(),scale:figure.scale.clone()};
      bones=new Map();figure.traverse(node=>{if(node.isBone)bones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
      figure.updateMatrixWorld(true);
      const figureBounds=new THREE.Box3().setFromObject(figure,true);
      floorY=figureBounds.min.y-.08;
      bodyOffset.copy(figureBounds.getCenter(new THREE.Vector3())).sub(figure.position);
      architecture.position.y=chair.position.y=props.root.position.y=floorY;
      chair.position.z=2.4;
      props.root.position.z=2.4;props.root.rotation.y=Math.atan2(-12,20);
      contact.position.set(0,floorY+.09,2.4);
      feetRest.clear();
      for(const side of ['L','R']){
        const node=bones.get('foot'+side)?.node;
        if(node)feetRest.set(side,{world:node.getWorldQuaternion(new THREE.Quaternion()),height:node.getWorldPosition(new THREE.Vector3()).y-floorY});
      }
      const knee=bones.get('lowerleg01L')?.node,foot=bones.get('footL')?.node;
      if(knee&&foot)seatHip=knee.getWorldPosition(new THREE.Vector3()).distanceTo(foot.getWorldPosition(new THREE.Vector3()))+(feetRest.get('L')?.height??.12);
      chair.scale.y=(seatHip-.12)/2.21;
    },
    reset(figure){if(!initial)return;figure.position.copy(initial.position);figure.quaternion.copy(initial.quaternion);figure.scale.copy(initial.scale);for(const {node,q} of bones.values())node.quaternion.copy(q);initial=undefined;},
    render(seconds,figure,renderer,aspect,rawRoute=0,releaseProgress,preview){
      scene.background=roomBackground;
      const route=Math.min(rawRoute,1);
      const delivery=THREE.MathUtils.clamp((rawRoute-1)/.6,0,1);
      const turn=smooth(seconds/2.5);
      const approach=smooth((seconds-2.2)/2.2);
      const sit=smooth((seconds-4.4)/3.1)*(1-smooth((route-.08)/.12));
      if(!preview){
        for(const {node,q} of bones.values())node.quaternion.copy(q);
        figure.scale.copy(initial.scale);
        figure.position.copy(initial.position);
        figure.position.z+=2.4*approach;
        figure.quaternion.copy(initial.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI*turn));
        figure.updateMatrixWorld(true);
        const hip=bones.get('upperleg01L')?.node;
        if(hip){const hipY=hip.getWorldPosition(v).y;figure.position.y-=(hipY-(floorY+seatHip))*sit;}
        figure.updateMatrixWorld(true);
        for(const side of ['L','R']){
          const upper=bones.get('upperleg01'+side)?.node, lower=bones.get('lowerleg01'+side)?.node, foot=bones.get('foot'+side)?.node;
          if(upper&&lower&&foot){
            const step=Math.sin(approach*Math.PI*4)*(1-sit)*.12;
            const thigh=new THREE.Vector3(0,-(1-sit),-sit+(side==='L'?step:-step));
            aim(upper,lower,thigh);
            aim(lower,foot,new THREE.Vector3(0,-1,0));
            const rest=feetRest.get(side);
            if(rest){
              const turnQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI*turn);
              const planted=turnQ.multiply(rest.world);
              foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(planted);
              foot.updateWorldMatrix(false,true);
            }
          }
        }
        for(const [side,sign] of [['L',1],['R',-1]]) {
          const arm=bones.get('upperarm01'+side)?.node, elbow=bones.get('lowerarm01'+side)?.node, wrist=bones.get('wrist'+side)?.node;
          if(arm&&elbow&&wrist&&sit>0){
            const upperDirection=new THREE.Vector3(sign*.22,-1,-.12).normalize();
            const down=elbow.getWorldPosition(new THREE.Vector3()).sub(arm.getWorldPosition(new THREE.Vector3())).normalize();
            aim(arm,elbow,down.lerp(upperDirection,sit));
            const forearm=wrist.getWorldPosition(new THREE.Vector3()).sub(elbow.getWorldPosition(new THREE.Vector3())).normalize();
            aim(elbow,wrist,forearm.lerp(new THREE.Vector3(0,-.32,-1).normalize(),sit));
            const finger=bones.get('finger3-1'+side)?.node;
            if(finger){
              const axis=finger.getWorldPosition(new THREE.Vector3()).sub(wrist.getWorldPosition(new THREE.Vector3())).normalize();
              aim(wrist,finger,axis.lerp(new THREE.Vector3(0,-.18,-1),sit));
            }
          }
        }
      }
      // Camera travel reveals the already-built room; its geometry never fades in.
      orbitCamera.copy(baselineCamera);
      orbitCamera.far=Math.max(baselineCamera.far,3000);
      const mobile=1-smooth((aspect-.75)/.65);

      const portrait=1-smooth((aspect-.68)/.17);
      const yaw=-.87;
      props.root.rotation.y=yaw;
      const roomNormal=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
      const roomRight=new THREE.Vector3(roomNormal.z,0,-roomNormal.x);
      const span=Math.max(19.8,14.6*aspect);
      const distanceToSeat=span/(2*Math.tan(THREE.MathUtils.degToRad(32.6/2))*aspect);
      const target=chair.position.clone().addScaledVector(roomRight,-.23*span);
      target.y+=THREE.MathUtils.lerp(3.25,2.45,portrait);
      const end=target.clone().addScaledVector(roomNormal,distanceToSeat);
      end.y+=2.05+portrait*1.65;
      props.speakers.children[0].position.x=-.671*span;
      props.speakers.children[1].position.x=.19*span;
      props.books.position.x=-.508*span;
      props.books.scale.setScalar(1.13+.10*portrait);
      props.speakers.scale.set(1,1.1+.10*portrait,1);
      props.speakers.position.z=-5*portrait;
      props.books.position.z=-3-5*portrait;
      props.speakers.children[0].position.x-=.7*portrait;
      props.speakers.children[1].position.x+=.68*portrait;
      props.books.position.x-=.36*portrait;
      props.table.scale.setScalar(1.17);
      props.table.position.z=3.15;
      props.table.position.x=-.132*span;
      props.rug.position.x=-.23*span;
      props.rug.scale.x=.73*span;props.rug.scale.z=THREE.MathUtils.lerp(6.8,15.4,portrait);
      const endCamera=baselineCamera.clone();endCamera.position.copy(end);endCamera.fov=32.6;endCamera.aspect=aspect;endCamera.lookAt(target);
      const travel=preview?1:smooth(seconds/7.5);
      orbitCamera.position.lerp(end,travel);orbitCamera.quaternion.slerp(endCamera.quaternion,travel);
      orbitCamera.fov=THREE.MathUtils.lerp(baselineCamera.fov,32.6,travel);orbitCamera.aspect=aspect;orbitCamera.updateProjectionMatrix();
      // Compose the final shot without disturbing the seated character or chair.

      orbitCamera.projectionMatrix.elements[9]+=THREE.MathUtils.lerp(.20,.248,portrait)*travel;
      // Preserve the room framing through all memories and screen deployment.
      orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      architecture.rotation.y=yaw;
      architecture.position.copy(chair.position).addScaledVector(roomRight,-.23*span);
      orbitCamera.updateMatrixWorld(true);
      const decor=seconds-8;
      const head=bones.get('head')?.node;
      thought.position.copy(head?head.getWorldPosition(new THREE.Vector3()):figure.position.clone().add(new THREE.Vector3(0,3,0)));
      thought.quaternion.copy(figure.quaternion);
      thought.children.forEach((face,i)=>{const starts=[0,0,4,8];const t=(decor-starts[i])/2;face.material.opacity=t>0&&t<1?Math.sin(t*Math.PI)*.65:0;});
      const clap=smooth((decor-11.4)/.95)*(1-smooth((decor-12.95)/1.15));
      const shoulders=['L','R'].map(side=>bones.get('upperarm01'+side)?.node);
      const chest=shoulders.every(Boolean)
        ? shoulders[0].getWorldPosition(new THREE.Vector3()).lerp(shoulders[1].getWorldPosition(new THREE.Vector3()),.5)
        : figure.position.clone().add(new THREE.Vector3(0,1,0));
      if(clap>0){
        const contact=smooth((decor-12.28)/.34)*(1-smooth((decor-12.8)/.55));
        handsToBox(bones,chest.clone().add(new THREE.Vector3(0,-.18,-1.62)),clap,1.05-.93*contact);
      }
      const swipeIndex=Math.floor((decor-18)/8);
      const memoryTime=decor-18.5;
      const memoryIndex=memoryTime>=0&&memoryTime<25.5?Math.min(2,Math.floor(memoryTime/8)):-1;
      const immersion=smooth(memoryTime/1.5)*(1-smooth((memoryTime-24)/1.5));
      const beat=decor-18-swipeIndex*8;
      const swipe=swipeIndex>=0&&swipeIndex<4?smooth(beat/.6)*(1-smooth((beat-1.4)/.85)):0;
      if(swipe>0){
        const reach=chest.clone().add(new THREE.Vector3(-1.25+1.85*smooth((beat-.5)/.83),.06,-1.68));
        handsToBox(bones,reach,swipe,0,'R');
      }
      for(const side of ['L','R']){
        const wrist=bones.get('wrist'+side)?.node,tip=bones.get('finger3-1'+side)?.node;
        const weight=clap+(side==='R'?swipe:0);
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
      const extension=smooth(route/.14);
      road.visible=extension>0;
      const roadY=floorY+.095;
      // A single, constant-width floor road supplies the perspective on both sides
      // of the screen, with a uniform grey surface.
      floorPlane.constant=-roadY;
      floorRay.setFromCamera(new THREE.Vector2(0,-.75),orbitCamera);
      const landing=floorRay.ray.intersectPlane(floorPlane,new THREE.Vector3()) ?? new THREE.Vector3(-2,roadY,0);
      floorRay.setFromCamera(new THREE.Vector2(0,horizonPoint.y),orbitCamera);
      const direction=floorRay.ray.direction.clone().setY(0).normalize();
      // End the road behind the chair, towards the screen, on its floor plane.
      const chairDepth=chair.position.clone().sub(landing).dot(direction);
      landing.addScaledVector(direction,chairDepth+2.7);
      const right=new THREE.Vector3().crossVectors(direction,new THREE.Vector3(0,1,0)).normalize();
      const start=landing.clone().addScaledVector(direction,19);
      roadInterior.copy(landing).addScaledVector(direction,260);
      // Interpolate projected depth: a linear world-space reveal jumps forward
      // at the end and exposes the inner road immediately on the first scroll.
      const landingDepth=landing.clone().sub(orbitCamera.position).dot(direction);
      const farDepth=roadInterior.clone().sub(orbitCamera.position).dot(direction);
      const frontDepth=1/THREE.MathUtils.lerp(1/farDepth,1/landingDepth,extension);
      const near=landing.clone().addScaledVector(direction,frontDepth-landingDepth);
      const middle=roadInterior.clone().lerp(near,.90);
      const width=Math.min(2.45,screenWidth*.235);
      const rows=[[roadInterior,0],[roadInterior,0],[middle,width],[middle,-width],[near,width],[near,-width]];
      rows.forEach(([center,offset],i)=>{
        const point=center.clone().addScaledVector(right,offset);
        roadGeometry.attributes.position.setXYZ(i,point.x,point.y,point.z);
      });
      roadGeometry.attributes.position.needsUpdate=true;roadGeometry.computeBoundingSphere();
      // Every waypoint is on the same floor plane, including the long inner road.
      const stand=new THREE.Vector3(initial.position.x,initial.position.y,initial.position.z+2.4);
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
          point=atFloor(start.clone().addScaledVector(direction,45*fraction));
          walked=stand.distanceTo(atFloor(landing))+landing.distanceTo(start)+45*fraction;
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
      const whiteout=smooth((route-.34)/.32);
      const woods=smooth((route-.51)/.17);
      forest.update(start,direction,woods);
      scene.fog.near=THREE.MathUtils.lerp(300,13,woods);
      scene.fog.far=THREE.MathUtils.lerp(450,48,woods);
      actorKey.intensity=3+woods*(.5+1.25*Math.sin(walked*1.1));
      roadMaterial.opacity=1-smooth((route-.56)/.15);
      road.visible=extension>0&&roadMaterial.opacity>0;
      scene.background.setRGB(.012,.012,.011).lerp(new THREE.Color(0xffffff),whiteout);
      contact.scale.set(1+.26*immersion,1+.12*immersion,1);
      chair.visible=architecture.visible=contact.visible=props.root.visible=whiteout<1;
      screen.visible=screenTime>=0 && whiteout<1;
      for(const mat of roomMaterials){mat.transparent=whiteout>0 || mat===contact.material;mat.opacity=1-whiteout;mat.depthWrite=whiteout===0 && mat!==contact.material;}
      for(const {group,start,materials} of reveals){
        const alpha=smooth((decor-start)/.85)*(1-smooth((decor-12.62)/.85))*(1-whiteout);
        group.visible=alpha>0;
        for(const mat of materials.values()){
          mat.opacity=alpha;mat.transparent=alpha<1||!!mat.userData.shadow;mat.depthWrite=!mat.userData.shadow;
        }
      }
      props.rug.visible=decor>0&&!preview;
      props.rug.material.opacity=smooth(decor/1.25)*(1-whiteout);
      props.rug.material.transparent=props.rug.material.opacity<1;
      footShade.visible=route>.20;
      footShade.position.copy(figure.position).setY(roadY+.02);
      visitorShade.visible=delivery>0;
      whiteSurface.opacity=1-whiteout;
      screen.scale.setScalar(1+whiteout*1.4);
      screen.position.lerp(new THREE.Vector3(0,0,-distance).applyQuaternion(orbitCamera.quaternion).add(orbitCamera.position),whiteout);
      sheet.renderOrder=0;whiteSurface.depthTest=true;
      const rise=smooth((route-.38)/.28);
      if(rise>0){
        const centre=figure.position.clone().add(bodyOffset);
        const orbit=smooth((route-.62)/.38);
        const azimuth=Math.atan2(-direction.x,-direction.z)-orbit*1.43;
        const radius=20*Math.max(1,.69/aspect);
        const elevated=orbitCamera.clone();
        elevated.position.copy(centre).add(new THREE.Vector3(radius*Math.sin(azimuth),radius*(.21-.15*orbit),radius*Math.cos(azimuth)));
        elevated.lookAt(centre);elevated.fov=42;
        orbitCamera.position.lerp(elevated.position,rise);orbitCamera.quaternion.slerp(elevated.quaternion,rise);
        orbitCamera.fov=THREE.MathUtils.lerp(orbitCamera.fov,42,rise);orbitCamera.updateProjectionMatrix();
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      visitor.visible=delivery>0;
      gift.visible=delivery>0;
      if(delivery>0){
        for(const {node,q} of visitorBones.values())node.quaternion.copy(q);
        const approach=smooth(delivery/.40);
        visitor.scale.copy(initial.scale);
        visitor.position.copy(figure.position).addScaledVector(direction,THREE.MathUtils.lerp(24,3.8,approach));
        visitor.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-direction.x,-direction.z));
        visitorShade.position.copy(visitor.position).setY(roadY+.02);
        visitor.updateMatrixWorld(true);
        const exchange=figure.position.clone().addScaledVector(direction,1.8).add(new THREE.Vector3(0,.65,0));
        const carried=visitor.position.clone().addScaledVector(direction,-1.2).add(new THREE.Vector3(0,.65,0));
        gift.position.copy(carried).lerp(exchange,smooth((delivery-.34)/.18));
        gift.quaternion.copy(figure.quaternion);
        figure.updateMatrixWorld(true);
        // Release uses elapsed seconds, avoiding two nested easing curves that
        // squeeze most of the arm movement into a short part of the camera move.
        const release=releaseProgress ?? THREE.MathUtils.clamp((delivery-.55)/.45,0,1);
        handsToBox(visitorBones,gift.position,1-smooth(release));
        // The recipient never reaches for or holds the box.
        stepPose(visitor,visitorBones,20.2*approach,1-smooth((delivery-.34)/.06),false);
        // Keep both profiles in frame until the box is held between them.
        const tilt=smooth((delivery-.49)/.47)*Math.PI*.499;
        const radius=THREE.MathUtils.lerp(20*Math.max(1,.69/aspect),6.5,smooth((delivery-.39)/.56));
        const close=orbitCamera.clone();
        const sideView=right.clone();
        close.position.copy(exchange).addScaledVector(sideView,radius*Math.cos(tilt));
        close.position.y+=radius*Math.sin(tilt)+1.1*Math.cos(tilt);
        close.lookAt(exchange);
        const join=smooth(delivery/.31);
        orbitCamera.position.lerp(close.position,join);orbitCamera.quaternion.slerp(close.quaternion,join);
        orbitCamera.fov=THREE.MathUtils.lerp(42,36,smooth(delivery/.90));orbitCamera.updateProjectionMatrix();
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      const blend=memoryIndex<=0?1:smooth((memoryTime-memoryIndex*8)/1.35);
      support.update(chair,yaw,aspect,memoryIndex,blend,immersion);
      if(memoryIndex>=0){
        scene.background=memoryWorlds.render(renderer,memoryIndex,blend,immersion,memoryTime);
        for(const mat of [platform.material,props.rug.material]){
          mat.transparent=true;mat.depthWrite=false;mat.opacity=1-immersion;
        }
        architecture.visible=props.root.visible=immersion<1;
      }
      const parent=figure.parent;
      if(!preview&&route===0)scene.add(figure);
      renderer.setRenderTarget(preview??null);
      renderer.render(scene,orbitCamera);
      if(preview){renderer.setRenderTarget(null);return;}
      // Keep the actor visible on the road when the portal becomes the background.
      if(route>0){actorScene.add(figure);renderer.autoClear=false;renderer.clearDepth();renderer.render(actorScene,orbitCamera);renderer.autoClear=true;}
      parent?.add(figure);
    }
  };
}
