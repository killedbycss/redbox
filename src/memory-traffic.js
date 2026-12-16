import {plume} from './memory-plume.js?v=product-3';
import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';
import {lighting} from './memory-motion.js?v=product-3';

// Moving actors share the station's reference camera, with a second depth
// buffer so their wheels and legs can extend onto the snow in the foreground.
export function traffic(station){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2600);
  camera.position.z=1600;
  lighting({scene});
  // Soft skylight and cool diffuse bounce from the snow.
  const sky=scene.children.find(o=>o.isHemisphereLight);
  sky.groundColor.setHex(0x9baed2);sky.color.setHex(0xc9e0ff);sky.intensity=1.21;
  const key=scene.children.find(o=>o.isDirectionalLight);
  key.position.set(5,6,2);key.intensity=3.3;key.color.setHex(0xfff1d5);
  // Paint and glass reflect the bright sky and the darker station facade.
  function enamel(color,gloss=.38,windowPane=false){
    const mat=new T.MeshStandardMaterial({color,roughness:.33,metalness:.22});
    mat.onBeforeCompile=s=>{
      s.uniforms.gloss={value:gloss};
      s.uniforms.streetMap={value:station};
      s.uniforms.pane={value:windowPane};
      s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rest=position;');
      s.fragmentShader='varying vec3 rest;uniform float gloss;uniform sampler2D streetMap;uniform bool pane;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 bodyCoord=vec2(rest.x+.48*rest.z,rest.y+.41*rest.z);
          vec2 tile=abs(mod(.039*bodyCoord,2.)-1.);
          vec3 patina=texture2D(streetMap,vec2(.025,.006)+tile*vec2(.19,.075)).rgb;
          float wear=dot(patina,vec3(.27,.55,.18));
          float grime=1.-smoothstep(4.,20.,rest.y+3.*wear);
          diffuseColor.rgb*=clamp(.41+.9*wear,.52,1.31)*(1.-.49*grime);
          diffuseColor.rgb+=vec3(.12,.10,.073)*grime*smoothstep(.67,.92,wear);
        `)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 R=reflect(vec3(0.,0.,-1.),normal);
          vec2 facade=vec2(.25,.638)+vec2(.19,.21)*R.xy;
          facade+=bodyCoord*vec2(.0023,.0052);
          facade.x+=.11*sin(vViewPosition.x*.004);
          vec3 reflection=texture2D(streetMap,clamp(facade,vec2(.005,.45),vec2(.94,.99))).rgb;
          float sky=smoothstep(.04,.46,R.y);
          float glint=pow(max(0.,dot(R,normalize(vec3(.23,.56,-.74)))),14.);
          float edge=pow(1.-abs(normal.z),3.);
          totalEmissiveRadiance+=gloss*vec3(.68,.83,1.)*(.09*sky+.15*edge+.65*glint);
          totalEmissiveRadiance+=reflection*gloss*(pane?.94:.12+.30*sky);
        `);
    };
    return mat;
  }
  const green=enamel(0x31603d),wine=enamel(0x65262a),blue=enamel(0x263239);
  const lacquer=enamel(0xa33229,.15),cab=enamel(0x694e41,.18);
  const wood=enamel(0xa4714a,.025);
  const canvasBag=new T.MeshStandardMaterial({color:0x988269});
  const leather=new T.MeshStandardMaterial({color:0x432c24});
  const skin=new T.MeshStandardMaterial({color:0xb79374});
  const coatGreen=new T.MeshStandardMaterial({color:0x414534});
  const chalk=new T.MeshStandardMaterial({color:0xf2dbad});
  const body=new T.MeshStandardMaterial({color:0x413937});
  const slate=new T.MeshStandardMaterial({color:0x282626});
  const iron=new T.MeshStandardMaterial({color:0x17171a});
  const glass=enamel(0x1b2328,.21,true);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(9,14,25,.98)');g.addColorStop(.46,'rgba(16,25,44,.69)');g.addColorStop(1,'rgba(26,43,71,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
  function group(parent=scene){
    const n=new T.Group();parent.add(n);return n;
  }
  function part(parent,geometry,material,x,y,z){
    const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o;
  }
  const box=(p,m,x,y,z,w,h,d,r=0)=>part(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  function oval(p,m,x,y,z,a,b,c){
    const mesh=part(p,new T.SphereGeometry(1,14,10),m,x,y,z);mesh.scale.set(a,b,c);return mesh;
  }
  function shadow(p,w,h){
    const contact=part(p,new T.PlaneGeometry(w,h),shade,0,-2,-1);
    contact.rotation.x=-.16;
    return contact;
  }
  // Batch rigid details; articulations remain independent.
  function weld(root){
    const batches=new Map();
    for(const n of [...root.children]){
      if(!n.isMesh||n.material===shade)continue;
      n.updateMatrix();
      const list=batches.get(n.material)??[];
      list.push((n.geometry.index?n.geometry.toNonIndexed():n.geometry).applyMatrix4(n.matrix));
      batches.set(n.material,list);root.remove(n);
    }
    for(const [mat,geos] of batches)part(root,mergeGeometries(geos),mat,0,0,0);
    return root;
  }
  const nickelRoof=new T.MeshStandardMaterial({color:0xb7bfca});
  function carriage(street){
    const car=group();
    box(car,street?chalk:cab,0,17,0,94,28,22,4);
    box(car,street?lacquer:cab,0,10,0,94.4,11,22.55,1.6);
    box(car,slate,0,4,0,89,4,19,1);
    box(car,slate,0,30,0,96,3,23,1.4);
    box(car,nickelRoof,0,31.7,0,95,1.2,22,.54);
    for(let i=-4;i<=4;i++){
      box(car,glass,i*10,21,11.2,8,11,1, .45);
      box(car,street?chalk:body,i*10,23,12,8,.7,1);
      box(car,street?chalk:slate,i*10,15.4,12,8.7,.56,1);
      box(car,slate,i*10,27.1,12,8.5,.56,1);
      if(street){
        box(car,chalk,i*10,21,12,.5,11,.5);
        if(i%3!==0){
          oval(car,iron,i*10+1.7,20,11.83,1.3,1.6,.5);
          oval(car,slate,i*10+1.5,17,11.82,2.1,1.4,.5);
        }
      }
    }
    for(const x of [-30,30]){
      oval(car,iron,x,3,7,4,4,4);
      if(street)box(car,slate,x,13,11.5,10,20,.8);
    }
    for(const s of [-1,1]){
      box(car,iron,s*31,4,8,18,3.1,4,1);
      box(car,body,s*30,31.8,0,11,2.7,10,1);
      oval(car,slate,s*30,3,10,2.6,2.6,1);
      box(car,body,s*30,1,11,11,.8,3);
    }
    if(street){
      // Snow collects on the ledges above the dark windows.
      box(car,nickelRoof,0,28.8,11.9,94,.54,1.6,.2);
      for(let i=-4;i<=4;i++){
        box(car,body,i*10,27.6,11.8,9.1,.5,1);
        box(car,chalk,i*10,5.6,11.85,9.2,.42,.55);
        for(let j=-1;j<=1;j++)oval(car,nickelRoof,i*10+j*3,32.27,6,3,.36+.29*Math.cos(i*3+j),4.4);
      }
      shadow(car,135,17);
      shadow(car,100,7);
      for(const s of [-1,1]){
        box(car,iron,s*30,15,12.1,9,19,1);
        for(const j of [-1,1]){
          box(car,glass,s*30+j*2.2,20,12.8,3.4,9,1);
          box(car,body,s*30+j*2.2,10,12.8,3.4,7,1);
          box(car,chalk,s*30+j*5.2,13,13,.48,17,1);
        }
      }
      for(const s of [-1,1]){
        box(car,chalk,0,5,s*11.3,92,1.62,1);
        box(car,chalk,0,28,s*11,94,1.25,1);
        for(const x of [-40,-20,-10,0,10,20,40])box(car,lacquer,x,10,s*11,8,8,1,.4);
        box(car,glass,s*47,21,0,1,10,16);
        oval(car,chalk,s*47,10,0,1.6,2,2);
      }
      for(const sign of [-1,1])for(const top of [-1,1])
        box(car,slate,sign*5,41+top*4,0,14,.55,1).rotation.z=-sign*top*.7;
      box(car,slate,0,49,0,20,1,2);
    }
    return weld(car);
  }
  const passenger=carriage(false);
  // Cars enter through the station portal at full scale.
  const portal={value:0};
  for(const mesh of passenger.children){
    mesh.material=mesh.material.clone();
    mesh.material.onBeforeCompile=s=>{
      s.uniforms.portal=portal;
      s.vertexShader='varying float screenX;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n screenX=(modelMatrix*vec4(position,1.)).x;');
      s.fragmentShader='varying float screenX;uniform float portal;\n'+s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n if(screenX<portal)discard;diffuseColor.rgb*=.48+.64*smoothstep(portal,portal+155.,screenX);diffuseColor.rgb+=vec3(.018,.024,.032);');
    };
  }
  const trains=Array.from({length:2},()=>Array.from({length:4},()=>{const car=passenger.clone();scene.add(car);return car;}));
  scene.remove(passenger);
  const tram=carriage(true);
  const secondTram=carriage(true);
  const nickel=new T.MeshStandardMaterial({color:0xa5977b,roughness:.26,metalness:.34});
  const windowMaterial=enamel(0x192329,.27,true);
  const glassEdge=new T.MeshStandardMaterial({color:0x887c69,metalness:.46,roughness:.27});
  const windscreen=new T.MeshStandardMaterial({color:0x7c9fb3,opacity:.29,transparent:true,depthWrite:false});
  const trimRoof=new T.MeshStandardMaterial({color:0x473833,roughness:.54});
  const tires=new T.MeshStandardMaterial({color:0x202023,roughness:1});
  const frost=new T.MeshStandardMaterial({color:0xbab9b3,roughness:.89});
  const lamp=new T.MeshStandardMaterial({color:0xede5cc,roughness:.18,metalness:.48,emissive:0x272117});
  function automobile(paint,style){
    const car=group(),wheels=[];
    const truck=style===1,open=style===0;
    const base=shadow(car,158,35);
    // The sun stays on the right for traffic in both directions.
    base.position.set(truck?22:-22,-1,-6);
    shadow(car,127,19).position.set(0,-1,0);
    box(car,slate,0,10,0,92,4,33,1.6);
    box(car,paint,-16,19,0,53,17,32,4.6);
    box(car,paint,25,21,0,36,21,24,6.2);
    box(car,nickel,26,31.5,0,36,.62,.92,.26);
    oval(car,nickel,41,32.2,0,1.25,1.35,1.25);
    box(car,nickel,-4,12,0,82,1.3,35,.55);
    box(car,iron,-2,9,0,43,1,42,.45);
    box(car,nickel,43,20,0,3,22,24,1.45);
    box(car,iron,44.4,20,0,1,20,21);
    for(let j=-8;j<=8;j++)box(car,slate,45,20,1.16*j,.65,19,.42);
    box(car,nickel,46,9,0,2.3,2,41,.8);
    for(const side of [-1,1]){
      const z=side*16;
      box(car,nickel,24,29,side*11.2,32,.42,1);
      for(let i=0;i<5;i++)box(car,body,13+i*.95,21,side*12.2,.42,8,.35);
      for(const x of [-16,6])box(car,iron,x,20,z,.34,13,.35);
      for(let j=0;j<7;j++)box(car,slate,30+j*1.18,22,side*12.1,.55,9,.4);
      oval(car,nickel,37,24,z,4,4,4);
      oval(car,lamp,39,24,z,2.7,3.5,3.5);
      part(car,new T.TorusGeometry(3.58,.44,8,24),nickel,39,24,z).rotation.y=Math.PI/2;
      oval(car,nickel,40.5,25,z,1.1,1.7,2.3);
      box(car,slate,-5,24,z,.45,6,.45);
      box(car,nickel,-9,24,z,3.5,.6,.6);
      box(car,paint,-6,12,z,35,1.7,6,.7);
      for(const x of [-31,30]){
        shadow(car,34,7).position.set(x,-.35,z);
        shadow(car,18,3).position.set(x,-.17,z);
        const wheel=group(car);wheel.position.set(x,11,z);wheels.push(wheel);
        part(wheel,new T.TorusGeometry(8.85,2.16,14,48),tires,0,0,0);
        part(wheel,new T.TorusGeometry(7.4,.95,8,36),nickel,0,0,.5*side);
        for(let i=0;i<8;i++)box(wheel,body,0,0,0,15,.62,1).rotation.z=i*Math.PI/8;
        oval(wheel,nickel,0,0,side,2.8,2.8,1.9);
        oval(wheel,iron,0,0,2.7*side,1.46,1.46,.81);
        part(wheel,new T.TorusGeometry(9.6,.26,6,32),slate,0,0,side*2);
        for(let i=0;i<32;i++){
          const angle=i*Math.PI/16;
          const tooth=box(wheel,Math.sin(i*39+x)>.44?frost:slate,
            10.67*Math.cos(angle),10.67*Math.sin(angle),side*.74,.67,1.16,1.75);
          tooth.rotation.z=angle;
        }
        for(let i=0;i<6;i++)oval(wheel,nickel,Math.cos(i*1.047)*2,Math.sin(i*1.047)*2,side*2.48,.3,.3,.35);
        weld(wheel);
        const arch=new T.TorusGeometry(13,1.05,8,30,Math.PI).scale(1,1,4.1);
        part(car,arch,paint,x,11,z);
      }
      box(car,nickel,-10,26,z,42,.8,1.15,.3);
      box(car,slate,6,20,z, .45,12,.63);
      box(car,slate,-17,20,z,.46,12,.63);
      for(const i of [-1,1])box(car,nickel,-7+i*10,24,z,3.2,.75,1.5,.32);
      if(!open){
        for(const j of [-36,-19,1,10])box(car,paint,j,34,z*.91,1.45,17,1.65);
        for(const j of [-27,-9,5])box(car,windowMaterial,j,34,z*.9,j===5?8:16,13,.6);
      }
      box(car,paint,10,34,z*.89,1.2,17,1.1).rotation.z=.11;
      box(car,slate,9,42,0,1.4,1.2,30);
    }
    box(car,open?windscreen:windowMaterial,10,35,0,.7,12,27).rotation.z=.11;
    box(car,glassEdge,9.3,41.5,0,1,.68,29);
    box(car,glassEdge,10.7,29.5,0,1,.7,29);
    if(open){
      for(const side of [-1,1]){
        const caseZ=side*18.6;
        box(car,wood,-5,14,caseZ,19,9,5,2.4);
        for(const x of [-11,1]){
          box(car,leather,x,14,caseZ,1,9.3,5.4,.45);
          box(car,nickel,x,14,caseZ+side*2.8,1.5,1.5,.3);
        }
      }
      box(car,slate,-30,29,0,21,6,32,2.7);
      for(let i=0;i<6;i++)box(car,body,-38+i*3,31.45,0,3.35,2,30,.91);
      box(car,slate,-14,30,0,5,12,26,2.35).rotation.z=.24;
      part(car,new T.TorusGeometry(5.5,.6,8,24),iron,5,31,4).rotation.y=1.12;
      oval(car,body,-4,29,5,6,9,6);
      oval(car,skin,-2,38,5,4.6,5,4);
      oval(car,skin,2.2,38,5,1.1,1.25,1.1);
      oval(car,slate,-4,34,5,6,1.7,5.8);
      oval(car,slate,-2,41,5,5.5,2.8,4.7);
      box(car,iron,2,41,5,5,.7,7);
      for(const sign of [-1,1])oval(car,body,2,31,5+sign*5,6,1.9,1.7).rotation.z=-.22;
    }else{
      box(car,truck?trimRoof:paint,-14,43,0,54,4,34,1.8);
      box(car,slate,-14,44.5,0,52,2,32,.88);
      if(truck){
        box(car,wood,-22,33,0,40,19,33,3);
        for(let j=0;j<11;j++){
          const load=box(car,j%3?wood:canvasBag,-36+j%4*10,48+Math.floor(j/4)*5,(j%2-.5)*10,11,6,14,1);
          load.rotation.z=.18*Math.sin(j*14);
          load.rotation.y=.24*Math.sin(j*37);
          box(car,slate,load.position.x,load.position.y,load.position.z,.71,6.2,14.3).rotation.z=load.rotation.z;
        }
        for(const x of [-32,-13])box(car,slate,x,51,0,.74,20,29);
      }
    }
    const powder=plume(true,style*4.6);
    powder.position.set(-32,2,14);
    powder.scale.set(32,59,1);powder.rotation.z=1.24;
    weld(car);car.add(powder);
    return {car,wheels,powder};
  }
  const cars=[automobile(green,0),automobile(cab,1),automobile(wine,2),automobile(blue,2)];
  const people=Array.from({length:8},(_,i)=>{
    const root=group(),coat=[coatGreen,slate,leather,body][i%4];
    shadow(root,36,8);
    oval(root,coat,0,28,0,5.3,3.2,5);
    oval(root,slate,0,30,0,4.5,1.8,4.6);
    if(i%3===1)box(root,iron,3,17,5,9,7,3,.7);
    part(root,new T.CylinderGeometry(3.7,5.5,18,9),coat,0,21,0);
    oval(root,skin,1,33,0,3.5,4,3);
    box(root,iron,0,37,0,8,3,7,1);
    box(root,iron,1,36,0,10,1,8);
    const joints=[];
    for(const s of [-1,1]){
      const hip=group(root),arm=group(root);
      hip.position.set(0,15,s*2);arm.position.set(0,29,s*4);
      box(hip,iron,0,-7,0,2.7,14,2.6,1);box(hip,iron,1,-14,0,5,2,3,1);
      oval(arm,coat,0,-7,0,1.6,8,1.9);joints.push([hip,arm,s]);
    }
    return {root:weld(root),joints};
  });
  const dog=group(),torso=group(dog),legs=[];
  shadow(dog,83,13);
  oval(torso,canvasBag,-2,0,0,19,7,6);
  oval(torso,canvasBag,13,4,0,6,10,5).rotation.z=-.58;
  oval(torso,canvasBag,18,11,0,6,5,5);
  oval(torso,canvasBag,23,10,0,5,2.7,3);
  oval(torso,iron,20,12,4.55,.92,.92,.55);
  oval(torso,iron,27,11,0,1.5,1.5,2);
  oval(torso,slate,15,12,4,3.4,4.5,1.5).rotation.z=-.6;
  const tail=group(torso);tail.position.x=-18;
  oval(tail,canvasBag,-7,1,0,9,1.7,1.8);
  for(const s of [-1,1])for(const side of [-1,1]){
    const joint=group(torso);joint.position.set(s*12,0,side*4);
    const knee=group(joint);knee.position.y=-9;
    const coat=side>0?canvasBag:leather;
    oval(joint,coat,0,-4,0,3.25,6.5,2);
    oval(knee,coat,0,-4.4,0,1.7,5.8,1.6);
    oval(knee,coat,1.4,-9,0,3,1.4,1.4);
    legs.push({joint,knee,s,side});
  }
  weld(torso);
  // Poles support both contact wires and give the square a receding edge.
  const poles=Array.from({length:7},()=>{
    const root=group();
    part(root,new T.CylinderGeometry(.55,1,95,10),body,0,47,0);
    for(const [y,w,r] of [[6,12,2.4],[13,2,2],[78,1,1.6],[95,2,1.5]])
      part(root,new T.CylinderGeometry(r*.8,r,w,12),slate,0,y,0);
    for(const side of [-1,1]){
      box(root,slate,side*6,88,0,13,.7,.7);
      box(root,slate,side*5,84,0,13,.57,.61).rotation.z=side*.66;
      oval(root,chalk,12*side,92,0,3.8,4.6,3.8);
    }
    return weld(root);
  });
  const wires=[0,1].map(()=>part(scene,new T.BoxGeometry(1,1,1),body,0,0,0));
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4,colorSpace:T.SRGBColorSpace});
  const clear=new T.Color();
  // Arc-length tables depend only on the layout, not on the animation clock.
  const lanes=[
    [[895,320],[1108,278],[1456,174],[1750,66],[2135,-116]],
    [[895,471],[1111,444],[1650,362],[2215,317],[2900,321]]
  ];
  const paths=[false,true].map(portrait=>lanes.map(lane=>{
    const curve=new T.CatmullRomCurve3(lane.map(([x,y])=>portrait?new T.Vector3((x-680)/2.04,y/1.076,0):new T.Vector3(x,y,0)));
    return {curve,length:curve.getLength()};
  }));
  const trainPoint=new T.Vector3(),trainTangent=new T.Vector3();
  let previousWidth,previousHeight;
  return {target,render(renderer,size,t,portrait){
    target.setSize(size.x,size.y);
    const w=portrait?756:2688,h=portrait?1344:1512;
    const aspect=size.x/size.y,vh=Math.min(h,w/aspect),vw=vh*aspect;
    const left=(w-vw)*.5,top=(h-vh)*(portrait?.48:.64);
    if(vw!==previousWidth||vh!==previousHeight){
      camera.left=0;camera.right=vw;camera.top=vh;camera.bottom=0;camera.updateProjectionMatrix();
      previousWidth=vw;previousHeight=vh;
    }
    const streetY=vh-.869*((portrait?822:917)-top);
    const place=(o,x,y,z,scale)=>{
      o.position.set(x-left,vh-.869*(y-top),z);o.scale.setScalar(scale);
    };
    portal.value=(portrait?210:1108)-left;
    trains.forEach((train,i)=>{
      const {curve,length}=paths[portrait?1:0][i];
      const scale=portrait?.755:1.53;
      train.forEach((car,j)=>{
        const distance=(i===0?t*.158:1.19-t*.144)-j*99*scale/length;
        car.visible=distance>=0&&distance<=1;
        if(!car.visible)return;
        const v=curve.getPointAt(distance,trainPoint),d=curve.getTangentAt(distance,trainTangent);
        place(car,v.x,v.y,5,scale);
        car.rotation.z=-Math.atan2(.869*d.y,d.x);
      });
    });
    // Perspective spacing on the square: distant traffic is smaller and slower.
    const unit=Math.min(vh,vw*1.42);
    const road=(object,u,level,depth,scale,angle)=>{
      object.position.set(u*vw,streetY-level*unit,depth);
      object.rotation.set(.15,angle,0,'XYZ');
      object.scale.setScalar(scale*unit);
    };
    poles.forEach((pole,i)=>{
      const u=i*.196-.095;
      road(pole,u,.046,37,.00182,.12);
    });
    const routes=[[tram,1.13-t*.117,.108,114,.0051,.19],[secondTram,-.22+t*.087,.058,58,.0041,-.14]];
    routes.forEach(([object,u,level,z,scale,yaw],i)=>{
      road(object,u,level,z,scale,yaw);
      wires[i].position.set(vw/2,streetY+(scale*48.6-level)*unit,z-5);
      wires[i].scale.set(vw,Math.max(.88,.0014*unit),1);
    });
    people.forEach(({root,joints},i)=>{
      const sign=i%3===1?-1:1,phase=t*(5.3+.3*(i%3))+i*2;
      const u=(i*.219+sign*t*.038+1.21)%1.24-.12;
      const level=.022+i%4*.007;
      road(root,u,level,25+i,.00258+i%4*.00012,.16);
      root.scale.x*=sign;
      root.position.y+=unit*.0017*Math.cos(2*phase);
      for(const [hip,arm,s] of joints){
        hip.rotation.z=s*.48*Math.sin(phase);
        arm.rotation.z=-hip.rotation.z*.74;
      }
    });
    cars.forEach(({car,wheels,powder},i)=>{
      powder.material.uniforms.clock.value=t*2.4;
      const [from,speed,level,scale,yaw]=[
        [-.75,.30,.222,.00685,-.35],
        [1.62,-.23,.155,.0048,-.23],
        [.34,-.23,.155,.0048,-.23],
        [-2.15,.30,.222,.00685,-.35]
      ][i];
      const u=from+t*speed;
      const bend=.046*Math.sin(2.4*u-.39);
      const drift=level>.2?bend*.28:0;
      road(car,u,level+drift,195+level*1240,scale*(1+drift*3),yaw+.092*Math.sin(2*u));
      car.rotation.x=.203;
      car.scale.x*=Math.sign(speed);
      car.position.y+=unit*.0011*Math.sin(11*t);
      for(const wheel of wheels)wheel.rotation.z=-t*Math.abs(speed)*vw/(scale*unit*11);
    });
    const phase=t*10.8,scale=Math.min(vw*.00275,vh*.0026);
    dog.position.set(vw*((t-2.32)*.239-.21),streetY-.27*unit,880);dog.scale.setScalar(scale);
    torso.position.y=17+2.1*Math.cos(2*phase);
    torso.rotation.z=.085*Math.sin(phase);
    tail.rotation.z=-.33+.24*Math.sin(phase);
    for(const {joint,knee,s,side} of legs){
      const stride=phase+side*.47;
      joint.rotation.z=s*.91*Math.cos(stride);
      knee.rotation.z=s*.72*Math.max(0,Math.sin(stride));
    }
    renderer.getClearColor(clear);const alpha=renderer.getClearAlpha();
    renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setClearColor(clear,alpha);
  }};
}
