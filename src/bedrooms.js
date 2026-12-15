import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

function bedroom(state){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.1,50);
  scene.background=new T.Color(0x787878);
  const clay=new T.MeshStandardMaterial({color:0xbababa,roughness:.91});
  const paper=new T.MeshStandardMaterial({color:0xe2e2e2});
  const dark=new T.MeshStandardMaterial({color:0x474747});
  const sky=new T.MeshBasicMaterial({color:state===2?0x646464:0xffffff});
  scene.add(new T.HemisphereLight(0xffffff,0x777777,state===2?.84:1.22));
  const sun=new T.DirectionalLight(0xffffff,state===0?2.6:1.85);
  sun.position.set(5,5,2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.006;sun.shadow.radius=3;sun.shadow.bias=-.00025;scene.add(sun);
  function mesh(g,x,y,z,m=clay){
    const n=new T.Mesh(g,m);n.position.set(x,y,z);scene.add(n);
    n.receiveShadow=true;n.castShadow=m!==sky;return n;
  }
  const box=(x,y,z,w,h,d,m,r)=>mesh(r?new RoundedBoxGeometry(w,h,d,4,r):new T.BoxGeometry(w,h,d),x,y,z,m);
  function rod(x,y,z,r,h,m){return mesh(new T.CylinderGeometry(r,r,h,24),x,y,z,m);}
  function orb(x,y,z,w,h,d,m){
    const n=mesh(new T.SphereGeometry(1,32,20),x,y,z,m);n.scale.set(w,h,d);return n;
  }
  box(0,2,-1.65,13,9,.12);box(0,-.07,0,13,.14,12);
  box(0,.12,-1.56,13,.2,.08,paper);
  // Recessed window and sill.
  box(2.52,2.5,-.51,1.46,3,.08,sky).rotation.y=-.56;
  for(const s of [-1,0,1])box(2.52+s*.6,2.5,-.45+s*.38,.055,3,.09,paper);
  for(const y of [1,3.96])box(2.48,y,-.37,1.6,.1,.4,paper).rotation.y=-.56;
  for(let j=0;j<9;j++)rod(3.05+j*.067,2,-.11+.051*Math.sin(j*2),.066,4);
  for(let j=0;j<3;j++)box(2.03+j*.44,2.46,-.54+j*.29,.036,2.90,.044,paper);
  box(2.48,2.85,-.30,1.43,.05,.09,paper).rotation.y=-.56;
  box(0,.59,-.38,4.56,.23,2.04);
  box(0,.84,-.38,4.48,.39,2.02,paper,.17);
  for(const s of [-1,1]){
    const x=s*2.29,top=s>0?2.01:1.72;
    for(const z of [-1.36,.62]){
      rod(x,top/2,z,.042,top);for(const y of [.05,top-.25])rod(x,y,z,.065,.05);
    }
    for(let i=1;i<9;i++)rod(x,1.08,-1.36+i*.22,.016,top-.71);
    for(const y of [top,top-.25])rod(x,y,-.37,.038,2.04).rotation.x=Math.PI/2;
  }
  const blanket=new T.PlaneGeometry(3.51,2.75,116,96);
  blanket.rotateX(-Math.PI/2);
  const pos=blanket.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)+.30;
    const fold=state===0?.48*Math.max(z,0):0;
    const ripple=Math.sin(x*3+z*4)+.46*Math.sin(z*7-x);
    const crease=(state===1?.014:.046)*(Math.sin(8*x+3*z+ripple)+.5*Math.cos(15*z-6*x+ripple)+.34*Math.sin(22*x+17*z));
    const rumple=state===2?.19*Math.exp(-3*((x-.76)**2+z*z))*Math.sin(15*Math.atan2(z,x-.76))*Math.min(1,Math.hypot(z,x-.76)*4):0;
    const lip=Math.max(0,z-1.02);
    const ridge=Math.exp(-65*(x-1.42+.12*Math.sin(3*z))**2);
    const height=rumple+crease+.13*ridge-lip+.023*Math.sin(19*x+8*z);
    pos.setXYZ(i,x-fold,height,Math.min(z,1.02)+.084*Math.sin(Math.min(lip*16,1.57))+.033*Math.sin(14*x)*lip);
  }
  blanket.computeVertexNormals();
  const cloth=paper.clone();cloth.side=T.DoubleSide;
  mesh(blanket,-.53,1.185,-.36,cloth);
  // Stuffed pillow with a pinched seam, rumpled near the corners.
  const cushion=new T.SphereGeometry(1,52,32);
  const v=cushion.attributes.position;
  const puff=t=>Math.sign(t)*Math.pow(Math.abs(t),.56);
  for(let i=0;i<v.count;i++){
    const x=puff(v.getX(i)),y=v.getY(i),z=puff(v.getZ(i));
    const seam=.04*Math.exp(-150*y*y);
    const dent=.044*Math.sin(x*14+z*5)*Math.abs(z)**4;
    v.setXYZ(i,x*(.49+seam),.24*puff(y)+dent-.09*z,z*(.76+seam));
  }
  cushion.computeVertexNormals();
  mesh(cushion,1.64,1.27,-.42,paper).rotation.y=-.16;
  for(const x of [-1.78,1.78])for(const z of [1.21,2.32])box(x,.31,z,.075,.62,.075);
  for(let j=0;j<4;j++){
    const page=box(-.22+j*.085,.727+j*.006,2.21,.68,.005,.46,paper);
    page.rotation.y=.18*j;
  }
  box(0,.65,1.78,3.96,.13,1.53,clay,.04);
  function book(x,y,z,a){
    box(x,y,z,.54,.077,.39,paper,.014).rotation.y=a;
    for(const s of [-1,1])box(x,y+s*.043,z,.56,.012,.40,clay).rotation.y=a;
  }
  for(const x of [-1.34,1.37])for(let j=0;j<(state?5:3);j++)book(x,.764+j*.098,1.32,j*.052);
  rod(-.49,state===2?.84:.86,1.54,.117,.29).rotation.z=state===2?1.55:0;
  for(let j=0;j<6;j++)rod(-.56+j*.029,state===2?.74:1,state===2?1.69+j*.06:1.54,.012,.48,dark).rotation.z=state===2?1.45:j*.069-.19;
  rod(-.8,.842,1.99,.15,.25,paper);
  mesh(new T.TorusGeometry(.085,.023,10,32),-1,.85,1.99,paper);
  if(state===1){
    box(.38,.743,1.6,1.03,.044,.64,dark,.02);
    box(.38,1.09,1.91,1.03,.045,.71,clay,.022).rotation.x=1.37;
  }else for(let j=0;j<4;j++)book(.23+j*.17,.77+j*.044,1.76+j*.07,j*.74);
  if(state===0){
    for(let i=0;i<7;i++)rod(.05+i*.045,.732,1.94,.012,.36,dark).rotation.z=1.48+i*.095;
    box(-.18,.752,1.28,.62,.045,.41,paper,.015).rotation.y=.25;
  }
  if(state===2){
    for(let i=0;i<6;i++)book(-1.94+i*.26,1.28,Math.sin(i*3.9)*.53-.32,i*1.34);
    for(let i=0;i<5;i++){
      const x=.24+i*.27,z=2.19-.36*Math.sin(i*2.7);
      book(x,.792+.067*(i%2),z,i*.83);
    }
    for(let j=0;j<5;j++)orb(-1.91+j*.067,.81,1.82+.11*Math.cos(j*3),.09,.087,.086,paper);
    for(let i=0;i<4;i++)rod(2.04+i*.21,1.16,-.52+i*.13,.077,.22,paper);
  }
  // Project the original room onto the set from its reference viewpoint.
  // Pointer movement is seen through the live camera, not baked into the projection.
  const plate=new T.TextureLoader().load(new URL('../assets/bedroom-'+['left','top','right'][state]+'.png?v=21',import.meta.url).href);
  plate.colorSpace=T.SRGBColorSpace;
  plate.anisotropy=4;
  const projection=new T.Matrix4();
  scene.background=plate;
  scene.overrideMaterial=new T.ShaderMaterial({
    uniforms:{plate:{value:plate},projection:{value:projection}},
    vertexShader:`uniform mat4 projection; varying vec4 ref;
      void main(){ref=projection*modelMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D plate; varying vec4 ref;
      void main(){
        gl_FragColor=texture2D(plate,.5+.5*ref.xy/ref.w);
        #include <colorspace_fragment>
      }`
  });
  return {scene,camera,projection,plate};
}

export function createBedrooms(){
  const targets=[0,1,2].map(()=>new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace}));
  const sets=[],poses=[];
  return {textures:targets.map(t=>t.texture),render(renderer,aspect,pointer){
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    for(let i=0;i<3;i++){
      const {scene,camera,projection,plate}=sets[i]??=bedroom(i);
      const ratio=16/9;
      const width=Math.min(2048,Math.max(768,Math.ceil(size.x*.7),Math.ceil(size.y*.86)));
      const target=targets[i],x=Math.round(pointer.x*32),y=Math.round(pointer.y*32);
      const pose=[width,ratio,x,y,plate.version].join('/');
      if(poses[i]===pose)continue;
      const first=!poses[i];poses[i]=pose;
      target.setSize(width,Math.round(width/ratio));
      camera.aspect=ratio;camera.updateProjectionMatrix();
      camera.position.set(0,3.43,6.35);
      camera.lookAt(0,1.12,.32);
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      camera.position.x=x*.003;camera.position.y+=y*.002;
      camera.lookAt(0,1.12,.32);
      if(first)renderer.shadowMap.needsUpdate=true;
      renderer.setRenderTarget(target);renderer.render(scene,camera);
    }
    renderer.setRenderTarget(null);
  }};
}
