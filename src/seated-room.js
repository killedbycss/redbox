import * as THREE from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {createMemoryWorlds} from './memory-worlds.js';
import {createRoomProps} from './room-props.js';
import {smooth} from './story.js';

export function createSeatedRoom(){
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
  const roomBackground=scene.background;
  const memoryWorlds=createMemoryWorlds();
  scene.add(new THREE.HemisphereLight(0xffffff,0x55524e,1.3));
  const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-5,9,8);scene.add(key);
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
  function frame(x,y,w,h,z=-6.2){
    for(const sign of [-1,1]){box(.055,h,.08,x+sign*w/2,y,z,material,architecture);box(w,.055,.08,x,y+sign*h/2,z,material,architecture);}
  }
  // Built grey interior: fireplace, paired bookcases, panel mouldings and cornice.
  box(15,.15,16,0,0,0,material,architecture);
  box(15,10,.3,0,5,-6.5,material,architecture);
  box(15,.24,.65,0,9.8,-6.2,material,architecture);
  box(15,.16,.48,0,9.4,-6.2,material,architecture);
  box(3.2,2.5,.35,0,1.4,-6.1,dark,architecture);
  for(const sign of [-1,1])box(.4,2.7,.7,sign*1.8,1.5,-5.8,material,architecture);
  box(4.3,.25,1,0,2.95,-5.7,material,architecture);
  box(4.4,.22,1.2,0,.2,-5.7,material,architecture);
  frame(0,6,4.4,5.3);
  for(const sign of [-1,1]){
    const x=sign*4.2;
    box(2.3,5.5,.15,x,4.5,-6.1,dark,architecture);
    for(const side of [-1,1])box(.16,5.7,.65,x+side*1.18,4.5,-5.9,material,architecture);
    for(let i=0;i<6;i++)box(2.4,.12,.7,x,1.8+i*1.1,-5.8,material,architecture);
    frame(sign*6.3,5.5,1.35,5.4);
    frame(sign*4.2,8.6,2.35,.8);
    for(let i=0;i<3;i++)frame(sign*(3+i*1.45),1,1.2,1.5);
  }
  // Keep the earlier wall available, but isolate the chair and floor for this shot.
  architecture.children.forEach((mesh,index)=>{mesh.visible=index===0;});
  const upholstery=new THREE.MeshStandardMaterial({color:0xb0b0ad,roughness:.95});
  const trim=new THREE.MeshStandardMaterial({color:0x9b9b97,roughness:.7});
  function curved(points,radius,mat=trim){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,36,radius,10,false),mat);chair.add(mesh);return mesh;
  }
  box(2.9,.42,2.8,0,2,.25,upholstery,chair,.2);
  box(3.1,.18,2.9,0,1.72,.3,trim,chair,.08);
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
    box(.65,1.35,2.55,sign*1.38,2.4,.35,upholstery,chair,.28);
    curved([[sign*1.4,2.95,-1],[sign*1.55,3.14,-.65],[sign*1.5,3.18,.3],[sign*1.4,3.6,1.4]],.34,upholstery);
    for(const z of [-.75,1.35])curved([[sign*1.22,1.8,z],[sign*1.37,1.3,z+.12],[sign*1.13,.65,z+.17],[sign*1.42,.12,z+.32]],.12);
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const context=shadowCanvas.getContext('2d');const gradient=context.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'rgba(0,0,0,.4)');gradient.addColorStop(1,'rgba(0,0,0,0)');context.fillStyle=gradient;context.fillRect(0,0,128,128);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));contact.rotation.x=-Math.PI/2;scene.add(contact);
  const screen=new THREE.Group();scene.add(screen);
  const screenFrame=new THREE.MeshStandardMaterial({color:0x363735,roughness:.7});
  const screenPaper=new THREE.MeshStandardMaterial({color:0xf5f5f2,roughness:1,side:THREE.DoubleSide});
  const casing=box(1,.17,.18,0,0,0,material,screen,.04);
  const sheet=box(1,1,.025,0,0,0,screenPaper,screen);
  const leftBorder=box(.08,1,.04,0,0,.02,screenFrame,screen);
  const rightBorder=box(.08,1,.04,0,0,.02,screenFrame,screen);
  const bottomBar=box(1,.07,.07,0,0,.03,material,screen,.02);
  const platformGeometry=new THREE.BufferGeometry();
  platformGeometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));
  platformGeometry.setIndex([0,2,1,0,3,2]);
  architecture.children[0].geometry=platformGeometry;
  architecture.children[0].material=material.clone();architecture.children[0].material.side=THREE.DoubleSide;
  const floorRay=new THREE.Raycaster();
  const floorPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const portalCenter=new THREE.Vector3();
  const roadLanding=new THREE.Vector3();
  const roadInterior=new THREE.Vector3();
  const actorScene=new THREE.Scene();actorScene.add(new THREE.HemisphereLight(0xffffff,0x55524e,1.3));
  const actorKey=key.clone();actorScene.add(actorKey);
  const roadGeometry=new THREE.BufferGeometry();roadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(18),3));roadGeometry.setIndex([0,1,2,0,2,3,3,2,4,3,4,5]);
  const whiteSurface=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false,transparent:true,depthWrite:false});
  sheet.material=whiteSurface;
  const roadMaterial=new THREE.MeshBasicMaterial({color:0x777777,side:THREE.DoubleSide,toneMapped:false});
  const road=new THREE.Mesh(roadGeometry,roadMaterial);road.renderOrder=-1;scene.add(road);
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
  function handsToBox(map,boxPosition,amount,halfWidth=.62){
    const left=map.get('upperarm01L')?.node,right=map.get('upperarm01R')?.node;
    if(!left||!right)return;
    const across=left.getWorldPosition(new THREE.Vector3()).sub(right.getWorldPosition(new THREE.Vector3())).setY(0).normalize();
    for(const [side,sign] of [['L',1],['R',-1]]){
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
      baselineCamera=camera.clone();
      if(visitor)actorScene.remove(visitor);
      visitor=duplicateFigure(figure);visitor.visible=false;actorScene.add(visitor);
      visitorBones=new Map();visitor.traverse(node=>{if(node.isBone)visitorBones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
      gift.visible=false;
      initial={position:figure.position.clone(),quaternion:figure.quaternion.clone(),scale:figure.scale.clone()};
      bones=new Map();figure.traverse(node=>{if(node.isBone)bones.set(node.name.replaceAll('.',''),{node,q:node.quaternion.clone()});});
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
    render(seconds,figure,renderer,aspect,rawRoute=0,releaseProgress){
      scene.background=roomBackground;
      const route=Math.min(rawRoute,1);
      const delivery=THREE.MathUtils.clamp((rawRoute-1)/.6,0,1);
      const turn=smooth(seconds/2.5);
      const approach=smooth((seconds-2.2)/2.2);
      const sit=smooth((seconds-4.4)/3.1)*(1-smooth((route-.08)/.12));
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
          if(finger)aim(wrist,finger,new THREE.Vector3(0,-.18,-1));
        }
      }
      // Camera travel reveals the already-built room; its geometry never fades in.
      orbitCamera.copy(baselineCamera);
      orbitCamera.far=Math.max(baselineCamera.far,3000);
      const mobile=1-smooth((aspect-.75)/.65);
      const fit=Math.max(1,THREE.MathUtils.lerp(.85,1.15,mobile)/aspect);
      const end=new THREE.Vector3(-12*fit,floorY+4.55+(fit-1)*1.3,20*fit);
      const target=new THREE.Vector3(-2.3,floorY+3.1,0);
      // Portrait reference: level horizon, full furniture span and quiet upper half.
      const portrait=1-smooth((aspect-.68)/.17);
      const roomRight=new THREE.Vector3(20,0,12).normalize();
      const roomNormal=new THREE.Vector3(-12,0,20).normalize();
      const portraitTarget=new THREE.Vector3(0,floorY+2.1,2.4).addScaledVector(roomRight,-3.6);
      const portraitDistance=15.5/(2*Math.tan(THREE.MathUtils.degToRad(32.6/2))*aspect);
      target.lerp(portraitTarget,portrait);
      end.lerp(portraitTarget.clone().addScaledVector(roomNormal,portraitDistance),portrait);
      props.speakers.children[0].position.x=THREE.MathUtils.lerp(-8,-10,portrait);
      props.books.position.x=THREE.MathUtils.lerp(-5.6,-7.3,portrait);
      props.table.position.x=THREE.MathUtils.lerp(-2.2,-2.4,portrait);
      props.rug.position.x=THREE.MathUtils.lerp(-1,-3.6,portrait);
      props.rug.scale.x=THREE.MathUtils.lerp(11,12.8,portrait);
      const endCamera=baselineCamera.clone();endCamera.position.copy(end);endCamera.fov=32.6;endCamera.aspect=aspect;endCamera.lookAt(target);
      const travel=smooth(seconds/7.5);
      orbitCamera.position.lerp(end,travel);orbitCamera.quaternion.slerp(endCamera.quaternion,travel);
      orbitCamera.fov=THREE.MathUtils.lerp(baselineCamera.fov,32.6,travel);orbitCamera.aspect=aspect;orbitCamera.updateProjectionMatrix();
      // Compose the final shot without disturbing the seated character or chair.
      orbitCamera.projectionMatrix.elements[8]-=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.27,.23,mobile),0,portrait)*travel;
      orbitCamera.projectionMatrix.elements[9]+=THREE.MathUtils.lerp(THREE.MathUtils.lerp(.375,.335,mobile),.28,portrait)*travel;
      // Lift the complete portal composition, including the road's vanishing point.
      orbitCamera.projectionMatrix.elements[9]-=.20*smooth((seconds-58)/2.4)*travel;
      orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      const platform=architecture.children[0];
      platform.rotation.y=0;
      {
        orbitCamera.updateMatrixWorld(true);
        floorPlane.constant=-(floorY+.075);
        const horizon=THREE.MathUtils.lerp(-.50,-.316,mobile);
        const corners=[[-2,horizon],[2,horizon],[2,-1.1],[-2,-1.1]];
        corners.forEach(([x,y],i)=>{
          floorRay.setFromCamera(new THREE.Vector2(x,y),orbitCamera);
          const hit=floorRay.ray.intersectPlane(floorPlane,new THREE.Vector3());
          if(hit)platformGeometry.attributes.position.setXYZ(i,hit.x,.075,hit.z);
        });
        platformGeometry.attributes.position.needsUpdate=true;platformGeometry.computeVertexNormals();platformGeometry.computeBoundingSphere();
      }
      const decor=seconds-8;
      const cleared=decor>=14;
      props.speakers.visible=decor>=2 && !cleared;
      props.table.visible=decor>=6 && !cleared;
      props.books.visible=decor>=10 && !cleared;
      const head=bones.get('head')?.node;
      thought.position.copy(head?head.getWorldPosition(new THREE.Vector3()):figure.position.clone().add(new THREE.Vector3(0,3,0)));
      thought.quaternion.copy(figure.quaternion);
      thought.children.forEach((face,i)=>{const starts=[0,0,4,8];const t=(decor-starts[i])/2;face.material.opacity=t>0&&t<1?Math.sin(t*Math.PI)*.65:0;});
      const clap=smooth((decor-12)/.5)*(1-smooth((decor-13)/.7));
      if(decor>=12&&decor<14)handsToBox(bones,figure.position.clone().add(new THREE.Vector3(0,1.4,-1.1)),clap,.035);
      const swipeIndex=Math.floor((decor-18)/8);
      const memoryIndex=swipeIndex>=0&&swipeIndex<3?swipeIndex:-1;
      if(swipeIndex>=0&&swipeIndex<4){const pulse=Math.sin(Math.PI*smooth(((decor-18)%8)/1.2));const arm=bones.get('upperarm01R')?.node;if(arm)arm.rotateZ(-.85*pulse);const finger=bones.get('finger2-1R')?.node;if(finger)finger.rotateZ(.9*pulse);}
      const screenTime=decor-50;
      const deploy=smooth(screenTime/2.4);
      screen.visible=seconds>=8;
      const distance=orbitCamera.position.distanceTo(target)+3;
      const halfHeight=distance*Math.tan(THREE.MathUtils.degToRad(orbitCamera.fov/2));
      const screenWidth=halfHeight*aspect*THREE.MathUtils.lerp(.752,1.12,mobile);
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
      landing.addScaledVector(direction,Math.max(6.5,chairDepth+5.2));
      roadLanding.copy(landing);
      const right=new THREE.Vector3().crossVectors(direction,new THREE.Vector3(0,1,0)).normalize();
      const start=landing.clone().addScaledVector(direction,35);
      portalCenter.copy(start);
      roadInterior.copy(landing).addScaledVector(direction,1400);
      // Interpolate projected depth: a linear world-space reveal jumps forward
      // at the end and exposes the inner road immediately on the first scroll.
      const landingDepth=landing.clone().sub(orbitCamera.position).dot(direction);
      const farDepth=roadInterior.clone().sub(orbitCamera.position).dot(direction);
      const frontDepth=1/THREE.MathUtils.lerp(1/farDepth,1/landingDepth,extension);
      const near=landing.clone().addScaledVector(direction,frontDepth-landingDepth);
      const middle=roadInterior.clone().lerp(near,.5);
      floorRay.setFromCamera(new THREE.Vector2(.60,-.75),orbitCamera);
      const roadEdge=floorRay.ray.intersectPlane(floorPlane,new THREE.Vector3());
      const width=roadEdge?Math.min(3,Math.abs(roadEdge.clone().sub(landing).dot(right))):3;
      const rows=[[roadInterior,-width],[roadInterior,width],[middle,width],[middle,-width],[near,width],[near,-width]];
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
          const fraction=smooth((route-.20)/.12);
          point=stand.clone().lerp(atFloor(landing),fraction);
          walked=stand.distanceTo(atFloor(landing))*fraction;
        }else if(route<.50){
          const fraction=smooth((route-.32)/.18);
          point=atFloor(landing.clone().lerp(start,fraction));
          walked=stand.distanceTo(atFloor(landing))+landing.distanceTo(start)*fraction;
        }else{
          const fraction=smooth((route-.50)/.50);
          point=atFloor(start.clone().addScaledVector(direction,45*fraction));
          walked=stand.distanceTo(atFloor(landing))+landing.distanceTo(start)+45*fraction;
        }
        figure.position.copy(point);
        const heading=Math.atan2(direction.x,direction.z);
        const approachHeading=Math.atan2(landing.x-stand.x,landing.z-stand.z);
        const yaw=route<.32?approachHeading:THREE.MathUtils.lerp(approachHeading,heading,smooth((route-.30)/.04));
        figure.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
        const stride=Math.sin(walked*Math.PI/1.8)*.12*(1-smooth((route-.97)/.03));
        for(const [side,sign] of [['L',1],['R',-1]]){
          const upper=bones.get('upperleg01'+side)?.node,lower=bones.get('lowerleg01'+side)?.node,foot=bones.get('foot'+side)?.node;
          if(upper&&lower&&foot){upper.quaternion.copy(bones.get('upperleg01'+side).q);lower.quaternion.copy(bones.get('lowerleg01'+side).q);foot.quaternion.copy(bones.get('foot'+side).q);upper.rotateX(stride*sign);lower.rotateX(Math.max(0,-stride*sign)*.6);}
        }
      }
      figure.visible=true;
      const whiteout=smooth((route-.34)/.32);
      scene.background.setRGB(.012,.012,.011).lerp(new THREE.Color(0xffffff),whiteout);
      chair.visible=architecture.visible=contact.visible=props.root.visible=whiteout<1;
      screen.visible=screenTime>=0 && whiteout<1;
      for(const mat of roomMaterials){mat.transparent=whiteout>0 || mat===contact.material;mat.opacity=1-whiteout;mat.depthWrite=whiteout===0 && mat!==contact.material;}
      whiteSurface.opacity=1-whiteout;
      screen.scale.setScalar(1+whiteout*3);
      screen.position.lerp(new THREE.Vector3(0,0,-distance).applyQuaternion(orbitCamera.quaternion).add(orbitCamera.position),whiteout);
      sheet.renderOrder=0;whiteSurface.depthTest=true;
      const rise=smooth((route-.38)/.28);
      if(rise>0){
        const centre=figure.position.clone().add(bodyOffset);
        // Negative azimuth is clockwise when viewed from above; one and a half turns to finish facing the actor.
        const orbit=smooth((route-.66)/.34);
        const azimuth=Math.atan2(-direction.x,-direction.z)-orbit*3*Math.PI;
        const radius=18*Math.max(1,.7/aspect);
        const elevated=orbitCamera.clone();
        elevated.position.copy(centre).add(new THREE.Vector3(radius*Math.sin(azimuth),radius*.45*(1-smooth((route-.88)/.12)),radius*Math.cos(azimuth)));
        elevated.lookAt(centre);elevated.fov=42;
        orbitCamera.position.lerp(elevated.position,rise);orbitCamera.quaternion.slerp(elevated.quaternion,rise);
        orbitCamera.fov=THREE.MathUtils.lerp(orbitCamera.fov,42,rise);orbitCamera.updateProjectionMatrix();
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      visitor.visible=delivery>0;
      gift.visible=delivery>0;
      if(delivery>0){
        for(const {node,q} of visitorBones.values())node.quaternion.copy(q);
        const approach=smooth(delivery/.36);
        visitor.scale.copy(initial.scale);
        visitor.position.copy(figure.position).addScaledVector(direction,THREE.MathUtils.lerp(12,3.8,approach));
        visitor.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(-direction.x,-direction.z));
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
        const step=Math.sin(approach*22*Math.PI)*.17*(1-smooth((delivery-.30)/.06));
        for(const [side,sign] of [['L',1],['R',-1]]){const leg=visitorBones.get('upperleg01'+side)?.node;if(leg)leg.rotateX(step*sign);}
        // Dolly towards the arriving man, then tilt continuously from the
        // horizon to a vertical downward view. Keep the same screen-up axis.
        const tilt=smooth((delivery-.34)/.56)*Math.PI/2;
        const radius=THREE.MathUtils.lerp(18*Math.max(1,.7/aspect),6.5,smooth(delivery/.90));
        const close=orbitCamera.clone();
        close.up.set(0,1,0);
        close.position.copy(exchange).addScaledVector(direction,radius);
        close.lookAt(exchange);
        close.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-tilt));
        close.position.copy(exchange).addScaledVector(direction,radius*Math.cos(tilt));
        close.position.y+=radius*Math.sin(tilt);
        const join=smooth(delivery/.22);
        orbitCamera.position.lerp(close.position,join);orbitCamera.quaternion.slerp(close.quaternion,join);
        orbitCamera.fov=THREE.MathUtils.lerp(42,36,smooth(delivery/.90));orbitCamera.updateProjectionMatrix();
        orbitCamera.projectionMatrixInverse.copy(orbitCamera.projectionMatrix).invert();
      }
      if(memoryIndex>=0){
        scene.background=memoryWorlds.render(renderer,memoryIndex,smooth(((decor-18)%8)/1.5));
        architecture.visible=props.root.visible=contact.visible=false;
      }
      const parent=figure.parent;scene.add(figure);renderer.setRenderTarget(null);renderer.render(scene,orbitCamera);
      // Keep the actor visible on the road when the portal becomes the background.
      if(route>0){actorScene.add(road);actorScene.add(figure);renderer.autoClear=false;renderer.clearDepth();renderer.render(actorScene,orbitCamera);renderer.autoClear=true;scene.add(road);}
      parent?.add(figure);
    }
  };
}
