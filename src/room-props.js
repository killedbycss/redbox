import * as T from '../vendor/three.module.js';
export function createRoomProps(){
 const root=new T.Group(),speakers=new T.Group(),books=new T.Group(),table=new T.Group();root.add(speakers,books,table);
 const grey=new T.MeshStandardMaterial({color:0x9b9b98,roughness:.72}),dark=new T.MeshStandardMaterial({color:0x555552,roughness:.9});
 const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,48),ball=new T.SphereGeometry(1,32,20);
 function mesh(g,m,p,x,y,z,sx,sy,sz){const n=new T.Mesh(g,m);n.position.set(x,y,z);n.scale.set(sx,sy,sz);p.add(n);return n;}
 const box=(p,x,y,z,w,h,d,m=grey)=>mesh(cube,m,p,x,y,z,w,h,d);
 const rug=box(root,-1,.045,2.4,11,.035,8,new T.MeshStandardMaterial({color:0x858582,roughness:1}));
 for(const x of [-8,2.8]){const p=new T.Group();p.position.set(x,0,-2);speakers.add(p);p.rotation.y=x<0?.34:-.34;box(p,0,2.7,0,1.5,5.4,1.2);box(p,0,.08,0,1.6,.16,1.45);for(const [y,r] of [[4.9,.10],[4.15,.30],[3.1,.53],[1.9,.53]]){const rim=mesh(cylinder,dark,p,0,y,.625,r,.06,r);rim.rotation.x=Math.PI/2;const cone=mesh(new T.CylinderGeometry(1,.27,.16,48,1,true),grey,p,0,y,.72,r*.91,1,r*.91);cone.material.side=T.DoubleSide;cone.rotation.x=Math.PI/2;mesh(ball,dark,p,0,y,.75,r*.3,r*.3,r*.15);const ring=new T.Mesh(new T.TorusGeometry(r,.025,10,64),grey);ring.position.set(0,y,.71);p.add(ring);}for(const sx of [-.54,.54])for(const y of [.35,5.1])mesh(ball,dark,p,sx,y,.61,.025,.025,.015);}
 books.position.set(-5.6,0,-3);box(books,0,1.9,0,2.8,3.8,.22,dark);for(const x of [-1.4,1.4])box(books,x,1.9,.3,.16,3.8,.8);for(let row=0;row<4;row++)box(books,0,.2+row*1.14,.3,2.9,.12,.9);for(let row=0;row<3;row++)for(let i=0;i<15;i++){
   if(i>=6&&i<=9){
     if(i<9)box(books,.05,.34+row*1.14+(i-6)*.115,.43,.62,.1,.49);
     continue;
   }
   const h=.68+(i%4)*.06;const b=box(books,-1.23+i*.174,.3+row*1.14+h/2,.38,.14,h,.5);if(i===10)b.rotation.z=-.13;}
 table.position.set(-2.2,0,2);mesh(cylinder,grey,table,0,1.9,0,1.15,.14,1.15);mesh(cylinder,dark,table,0,.4,0,.8,.08,.8);for(const x of [-.72,.72])for(const z of [-.58,.58]){
   const path=new T.CatmullRomCurve3([[1.01,.04],[.95,.49],[1.08,1.55],[1,1.87]].map(([f,y])=>new T.Vector3(x*f,y,z*f)));
   table.add(new T.Mesh(new T.TubeGeometry(path,20,.067,10),grey));
 }mesh(cylinder,grey,table,-.28,2.02,0,.54,.06,.54);for(let i=0;i<13;i++)mesh(ball,grey,table,-.28+Math.sin(i*2.4)*.34,2.13+(i%3)*.07,Math.cos(i*2.4)*.3,.12,.10,.12);mesh(cylinder,dark,table,.65,2.31,.1,.22,.68,.22);mesh(cylinder,grey,table,.65,2.66,.1,.24,.05,.24);const straw=box(table,.7,2.9,.1,.025,.5,.025);straw.rotation.z=-.15;
 box(books,0,3.85,.3,3.21,.102,1.08);
 box(books,0,3.72,.55,2.96,.135,.33);
 for(const sign of [-1,1]){
   box(books,sign*1.365,.11,.27,.158,.22,.8);
   const tilted=box(books,sign*.41,1.8,.44,.1,.76,.53);
   tilted.rotation.z=sign*.24;
 }
 for(const p of speakers.children){
   box(p,0,.19,0,1.4,.094,1.2,dark);
   for(const [y,r] of [[4.9,.24],[4.15,.36],[3.1,.59],[1.9,.59]]){
     const rim=new T.Mesh(new T.TorusGeometry(r,.018,10,56),grey);
     rim.position.set(0,y,.651);p.add(rim);
     for(let j=0;j<6;j++)mesh(ball,dark,p,r*Math.sin(j*Math.PI/3),y+r*Math.cos(j*Math.PI/3),.675,.015,.015,.011);
   }
 }
 function lip(x,y,r,t,m){
   const edge=new T.Mesh(new T.TorusGeometry(r,t,12,64),m);edge.rotation.x=Math.PI/2;
   edge.position.set(x,y,0);table.add(edge);
 }
 lip(0,1.91,1.142,.044,grey);
 mesh(cylinder,grey,table,0,1.775,0,1.042,.16,1.042);
 lip(0,1.69,1.033,.027,dark);
 lip(-.28,2.058,.568,.028,grey);
 for(let i=0;i<3;i++)lip(.65,2.59+i*.052,.225,.018,grey);
 const handle=new T.Mesh(new T.TorusGeometry(.136,.03,10,40),grey);
 handle.position.set(.425,2.34,.10);handle.scale.y=1.4;table.add(handle);
 return {root,speakers,books,table,rug};
}
