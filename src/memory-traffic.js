import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';
import {lighting} from './memory-motion.js';

// Moving actors share the station's reference camera, with a second depth
// buffer so their wheels and legs can extend onto the snow in the foreground.
export function traffic(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1,1,0,.1,2600);
  camera.position.z=1600;
  lighting({scene});
  const chalk=new T.MeshStandardMaterial({color:0xc5c3bc});
  const body=new T.MeshStandardMaterial({color:0x989797});
  const slate=new T.MeshStandardMaterial({color:0x73757a});
  const iron=new T.MeshStandardMaterial({color:0x595c63});
  const glass=new T.MeshStandardMaterial({color:0x6b7580});
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(43,48,64,.72)');g.addColorStop(1,'rgba(43,48,64,0)');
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
    return part(p,new T.PlaneGeometry(w,h),shade,0,0,-20);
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
  function carriage(street){
    const car=group();
    box(car,street?body:chalk,0,17,0,94,28,22,4);
    box(car,slate,0,4,0,89,4,19,1);
    box(car,chalk,0,31,0,96,3,23,1.4);
    for(let i=-4;i<=4;i++){
      box(car,glass,i*10,21,11.2,8,11,1, .45);
      box(car,body,i*10,23,12,8,.7,1);
    }
    for(const x of [-30,30]){
      oval(car,iron,x,3,7,4,4,4);
      if(street)box(car,slate,x,13,11.5,10,20,.8);
    }
    if(street){
      shadow(car,143,26);
      for(const s of [-1,1]){
        box(car,slate,0,9,s*11.3,92,.83,1);
        box(car,chalk,0,28,s*11,94,1.25,1);
        for(const x of [-40,-20,-10,0,10,20,40])box(car,body,x,9,s*11,7,6,1,.4);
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
  const trains=Array.from({length:2},()=>Array.from({length:4},()=>{const car=passenger.clone();scene.add(car);return car;}));
  scene.remove(passenger);
  const tram=carriage(true);
  const secondTram=carriage(true);
  const nickel=new T.MeshStandardMaterial({color:0xbebbb4,roughness:.48});
  const windowMaterial=new T.MeshStandardMaterial({color:0x78818a,roughness:.35});
  const tires=new T.MeshStandardMaterial({color:0x474749,roughness:1});
  const lamp=new T.MeshStandardMaterial({color:0xe7ddc6,emissive:0x5e5342});
  function automobile(paint,style){
    const car=group(),wheels=[];
    const truck=style===1,open=style===0;
    const base=shadow(car,155,39);
    base.position.set(-4,-3,-22);
    shadow(car,135,21).position.set(-5,-3,-19);
    box(car,slate,0,10,0,92,4,33,1.6);
    box(car,paint,-16,19,0,53,17,32,4.6);
    box(car,paint,25,21,0,36,21,24,5.2);
    box(car,nickel,43,20,0,3,22,24,1.45);
    box(car,iron,44.4,20,0,1,20,21);
    for(let j=-8;j<=8;j++)box(car,slate,45,20,1.16*j,.65,19,.42);
    box(car,nickel,46,9,0,2.3,2,41,.8);
    for(const side of [-1,1]){
      const z=side*16;
      for(let j=0;j<7;j++)box(car,slate,30+j*1.18,22,side*12.1,.55,9,.4);
      oval(car,nickel,37,24,z,4,4,4);
      oval(car,lamp,39,24,z,2.7,3.5,3.5);
      box(car,slate,-5,24,z,.45,6,.45);
      box(car,nickel,-9,24,z,3.5,.6,.6);
      box(car,paint,-6,12,z,35,1.7,6,.7);
      for(const x of [-31,30]){
        const wheel=group(car);wheel.position.set(x,11,z);wheels.push(wheel);
        part(wheel,new T.TorusGeometry(8.85,2.16,10,36),tires,0,0,0);
        part(wheel,new T.TorusGeometry(7.6,.75,6,32),nickel,0,0,.5*side);
        for(let i=0;i<8;i++)box(wheel,body,0,0,0,15,.62,1).rotation.z=i*Math.PI/8;
        oval(wheel,nickel,0,0,side,2.8,2.8,1.9);
        weld(wheel);
        const arch=new T.TorusGeometry(13,1.05,8,30,Math.PI).scale(1,1,4.1);
        part(car,arch,paint,x,11,z);
      }
      if(!open){
        for(const j of [-36,-19,1,10])box(car,paint,j,34,z*.91,1.45,17,1.65);
        for(const j of [-27,-9,5])box(car,windowMaterial,j,34,z*.9,j===5?8:16,13,.6);
      }
      box(car,paint,10,34,z*.89,1.2,17,1.1).rotation.z=.11;
      box(car,slate,9,42,0,1.4,1.2,30);
    }
    box(car,windowMaterial,10,35,0,.7,12,27).rotation.z=.11;
    if(open){
      box(car,slate,-30,29,0,19,6,32,2.7);
      oval(car,body,-4,29,5,6,9,6);
      oval(car,nickel,-2,38,5,4.6,5,4);
      oval(car,slate,-2,41,5,5.5,2.8,4.7);
      box(car,iron,2,41,5,5,.7,7);
      for(const sign of [-1,1])oval(car,body,2,31,5+sign*5,6,1.9,1.7).rotation.z=-.22;
    }else{
      box(car,paint,-14,43,0,54,4,34,1.8);
      box(car,slate,-14,44.5,0,52,2,32,.88);
      if(truck){
        box(car,paint,-22,33,0,40,19,33,3);
        for(let j=0;j<11;j++){
          const load=box(car,j%3?body:chalk,-36+j%4*10,48+Math.floor(j/4)*5,(j%2-.5)*10,11,6,14,1);
          load.rotation.z=.19*Math.sin(j*14);
        }
        for(const x of [-32,-13])box(car,slate,x,51,0,.74,20,29);
      }
    }
    return {car:weld(car),wheels};
  }
  const cars=[automobile(body,0),automobile(chalk,1),automobile(slate,2),automobile(nickel,2)];
  const people=Array.from({length:13},(_,i)=>{
    const root=group(),coat=i%2?slate:body;
    shadow(root,29,7);
    part(root,new T.CylinderGeometry(3.7,5.5,18,9),coat,0,21,0);
    oval(root,chalk,1,33,0,3.5,4,3);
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
  shadow(dog,88,14);
  oval(torso,body,-2,0,0,19,7,6);
  oval(torso,body,13,4,0,6,10,5).rotation.z=-.58;
  oval(torso,body,18,11,0,6,5,5);
  oval(torso,body,23,10,0,5,2.7,3);
  oval(torso,iron,27,11,0,1.5,1.5,2);
  oval(torso,slate,15,12,4,3.4,4.5,1.5).rotation.z=-.6;
  const tail=group(torso);tail.position.x=-18;
  oval(tail,body,-7,1,0,9,1.7,1.8);
  for(const s of [-1,1])for(const side of [-1,1]){
    const joint=group(torso);joint.position.set(s*12,0,side*4);
    const knee=group(joint);knee.position.y=-9;
    const coat=side>0?body:slate;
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
      oval(root,nickel,12*side,92,0,3.8,4.6,3.8);
    }
    return weld(root);
  });
  const wires=[0,1].map(()=>part(scene,new T.BoxGeometry(1,1,1),body,0,0,0));
  const target=new T.WebGLRenderTarget(1,1,{samples:2});
  const clear=new T.Color();
  return {target,render(renderer,size,t,portrait){
    target.setSize(size.x,size.y);
    const w=portrait?756:2688,h=portrait?1344:1512;
    const aspect=size.x/size.y,vh=Math.min(h,w/aspect),vw=vh*aspect;
    const left=(w-vw)*.5,top=(h-vh)*(portrait?.48:.64);
    camera.left=0;camera.right=vw;camera.top=vh;camera.bottom=0;camera.updateProjectionMatrix();
    const streetY=vh-.795*((portrait?812:915)-top);
    const place=(o,x,y,z,scale)=>{
      o.position.set(x-left,vh-.795*(y-top),z);o.scale.setScalar(scale);
    };
    const lanes=portrait?[
      [[205,370],[424,330],[618,270],[810,218]],
      [[200,437],[423,416],[644,417],[812,424]]
    ]:[
      [[1090,420],[1560,352],[2160,264],[2790,186]],
      [[1090,445],[1620,389],[2220,317],[2830,316]]
    ];
    trains.forEach((train,i)=>{
      const curve=new T.CatmullRomCurve3(lanes[i].map(([x,y])=>new T.Vector3(x,y,0)));
      train.forEach((car,j)=>{
        const distance=(i===0?t*.185-.046:1.23-t*.162)-j*.105;
        car.visible=distance>=0&&distance<=1;
        if(!car.visible)return;
        const v=curve.getPointAt(distance),d=curve.getTangentAt(distance);
        place(car,v.x,v.y,5,(portrait?.626:1.78)*T.MathUtils.smoothstep(distance,0,.07));
        car.rotation.z=-Math.atan2(.795*d.y,d.x);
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
    const routes=[[tram,1.13-t*.117,.108,114,.00373,.19],[secondTram,-.22+t*.087,.058,58,.00313,-.14]];
    routes.forEach(([object,u,level,z,scale,yaw],i)=>{
      road(object,u,level,z,scale,yaw);
      wires[i].position.set(vw/2,streetY+(scale*48.6-level)*unit,z-5);
      wires[i].scale.set(vw,Math.max(.88,.0014*unit),1);
    });
    people.forEach(({root,joints},i)=>{
      const sign=i%3===1?-1:1,phase=t*(5.3+.3*(i%3))+i*2;
      const u=(i*.219+sign*t*.038+1.21)%1.24-.12;
      const level=.022+i%4*.007;
      road(root,u,level,25+i,.00192+i%4*.00009,.16);
      root.scale.x*=sign;
      root.position.y+=unit*.0017*Math.cos(2*phase);
      for(const [hip,arm,s] of joints){
        hip.rotation.z=s*.48*Math.sin(phase);
        arm.rotation.z=-hip.rotation.z*.74;
      }
    });
    cars.forEach(({car,wheels},i)=>{
      const [from,speed,level,scale,yaw]=[
        [-.48,.224,.327,.00452,-.49],
        [1.07,-.15,.228,.00331,-.31],
        [-.11,.137,.164,.00246,-.18],
        [-1.59,.252,.32,.00388,-.38]
      ][i];
      const u=from+t*speed;
      const bend=.046*Math.sin(2.4*u-.39);
      const drift=level>.3?bend:.014*Math.sin(2.1*u);
      road(car,u,level+drift,195+level*1240,scale*(1+drift*3),yaw+.27*Math.sin(2*u));
      car.rotation.x=.235;
      car.scale.x*=Math.sign(speed);
      car.position.y+=unit*.0011*Math.sin(11*t);
      for(const wheel of wheels)wheel.rotation.z=-t*Math.abs(speed)*vw/(scale*unit*11);
    });
    const phase=t*10.8,scale=Math.min(vw*.00275,vh*.0026);
    dog.position.set(vw*((t-2.32)*.239-.21),vh*.057,880);dog.scale.setScalar(scale);
    torso.position.y=17+3.3*Math.cos(2*phase);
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
