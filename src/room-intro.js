import {createSeatedRoom} from './seated-room.js?v=20261213-memory-5';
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
  const loader=new THREE.TextureLoader();
  const rooms=['left','top','right'].map(side=>{
    const texture=loader.load(new URL('../assets/bedroom-'+side+'.png',import.meta.url).href);
    texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  });
  const chairView=new THREE.WebGLRenderTarget(1,1,{samples:4});
  const inversePanes=baseDirections.map(()=>new THREE.Matrix4());
  const uniforms={
    bedrooms:{value:rooms},chairView:{value:chairView.texture},inversePanes:{value:inversePanes},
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
      vec3 photo(sampler2D tex,vec2 center,float anchor){
        vec2 scale=vec2(aspect/(16./9.),1.);
        vec2 uv=(st-center)*scale+vec2(anchor,.5);
        vec2 edge=min(uv,1.-uv);
        return texture2D(tex,uv).rgb*smoothstep(0.,.04,min(edge.x,edge.y));
      }
      void main(){
        vec3 weights=vec3(beam(inversePanes[0]),beam(inversePanes[1]),beam(inversePanes[2]));
        float narrow=1.-smoothstep(.65,1.45,aspect);
        vec3 c=photo(bedrooms[0],vec2(.22,.50+.13*narrow),.40)*weights.x
              +photo(bedrooms[1],vec2(.50,1.04),.50)*weights.y
              +photo(bedrooms[2],vec2(.78,.50-.27*narrow),.98-.23*min(1.,aspect/1.778))*weights.z;
        c*=arrival/max(1.,weights.x+weights.y+weights.z);
        float mask=frontActive*beam(greenInverse);
        gl_FragColor=vec4(mix(c,texture2D(chairView,st).rgb,mask),1.);
        #include <tonemapping_fragment>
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
    begin(sourceCamera,sourceScene){
      transitionTexture?.dispose();
      transitionTexture=undefined;
      previousCamera=sourceCamera.clone();previewReady=false;seatingStarted=false;
      if(sourceScene){
        const size=renderer.getDrawingBufferSize(new THREE.Vector2());
        transitionTexture=new THREE.WebGLRenderTarget(size.x,size.y,{samples:4});
        renderer.setRenderTarget(transitionTexture);
        renderer.render(sourceScene,sourceCamera);
        renderer.setRenderTarget(null);
        dissolveMaterial.map=transitionTexture.texture;
        dissolveMaterial.needsUpdate=true;
      }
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
          transitionTexture?.dispose();
          const size=renderer.getDrawingBufferSize(new THREE.Vector2());
          transitionTexture=new THREE.WebGLRenderTarget(size.x,size.y,{samples:4});
          const parent=sculpture.parent;
          scene.add(sculpture);
          renderer.setRenderTarget(transitionTexture);
          renderer.render(scene,camera);
          renderer.setRenderTarget(null);
          parent?.add(sculpture);
          dissolveMaterial.map=transitionTexture.texture;dissolveMaterial.needsUpdate=true;
          if(!previewReady)ensureSeated().begin(sculpture,camera);
          seatingStarted=true;
        }
        seatedRoom.render(Math.max(0,t-11.5),sculpture,renderer,aspect);
        const opacity=1-smooth((t-11.5)/1.8);
        if(opacity>0){dissolveMaterial.opacity=opacity;renderer.autoClear=false;renderer.render(dissolveScene,dissolveCamera);renderer.autoClear=true;}
        else if(transitionTexture){transitionTexture.dispose();transitionTexture=undefined;dissolveMaterial.map=null;}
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
      const gather=smooth((t-4)/3.5);
      const arrival=smooth((t-1)/2);
      uniforms.arrival.value=arrival;
      uniforms.aspect.value=aspect;
      uniforms.frontActive.value=t>=7.5?1:0;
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
        mesh.position.fromArray(offscreen[i]).lerp(new THREE.Vector3(...starts[i]),arrival).lerp(new THREE.Vector3(...ends[i]),gather);
        mesh.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
        const direction=baseDirections[i].clone().applyQuaternion(assemblyRotation);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
        mesh.updateMatrixWorld(true);
        inversePanes[i].copy(mesh.matrixWorld).invert();
      });
      const rise=smooth((t-7.5)/2);
      front.visible=t>=7.5;
      front.position.set(-.15,THREE.MathUtils.lerp(-2,2.706,rise),.557);
      // The pane keeps its dimensions: only its light grows across the room.
      front.scale.setScalar(1);
      front.rotation.set(THREE.MathUtils.lerp(Math.PI/2,0,rise),0,0);
      front.position.sub(cubeCenter).applyQuaternion(assemblyRotation).add(cubeCenter);
      front.quaternion.premultiply(assemblyRotation);

      front.updateMatrixWorld(true);
      greenInverse.copy(front.matrixWorld).invert();
      const parent=sculpture?.parent;
      const visible=sculpture?.visible;
      if(sculpture){scene.add(sculpture);sculpture.visible=true;}
      renderer.setRenderTarget(null);renderer.setClearColor(0x000000,1);
      renderer.render(scene,camera);

      if(sculpture){parent?.add(sculpture);sculpture.visible=visible;}
      if(transitionTexture){
        dissolveMaterial.opacity=1-smooth(t/.85);
        renderer.autoClear=false;
        renderer.render(dissolveScene,dissolveCamera);
        renderer.autoClear=true;
        if(t>=.85){
          transitionTexture.dispose();transitionTexture=undefined;dissolveMaterial.map=null;
        }
      }
    }
  };
}
