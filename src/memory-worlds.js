import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function createMemoryWorld(index){
 const scene=new T.Scene();scene.background=new T.Color(index===0?0x353535:index===1?0xa4a4a0:0xc8cfd1);
 const camera=new T.PerspectiveCamera(index===1?58:43,1,.05,600);
 scene.add(new T.HemisphereLight(0xffffff,0x62605c,index===0?1.7:2.2));
 const sun=new T.DirectionalLight(0xfffaf0,index===0?3:2.8);sun.position.set(-12,25,18);scene.add(sun);
 const clay=new T.MeshStandardMaterial({color:0xb6b6b0,roughness:.84}),dark=new T.MeshStandardMaterial({color:0x686b69,roughness:.82}),paper=new T.MeshStandardMaterial({color:0xd0d0c8,roughness:1}),glass=new T.MeshStandardMaterial({color:0x9aa5a7,roughness:.43,metalness:.18});
 const unit=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,48,32);
 let seed=1987;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 function mesh(g,m,p=scene,x=0,y=0,z=0,sx=1,sy=1,sz=1){const n=new T.Mesh(g,m);n.position.set(x,y,z);n.scale.set(sx,sy,sz);p.add(n);return n;}
 const box=(x,y,z,w,h,d,m=clay,p=scene)=>mesh(unit,m,p,x,y,z,w,h,d);
 const ball=(x,y,z,r,m=clay,p=scene)=>mesh(sphere,m,p,x,y,z,r,r,r);
 function rod(a,b,r=.035,m=clay,p=scene){a=V(...a);b=V(...b);const n=mesh(new T.CylinderGeometry(r,r,a.distanceTo(b),16),m,p);n.position.copy(a).add(b).multiplyScalar(.5);n.quaternion.setFromUnitVectors(V(0,1,0),b.sub(a).normalize());return n;}
 function tube(points,r,m=clay,p=scene){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),160,r,14,false),m,p);}
 function rock(x,y,z,r,p=scene){const g=new T.IcosahedronGeometry(1,2);const a=g.attributes.position;for(let i=0;i<a.count;i++){const f=.82+rand()*.32;a.setXYZ(i,a.getX(i)*f,a.getY(i)*f,a.getZ(i)*f);}g.computeVertexNormals();return mesh(g,clay,p,x,y,z,r,r*(.65+rand()*.5),r);}
 function book(x,y,z,w,h,d,p=scene){box(x,y,z,w,h,d,paper,p);for(const sign of [-1,1])box(x,y+sign*(h/2+.025),z,w+.08,.05,d+.08,clay,p);for(let j=1;j<18;j++)box(x,y-h/2+j*h/18,z+d/2+.003,w,.006,.005,dark,p);}
 function wheel(x,y,z,r,p){const n=mesh(new T.TorusGeometry(r,.075,12,40),dark,p,x,y,z);for(let j=0;j<12;j++){const t=j*Math.PI/6;rod([x,y,z],[x+Math.sin(t)*r,y+Math.cos(t)*r,z],.018,clay,p);}ball(x,y,z,.1,clay,p);return n;}
 if(index===0){
   camera.position.set(0,7,31);camera.lookAt(0,7,0);
   const terrain=new T.PlaneGeometry(90,65,160,120);terrain.rotateX(-Math.PI/2);const a=terrain.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);a.setY(i,Math.sin(x*.32)*Math.cos(z*.23)*.45+Math.sin(x*.83+z*.61)*.17+rand()*.09);}terrain.computeVertexNormals();mesh(terrain,dark,scene,0,-1,-8);
   for(let i=0;i<220;i++)rock((rand()-.5)*75,-.6,(rand()-.5)*50,.06+rand()**5*2);
   // A continuous double loop, clad in overlapping irregular stone scales.
   const points=[];for(let i=0;i<=220;i++){const t=i/220*Math.PI*3.9;const r=7.6-i/220*3.1;points.push(V(Math.cos(t)*r,7+Math.sin(t)*5.3,i/220*5-2+Math.sin(t*1.5)*1.7));}
   const path=new T.CatmullRomCurve3(points),frames=path.computeFrenetFrames(260,false);
   mesh(new T.TubeGeometry(path,260,.65,22,false),dark);
   const scaleGeo=new T.DodecahedronGeometry(1,0);
   for(let i=0;i<260;i++)for(let j=0;j<9;j++){const t=i/260,theta=j/9*Math.PI*2;const center=path.getPointAt(t);const radial=frames.normals[i].clone().multiplyScalar(Math.cos(theta)).addScaledVector(frames.binormals[i],Math.sin(theta));const n=mesh(scaleGeo,clay);n.position.copy(center).addScaledVector(radial,.62);n.scale.set(.27+rand()*.08,.18,.28);n.quaternion.setFromUnitVectors(V(0,1,0),radial);}
   const head=new T.Group();head.position.set(.6,6.8,3);head.rotation.z=.1;scene.add(head);
   const skull=ball(0,.6,0,1,clay,head);skull.scale.set(1.6,.53,.8);const jaw=ball(.3,-.48,0,1,clay,head);jaw.scale.set(1.35,.22,.65);jaw.rotation.z=-.25;
   for(const z of [-.64,.64]){ball(.7,.67,z,.12,dark,head);for(let j=0;j<13;j++){const tooth=mesh(new T.ConeGeometry(.055,.3,8),paper,head,-.7+j*.17,.25,z*.8);tooth.rotation.z=Math.PI;mesh(new T.ConeGeometry(.05,.24,8),paper,head,-.6+j*.17,-.26,z*.8);}}
   tube([[-.9,.7,-.5],[-1.5,.8,-.9],[-2.2,.4,-.8]],.10,clay,head);
   const planet=ball(3.1,6.4,4,1);planet.scale.y=1.06;const rings=mesh(new T.TorusGeometry(1.55,.055,12,128),clay,scene,3.1,6.4,4);rings.rotation.set(1.1,.25,.15);for(const [x,y,z,r] of [[5,7.7,3,.18],[4.6,5.8,3,.12],[-7,3,2,.15]])ball(x,y,z,r);
   for(const [x,y,z,dx,dy] of [[-5,10,0,-8,2],[7,6,1,7,-.5],[5,11,-1,-2,-2]]){rod([x,y,z],[x+dx,y+dy,z],.025,dark);const tip=mesh(new T.ConeGeometry(.09,.5,8),clay,scene,x+dx,y+dy,z);tip.quaternion.setFromUnitVectors(V(0,1,0),V(dx,dy,0).normalize());for(let k=0;k<3;k++)box(x-dx*.04+k*.11,y-dy*.04,z,.12,.3,.03);}
   const station=new T.Group();station.position.set(8,-.5,-1);station.scale.setScalar(.65);scene.add(station);for(let i=0;i<3;i++)box(i*.5,0,0,.4,.6,.5,clay,station);rod([0,0,0],[0,2,0],.05,clay,station);const dish=mesh(new T.SphereGeometry(.6,32,16,0,Math.PI*2,0,Math.PI*.5),clay,station,0,2,0);dish.rotation.z=-.6;
 }else if(index===1){
   camera.position.set(0,1.15,11);camera.lookAt(.2,2.4,-3);
   box(0,-.2,0,28,.4,25,paper);box(0,5,-11,30,10,.3);box(-12,5,0,.3,10,24);box(0,10,0,30,.3,24);
   const windowMat=new T.MeshBasicMaterial({color:0xf5f5ef});box(6.7,5.8,-10.75,6,6,.05,windowMat);for(const x of [3.5,6.7,9.9])box(x,5.8,-10.5,.16,6.5,.25);for(const y of [2.6,5.8,9])box(6.7,y,-10.5,6.6,.14,.25);for(let i=0;i<17;i++)box(3+i*.4,1.3,-10.4,.18,1.8,.3);
   // Close, oversized desk objects establish the low viewpoint.
   for(let i=0;i<4;i++)book(-4.2,.55+i*1.05,-1.1,4.6,.86,4.2);
   for(let k=0;k<2;k++){const notebook=new T.Group();notebook.position.set(-6.3,k*2.3+.5,3-k*3);notebook.rotation.z=k?-.2:.02;scene.add(notebook);book(0,0,0,6,.65,3.4,notebook);for(let j=0;j<18;j++){const ring=mesh(new T.TorusGeometry(.48,.055,12,48),dark,notebook,-2.7+j*.31,.1,1.8);ring.rotation.y=Math.PI/2;}}
   const eraser=mesh(new RoundedBoxGeometry(1.65,4.1,1.1,8,.35),paper,scene,-1.25,2.07,2.5);eraser.rotation.z=.1;
   const pencil=new T.Group();pencil.position.set(2,.35,4);pencil.rotation.set(0,-.35,Math.PI/2);scene.add(pencil);mesh(new T.CylinderGeometry(.27,.27,4,6),clay,pencil);mesh(new T.ConeGeometry(.27,1.1,6),paper,pencil,0,2.55,0);mesh(new T.ConeGeometry(.07,.28,6),dark,pencil,0,3.05,0);for(let j=0;j<3;j++)mesh(new T.TorusGeometry(.275,.025,8,32),dark,pencil,0,-1.6+j*.12,0).rotation.x=Math.PI/2;
   for(let i=0;i<3;i++)book(8.4,.6+i*1.05,1,4.8,.8,4.5);
   for(let i=0;i<3;i++)rock(5.5+i*.45,.8,-.3+i*.2,1.05);
   // Jointed task light, split arms, pivot wheels and tension springs.
   const lamp=new T.Group();lamp.position.set(3.5,.15,-3);scene.add(lamp);mesh(new T.CylinderGeometry(1.3,1.4,.2,64),clay,lamp);
   for(const z of [-.12,.12]){rod([0,0,z],[1.2,3.9,z],.06,clay,lamp);rod([.3,0,z],[1.5,3.9,z],.06,clay,lamp);rod([1.2,3.9,z],[-1.5,6.3,z],.06,clay,lamp);rod([1.5,3.9,z],[-1.25,6.5,z],.06,clay,lamp);}for(const [x,y] of [[0,.2],[1.35,3.9],[-1.4,6.4]]){const n=mesh(new T.CylinderGeometry(.22,.22,.5,32),dark,lamp,x,y,0);n.rotation.x=Math.PI/2;}
   const shade=mesh(new T.SphereGeometry(1.1,64,32,0,Math.PI*2,0,Math.PI*.55),clay,lamp,-1.6,5.9,0);shade.rotation.z=.25;ball(-1.6,5.5,0,.30,paper,lamp);
   // Bedroom beyond the desk.
   box(0,1,-8,5,1.2,3);const blanket=mesh(new RoundedBoxGeometry(5.2,.6,3.2,5,.2),paper,scene,0,1.8,-8);for(let i=0;i<2;i++){const p=ball(-1.2+i*2,2.2,-8.8,.7,paper);p.scale.set(1.4,.35,.8);}for(const x of [-2.6,2.6])box(x,2,-9.5,.15,3,.2);
 }else{
   camera.position.set(13,6,24);camera.lookAt(-1,8,-8);scene.fog=new T.Fog(0xc8cfd1,55,150);box(0,-.35,0,140,.5,130,paper);
   function windows(x,y,z,w,h,cols,rows,p=scene){box(x,y,z,w,h,.08,dark,p);for(let i=0;i<=cols;i++)box(x-w/2+i*w/cols,y,z+.06,.035,h,.045,clay,p);for(let j=0;j<=rows;j++)box(x,y-h/2+j*h/rows,z+.06,w,.035,.045,clay,p);}
   const facade=new T.Group();facade.position.set(-10,0,-16);scene.add(facade);box(0,10,0,30,20,8,clay,facade);
   for(let i=0;i<6;i++){const x=-13+i*5.1;windows(x,7.3,4.05,4.3,8,6,12,facade);windows(x,15.2,4.05,4.3,3.8,6,6,facade);box(x+2.4,10,4.3,.25,20,.6,clay,facade);const arch=new T.Mesh(new T.TorusGeometry(2.16,.10,10,64,Math.PI),clay);arch.position.set(x,11.3,4.18);facade.add(arch);}
   for(const y of [1,3,12,17.6,20])box(0,y,4.3,30,.22,.6,clay,facade);
   for(const x of [-15.5,15.5]){box(x,11,1,4,22,9,clay,facade);for(let row=0;row<9;row++)for(let col=0;col<3;col++)windows(x-1.1+col*1.1,2+row*2,5.55,.65,1.2,2,3,facade);for(const y of [.5,5,19,22])box(x,y,1,4.4,.25,9.4,clay,facade);}
   const roof=new T.Mesh(new T.CylinderGeometry(10,10,25,64,1,false,0,Math.PI),clay);roof.rotation.z=Math.PI/2;roof.position.set(-10,20,-19);scene.add(roof);
   function carriage(x,y,z,p=scene){const g=new T.Group();g.position.set(x,y,z);p.add(g);box(0,1.25,0,5,2.2,1.7,clay,g);box(0,2.45,0,5.2,.18,1.85,clay,g);for(let i=0;i<8;i++)windows(-2.1+i*.6,1.7,.87,.44,.9,1,1,g);for(const xx of [-1.7,1.7])for(const zz of [-.7,.7])wheel(xx,.3,zz,.35,g);return g;}
   // Parallel suspended truss tracks and trains span the station roof.
   for(let level=0;level<5;level++){const y=18+level*2.1;for(const z of [-10,-8.8]){rod([-32,y,z],[45,y+6,z],.10,dark);rod([-32,y-.6,z],[45,y+5.4,z],.08,dark);}for(let j=0;j<60;j++){const x=-32+j*1.3;rod([x,y+(x+32)*6/77,-10],[x+1.3,y-.6+(x+33.3)*6/77,-8.8],.035,dark);}if(level%2===0)for(let j=0;j<4;j++)carriage(7+j*5.2,y+.3,-9.4);}
   for(let i=0;i<3;i++){const p=carriage(10+i*7,0,-3-i*3);p.rotation.y=-.25;}
   function car(x,z,angle=0,truck=false){const g=new T.Group();g.position.set(x,.2,z);g.rotation.y=angle;scene.add(g);box(0,.65,0,2.3,.35,4.4,dark,g);box(0,1.3,.7,1.5,.7,1.9,clay,g);box(0,1.6,-1,2,1.6,1.7,clay,g);windows(0,1.9,.0,1.6,.65,2,1,g);for(const xx of [-1.12,1.12])for(const zz of [-1.4,1.4]){const w=wheel(0,0,0,.59,g);w.rotation.y=Math.PI/2;w.position.set(xx,.6,zz);}for(const xx of [-.76,.76]){const lamp=mesh(new T.CylinderGeometry(.23,.23,.2,32),paper,g,xx,1.3,1.8);lamp.rotation.x=Math.PI/2;}box(0,1.2,1.9,1.3,1.1,.14,dark,g);for(let k=0;k<14;k++)box(-.55+k*.085,1.2,2,.018,.95,.02,clay,g);if(truck)for(let j=0;j<12;j++){const b=box((j%3-.8)*.6,2+Math.floor(j/3)*.45,-1,.65,.6,.8,clay,g);b.rotation.z=(rand()-.5)*.3;}return g;}
   car(1,7,-.4);car(-9,5,.5);car(-4,-1,.1,true);car(8,-7,.8);
   for(let k=0;k<3;k++){const points=[];for(let j=0;j<60;j++){const t=j/59*Math.PI*.9;points.push([14+Math.cos(t)*12+k*.2,.02,3+Math.sin(t)*16]);}tube(points,.035,dark);}
   for(let j=0;j<8;j++){const x=-23+j*8,z=-2-j*.5;rod([x,0,z],[x,5,z],.06);for(const dx of [-.6,.6]){rod([x,4.2,z],[x+dx,4.7,z],.05);ball(x+dx,4.9,z,.27,paper);}}
   for(let i=0;i<28;i++){const x=(rand()-.5)*45,z=rand()*20-10;const person=new T.Group();person.position.set(x,0,z);scene.add(person);mesh(new T.ConeGeometry(.24,.9,12),clay,person,0,.85,0);ball(0,1.5,0,.16,clay,person);for(const sign of [-1,1])rod([sign*.1,.4,0],[sign*.17,0,.1],.065,dark,person);}
   for(let i=0;i<5;i++){const x=30+i*5;box(x,4,-35-i*2,4,8,5);mesh(new T.ConeGeometry(2.2,7,4),clay,scene,x,11,-35-i*2);}
 }
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-40,right:40,top:35,bottom:-35,near:.1,far:120});sun.shadow.bias=-.0003;
 scene.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
 const focus=index===0?V(0,7,0):index===1?V(.2,2.4,-3):V(-1,8,-8);
 const offset=camera.position.clone().sub(focus);
 return {scene,camera,fit(aspect){camera.aspect=aspect;camera.position.copy(focus).addScaledVector(offset,Math.max(1,1.35/aspect));camera.lookAt(focus);camera.updateProjectionMatrix();}};
}
export function createMemoryWorlds(){
 const worlds=new Map(),targets=[new T.WebGLRenderTarget(1,1),new T.WebGLRenderTarget(1,1)];
 const blendScene=new T.Scene(),blendCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const material=new T.ShaderMaterial({uniforms:{a:{value:targets[0].texture},b:{value:targets[1].texture},mixAmount:{value:1}},vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 p;uniform sampler2D a,b;uniform float mixAmount;void main(){gl_FragColor=mix(texture2D(a,p),texture2D(b,p),mixAmount);}'});
 blendScene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));const output=new T.WebGLRenderTarget(1,1);const size=new T.Vector2();
 return {render(renderer,index,progress){renderer.getDrawingBufferSize(size);for(const target of [...targets,output])if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
   for(let i=0;i<2;i++){const key=i===0?Math.max(0,index-1):index;if(!worlds.has(key))worlds.set(key,createMemoryWorld(key));const w=worlds.get(key);w.fit(size.x/size.y);renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(targets[i]);renderer.render(w.scene,w.camera);}
   material.uniforms.mixAmount.value=progress;renderer.setRenderTarget(output);renderer.render(blendScene,blendCamera);renderer.setRenderTarget(null);return output.texture;
 }};
}
