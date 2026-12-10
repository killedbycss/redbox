import {createSeatedRoom} from './seated-room.js?v=20261210-worlds-1';
import * as THREE from '../vendor/three.module.js';
import {smooth} from './story.js';

// A separate opening shot keeps the existing scroll sequence available afterwards.
export function createRoomIntro(renderer) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x000000);
  const camera=new THREE.PerspectiveCamera(42,1,.1,80);
  camera.position.set(-.15,2.75,10);
  camera.lookAt(-.15,2.45,-.028);
  scene.add(new THREE.HemisphereLight(0xf7eeea,0x91878a,.98));
  const portraitLight=new THREE.DirectionalLight(0xffeee5,2.48);
  portraitLight.position.set(-3.5,5.3,4.5);scene.add(portraitLight);
  const room=new THREE.Group();
  scene.add(room);room.renderOrder=-2;
  const lightPositions=Array.from({length:3},()=>new THREE.Vector3());
  const lightDirections=[new THREE.Vector3(-1,0,.06).normalize(),new THREE.Vector3(0,1,.06).normalize(),new THREE.Vector3(1,0,.06).normalize()];
  let portraitBounds;
  let previousCamera;
  let seatedRoom;
  const ensureSeated=()=>seatedRoom??=createSeatedRoom();

  let seatingStarted=false;
  let transitionTexture;
  const dissolveScene=new THREE.Scene(),dissolveCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const dissolveMaterial=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  dissolveScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),dissolveMaterial));
  const cubeCenter=new THREE.Vector3(-.15,2.706,-.028);
  const assemblyRotation=new THREE.Quaternion();
  const baseDirections=[new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(1,0,0)];
  const greenInverse=new THREE.Matrix4();
  function beamMesh(color,half=.585) {
    const far=half+14*.46;
    const points=[[-half,-half,0],[half,-half,0],[half,half,0],[-half,half,0],[-far,-far,14],[far,-far,14],[far,far,14],[-far,far,14]];
    const positions=[];
    for(const face of [[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]) for(const i of [0,1,2,0,2,3]) positions.push(...points[face[i]]);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  }
  const roomUniforms={lightPositions:{value:lightPositions},lightDirections:{value:lightDirections},arrival:{value:0},finalFill:{value:0},pocket:{value:0},greenInverse:{value:greenInverse},greenActive:{value:0}};
  const wallMaterial=new THREE.ShaderMaterial({
    uniforms:roomUniforms,side:THREE.DoubleSide,depthWrite:false,
    vertexShader:`varying vec3 worldPoint;varying vec3 worldNormal; void main(){worldNormal=normalize(mat3(modelMatrix)*normal);worldPoint=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);}`,
    fragmentShader:`varying vec3 worldPoint;varying vec3 worldNormal;uniform vec3 lightPositions[3],lightDirections[3];uniform float arrival,finalFill,pocket,greenActive;uniform mat4 greenInverse;
    void main(){float lit=0.;for(int i=0;i<3;i++){
      vec3 delta=worldPoint-lightPositions[i];vec3 axis=lightDirections[i];
      vec3 right=normalize(cross(axis,vec3(0.,0.,1.)));vec3 up=cross(right,axis);
      float distance=dot(delta,axis);float spread=.585+max(distance,0.)*.46;
      float edge=max(abs(dot(delta,right)),abs(dot(delta,up)));
      float cone=(1.-smoothstep(spread-.05,spread+.05,edge))*step(0.,distance);
      for(int sampleIndex=0;sampleIndex<24;sampleIndex++) {
        vec3 probe=mix(cameraPosition,worldPoint,float(sampleIndex)/23.)-lightPositions[i];
        float along=dot(probe,axis);float width=.585+max(along,0.)*.46;
        float across=max(abs(dot(probe,right)),abs(dot(probe,up)));
        cone=max(cone,(1.-smoothstep(width-.05,width+.05,across))*step(0.,along));
      }
      lit+=cone;}
    lit=clamp(lit*arrival,0.,1.);

    vec3 eye=(greenInverse*vec4(cameraPosition,1.)).xyz;
    vec3 hit=(greenInverse*vec4(worldPoint,1.)).xyz;
    vec3 ray=hit-eye;
    float green=0.;
    for(int sampleIndex=0;sampleIndex<32;sampleIndex++) {
      vec3 local=eye+ray*(float(sampleIndex)/31.);
      float spread=.585+max(local.z,0.)*.46;
      green=max(green,(1.-smoothstep(spread-.06,spread+.06,max(abs(local.x),abs(local.y))))*step(.02,local.z)*step(local.z,14.));
    }
    green*=greenActive;
    if(pocket>.5 && green<.5) discard;
    if(pocket<.5 && green>.5) lit=1.;
    float shade=.48+.32*abs(worldNormal.y)+.12*abs(worldNormal.x);
    vec2 grid=abs(fract(worldPoint.xz*.55)-.5);
    float seams=(1.-smoothstep(.475,.49,max(grid.x,grid.y)));
    float floorDetail=mix(1.,.82+.18*seams,abs(worldNormal.y));
    vec3 yellow=vec3(1.,.64,.012)*lit*shade*floorDetail;
    vec3 emerald=vec3(.035)*shade*floorDetail;
    vec3 color=mix(yellow,emerald,green);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  });
  function wall(w,h,x,y,z,rx=0,ry=0) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),wallMaterial);
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);room.add(mesh);return mesh;
  }
  wall(18,24,0,2,-5);
  const floor=wall(18,20,0,-5,3,-Math.PI/2);
  wall(20,24,-9,2,3,0,Math.PI/2);
  wall(20,24,9,2,3,0,-Math.PI/2);
  wall(18,20,0,10,3,Math.PI/2);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(18,10.7,20)),new THREE.LineBasicMaterial({color:0x6a4a08}));
  edges.position.set(0,4.65,3);room.add(edges);
  const panes=[];
  const starts=[[-4,3.6,1],[0,6,0],[4,3.6,1]];
  const offscreen=[[-12,4.2,1],[0,13,0],[12,4.2,1]];
  const ends=[[-.735,2.706,-.028],[-.15,3.291,-.028],[.435,2.706,-.028]];
  const rotations=[Math.PI/2,0,-Math.PI/2];
  const white=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:THREE.DoubleSide});
  for(let i=0;i<3;i++) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),white);
    scene.add(mesh);
    const source=new THREE.PointLight(0xffc400,0,24,1.5);scene.add(source);
    const beam=beamMesh(0xffc400);scene.add(beam);
    panes.push({mesh,source,beam});
  }
  const front=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false}));scene.add(front);
  const greenBeam=beamMesh(0xffffff,.585);greenBeam.material.opacity=.025;scene.add(greenBeam);
  const pocketMaterial=wallMaterial.clone();
  pocketMaterial.depthWrite=false;
  pocketMaterial.uniforms={...roomUniforms,pocket:{value:1}};
  function pocketBox(w,h,d,x,y,z){
    const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),pocketMaterial);
    box.position.set(x,y,z);box.renderOrder=-1;scene.add(box);
  }
  // Quiet architecture behind the figure, with no foreground furniture.
  pocketBox(12,.15,8,0,-10,-3);
  pocketBox(.16,5,.25,-4,1.8,-4.7);
  pocketBox(.16,5,.25,4,1.8,-4.7);
  pocketBox(8,.16,.25,0,4.3,-4.7);
  const frontLight=new THREE.PointLight(0xffcf18,0,30,1);scene.add(frontLight);
  return {
    preload(section){return section===5?ensureSeated().preload(renderer):renderer.compileAsync(scene,camera);},
    begin(sourceCamera){transitionTexture?.dispose();transitionTexture=undefined;previousCamera=sourceCamera.clone();portraitBounds=undefined;seatingStarted=false;},
    reset(figure){seatedRoom?.reset(figure);seatingStarted=false;},
    showSeated(elapsed,figure,sourceCamera,aspect,route=0,release=0){
      if(!seatingStarted){ensureSeated().begin(figure,sourceCamera);seatingStarted=true;}
      seatedRoom.render(8+elapsed/1000,figure,renderer,aspect,route,release);
    },
    duration:65000,
    render(elapsed,sculpture,aspect,pointer={x:0,y:0}) {
      const t=elapsed/1000;
      if(t>=11.5) {
        if(!seatingStarted){
          const size=renderer.getDrawingBufferSize(new THREE.Vector2());
          transitionTexture=new THREE.FramebufferTexture(size.x,size.y);
          renderer.copyFramebufferToTexture(transitionTexture);
          dissolveMaterial.map=transitionTexture;dissolveMaterial.needsUpdate=true;
          ensureSeated().begin(sculpture,camera);seatingStarted=true;
        }
        seatedRoom.render(Math.max(0,t-11.5),sculpture,renderer,aspect);
        const opacity=1-smooth((t-11.5)/1.8);
        if(opacity>0){dissolveMaterial.opacity=opacity;renderer.autoClear=false;renderer.render(dissolveScene,dissolveCamera);renderer.autoClear=true;}
        return;
      }
      const whiteOpacity=1-smooth((t-12.5)/2.5);
      white.transparent=true;white.opacity=whiteOpacity;white.depthWrite=whiteOpacity===1;
      front.material.transparent=true;front.material.opacity=whiteOpacity;front.material.depthWrite=whiteOpacity===1;
      camera.aspect=aspect;
      if(sculpture && !portraitBounds) {
        sculpture.updateMatrixWorld(true);
        portraitBounds=new THREE.Box3().setFromObject(sculpture,true);
        floor.position.y=portraitBounds.min.y-.12;
      }
      if(portraitBounds && !previousCamera) {
        const center=portraitBounds.getCenter(new THREE.Vector3());
        const size=portraitBounds.getSize(new THREE.Vector3());
        const halfFov=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
        const distance=Math.max(7,(size.y+.8)/(1.6*halfFov),size.x/(1.6*halfFov*aspect))+size.z/2;
        camera.position.set(center.x,center.y+.2,portraitBounds.max.z+distance);
        camera.lookAt(center.x,center.y+.2,0);
      }
      if(previousCamera) {
        // Continue the preceding shot exactly: no refit, zoom or camera blend.
        camera.copy(previousCamera);
        if(camera.aspect!==aspect) {
          camera.aspect=aspect;
          camera.updateProjectionMatrix();
        }
      } else camera.updateProjectionMatrix();
      assemblyRotation.setFromEuler(new THREE.Euler(pointer.y*.18,pointer.x*.30,0));
      const gather=smooth((t-4)/3.5);
      const arrival=smooth((t-1)/2);
      const fill=smooth((t-9.5)/3);
      roomUniforms.arrival.value=arrival;
      roomUniforms.finalFill.value=fill;
      edges.visible=false;
      edges.material.transparent=true;edges.material.opacity=.25*arrival;
      scene.background.setRGB(0,0,0);
      panes.forEach(({mesh,source,beam},i)=>{
        mesh.visible=t>1;
        mesh.position.fromArray(offscreen[i]).lerp(new THREE.Vector3(...starts[i]),arrival).lerp(new THREE.Vector3(...ends[i]),gather);
        mesh.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
        lightDirections[i].copy(baseDirections[i]).applyQuaternion(assemblyRotation);
        lightPositions[i].copy(mesh.position);
        // The emitting normal, the visible beam and the room mask share one axis.
        const direction=lightDirections[i];
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
        source.position.copy(mesh.position);source.intensity=0;
        beam.position.copy(mesh.position);beam.quaternion.copy(mesh.quaternion);
        beam.visible=mesh.visible;beam.material.opacity=.18*arrival;

      });
      const rise=smooth((t-7.5)/2);
      front.visible=t>=7.5;
      front.position.set(-.15,THREE.MathUtils.lerp(-2,2.706,rise),.557);
      // The pane keeps its dimensions: only its light grows across the room.
      front.scale.setScalar(1);
      front.rotation.set(THREE.MathUtils.lerp(Math.PI/2,0,rise),0,0);
      front.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
      front.quaternion.premultiply(assemblyRotation);
      frontLight.position.copy(front.position);frontLight.intensity=0;
      front.updateMatrixWorld(true);
      greenInverse.copy(front.matrixWorld).invert();
      // Remove pane scale from the light's basis; its source width is already explicit.
      const lightMatrix=new THREE.Matrix4().compose(front.position,front.quaternion,new THREE.Vector3(1,1,1));
      greenInverse.copy(lightMatrix).invert();
      roomUniforms.greenActive.value=t>=7.5 ? 1 : 0;
      greenBeam.visible=front.visible;greenBeam.position.copy(front.position);greenBeam.quaternion.copy(front.quaternion);
      const eyeInGreen=camera.position.clone().applyMatrix4(greenInverse);
      const greenCoversView=front.visible && eyeInGreen.z>0 && Math.max(Math.abs(eyeInGreen.x),Math.abs(eyeInGreen.y))<.585+eyeInGreen.z*.46;
      if(greenCoversView) for(const {beam} of panes) beam.visible=false;

      const parent=sculpture?.parent;
      const visible=sculpture?.visible;
      if(sculpture){scene.add(sculpture);sculpture.visible=true;}
      renderer.setRenderTarget(null);renderer.setClearColor(0x000000,1);
      renderer.render(scene,camera);

      if(sculpture){parent?.add(sculpture);sculpture.visible=visible;}
    }
  };
}
