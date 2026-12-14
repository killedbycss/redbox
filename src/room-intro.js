import {pullPanes} from './hand-poses.js';
import {createBedrooms} from './bedrooms.js?v=18';
import {createSeatedRoom} from './seated-room.js?v=20261214-room-9';
import * as THREE from '../vendor/three.module.js';
import {smooth} from './story.js';

// A separate opening shot keeps the existing scroll sequence available afterwards.
export function createRoomIntro(renderer,portraitLights) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x000000);
  const camera=new THREE.PerspectiveCamera(42,1,.1,80);
  camera.position.set(-.15,2.75,10);
  camera.lookAt(-.15,2.45,-.028);
  const lights=portraitLights();
  scene.add(lights);
  let previousCamera;
  let seatedRoom;
  const ensureSeated=()=>seatedRoom??=createSeatedRoom(portraitLights);

  let seatingStarted=false;
  const cubeCenter=new THREE.Vector3(-.15,2.706,-.028);
  const assemblyRotation=new THREE.Quaternion();
  const baseDirections=[new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(1,0,0)];
  const greenInverse=new THREE.Matrix4();
  const bedrooms=createBedrooms();
  const chairView=new THREE.WebGLRenderTarget(1,1,{samples:4});
  const inversePanes=baseDirections.map(()=>new THREE.Matrix4());
  const uniforms={
    bedrooms:{value:bedrooms.textures},chairView:{value:chairView.texture},inversePanes:{value:inversePanes},
    greenInverse:{value:greenInverse},arrival:{value:0},frontActive:{value:0},aspect:{value:1}
  };
  // Intersect a viewing ray with all six planes of each square light volume.
  const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;varying vec3 viewRay;
      void main(){
        st=uv;
        vec2 xy=(position.xy+vec2(projectionMatrix[2].xy))/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        viewRay=vec3(xy,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`varying vec2 st;varying vec3 viewRay;
      uniform sampler2D bedrooms[3],chairView;
      uniform mat4 inversePanes[3],greenInverse;
      uniform float arrival,frontActive,aspect;
      void clipPlane(inout vec2 interval,float gap,float slope){
        if(abs(slope)<.000001){if(gap<0.)interval.y=-1.;return;}
        float t=-gap/slope;
        if(slope>0.) interval.x=max(interval.x,t);
        else interval.y=min(interval.y,t);
      }
      float beam(mat4 basis){
        vec3 o=(basis*vec4(cameraPosition,1.)).xyz;
        vec3 d=mat3(basis)*normalize(viewRay);
        vec2 span=vec2(0.,80.);
        clipPlane(span,o.z,d.z);
        clipPlane(span,48.-o.z,-d.z);
        float h=.585+.46*o.z;
        clipPlane(span,h+o.x,.46*d.z+d.x);
        clipPlane(span,h-o.x,.46*d.z-d.x);
        clipPlane(span,h+o.y,.46*d.z+d.y);
        clipPlane(span,h-o.y,.46*d.z-d.y);
        float depth=span.y-span.x;
        return smoothstep(0.,max(.16,min(.6,2.*fwidth(depth))),depth);
      }
      vec3 roomView(sampler2D tex,vec2 center,vec2 span){
        vec2 uv=(st-center)/span+.5;
        float crop=min(1.,span.x*aspect/span.y*.5625);
        float focus=center.x>.6?.958:center.x<.4?.09:.5;
        vec2 sampleUV=vec2(uv.x*crop+focus*(1.-crop),uv.y);
        vec2 border=min(uv,1.-uv);
        return texture2D(tex,sampleUV).rgb*smoothstep(-.025,.023,min(border.x,border.y));
      }
      void main(){
        vec3 weights=vec3(beam(inversePanes[0]),beam(inversePanes[1]),beam(inversePanes[2]));
        float narrow=1.-smoothstep(.65,1.45,aspect);
        float width=mix(.46,.49,narrow);
        vec2 side=vec2(width,width*aspect/mix(1.42,.92,narrow));
        float topWidth=min(1.02,.60/aspect);
        vec3 c=roomView(bedrooms[0],vec2(.259,.5),side)*weights.x
              +roomView(bedrooms[1],vec2(.5,.766),vec2(topWidth,topWidth*aspect/1.32))*weights.y
              +roomView(bedrooms[2],vec2(.741,.5),side)*weights.z;
        c*=arrival/max(1.,weights.x+weights.y+weights.z);
        float mask=mix(beam(greenInverse),1.,smoothstep(.48,1.,frontActive))*frontActive;
        gl_FragColor=vec4(mix(c,texture2D(chairView,(st-.5)*(.92+.08*frontActive)+.5).rgb,mask),1.);
        if(mask>.0){
          #include <tonemapping_fragment>
        }
        #include <colorspace_fragment>
      }`
  }));
  backdrop.frustumCulled=false;backdrop.renderOrder=-20;scene.add(backdrop);
  let previewReady=false;
  const panes=[];
  const starts=[[-4,3.6,1],[0,6,0],[4,3.6,1]];
  const offscreen=[[-12,4.2,1],[0,13,0],[12,4.2,1]];
  const ends=[[-.735,2.706,-.028],[-.15,3.291,-.028],[.435,2.706,-.028]];
  const white=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:THREE.DoubleSide});
  for(let i=0;i<3;i++) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),white);
    scene.add(mesh);
    panes.push(mesh);
  }
  const front=new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.17),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false}));scene.add(front);
  return {
    preload(section){return section===5?ensureSeated().preload(renderer):renderer.compileAsync(scene,camera);},
    begin(sourceCamera){
      previousCamera=sourceCamera.clone();previewReady=false;seatingStarted=false;
      renderer.shadowMap.needsUpdate=true;
    },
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
          if(!previewReady)ensureSeated().begin(sculpture,camera);
          seatingStarted=true;
        }
        seatedRoom.render(Math.max(0,t-11.5),sculpture,renderer,aspect);
        return;
      }
      const whiteOpacity=1-smooth((t-9.5)/1.85);
      white.transparent=true;white.opacity=whiteOpacity;white.depthWrite=whiteOpacity===1;
      front.material.transparent=true;front.material.opacity=whiteOpacity;front.material.depthWrite=whiteOpacity===1;
      camera.aspect=aspect;
      if(previousCamera) {
        // Continue the preceding shot exactly: no refit, zoom or camera blend.
        camera.copy(previousCamera);
        if(camera.aspect!==aspect) {
          camera.aspect=aspect;
          camera.updateProjectionMatrix();
        }
      } else camera.updateProjectionMatrix();
      assemblyRotation.setFromEuler(new THREE.Euler(pointer.y*.18,pointer.x*.30,0));
      const reachX=Math.min(3.8,1.15+aspect*1.48);
      starts[0][0]=cubeCenter.x-reachX;
      starts[2][0]=cubeCenter.x+reachX;
      starts[1][1]=4.83;
      const gather=[smooth((t-3.12)/2.74),smooth((t-6.02)/1.49),smooth((t-3.43)/2.74)];
      const arrival=smooth((t-.81)/1.94);
      uniforms.arrival.value=arrival;
      uniforms.aspect.value=aspect;
      uniforms.frontActive.value=smooth((t-8.35)/1.15);
      if(t<9.6)bedrooms.render(renderer,aspect,pointer);
      if(t>=6){
        const size=renderer.getDrawingBufferSize(new THREE.Vector2());
        if(!previewReady||chairView.width!==size.x||chairView.height!==size.y){
          chairView.setSize(size.x,size.y);
          if(!previewReady)ensureSeated().begin(sculpture,camera);
          seatedRoom.render(7.5,sculpture,renderer,aspect,0,0,chairView);
          previewReady=true;
        }
      }
      scene.background.setRGB(0,0,0);
      panes.forEach((mesh,i)=>{
        mesh.visible=t>1;
        mesh.position.fromArray(offscreen[i]).lerp(new THREE.Vector3(...starts[i]),arrival).lerp(new THREE.Vector3(...ends[i]),gather[i]);
        mesh.position.z+=.43*Math.sin(Math.PI*gather[i]);
        mesh.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
        const direction=baseDirections[i].clone();
        direction.z=.41*(1-gather[i]);
        direction.normalize().applyQuaternion(assemblyRotation);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
        mesh.updateMatrixWorld(true);
        inversePanes[i].copy(mesh.matrixWorld).invert();
      });
      const rise=smooth((t-7.5)/2);
      const sinRise=Math.sin(Math.PI*rise);
      front.visible=t>7.5;
      front.position.set(-.15,THREE.MathUtils.lerp(1.74,2.706,rise),.557+.44*sinRise);
      front.scale.setScalar(smooth((t-7.5)/1.32));
      front.rotation.set(THREE.MathUtils.lerp(Math.PI/2,0,rise),0,0);
      front.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
      front.quaternion.premultiply(assemblyRotation);

      front.updateMatrixWorld(true);
      if(front.visible)greenInverse.copy(front.matrixWorld).invert();
      const restore=sculpture&&t>.3&&t<8.86?pullPanes(sculpture,t,aspect):null;
      const parent=sculpture?.parent;
      const visible=sculpture?.visible;
      if(sculpture){scene.add(sculpture);sculpture.visible=true;}
      renderer.setRenderTarget(null);renderer.setClearColor(0x000000,1);
      if(t<1)renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera);

      if(sculpture){parent?.add(sculpture);sculpture.visible=visible;}
      restore?.();
    }
  };
}
