import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeStatic} from './merge-static.js?v=product-3';

// Map a patch of the supplied photograph to a surface in object space.
function detail(geometry, project) {
  const {position,uv}=geometry.attributes;
  for(let i=0;i<uv.count;i++){
    const [x,y]=project(uv.getX(i),uv.getY(i),position.getX(i),position.getY(i),position.getZ(i),geometry.attributes.normal.getZ(i));
    uv.setXY(i,x/2048,1-y/1144);
  }
  return geometry;
}

export function createRoomProps({wood,grain,ash,details}){
  const root=new T.Group(),speakers=new T.Group(),books=new T.Group(),table=new T.Group();
  root.add(speakers,books,table);
  const finish=(color,roughness,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const black=finish(0x141210,.54),steel=finish(0x6a6964,.39,.57);
  const cabinet=finish(0xe6e1e1,.59,0,grain),shelf=finish(0xe1d9d5,.49,0,wood);
  const walnut=finish(0xb79e86,.36,.08,wood);
  const printed=new T.MeshBasicMaterial({map:details,toneMapped:false,side:T.DoubleSide});
  const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,48),ball=new T.SphereGeometry(1,32,20);
  function mesh(g,m,p,x,y,z,sx=1,sy=1,sz=1){
    const n=new T.Mesh(g,m);
    n.position.set(x,y,z);n.scale.set(sx,sy,sz);p.add(n);
    n.castShadow=p===table;
    n.receiveShadow=true;
    return n;
  }
  const box=(p,x,y,z,w,h,d,m=cabinet)=>mesh(cube,m,p,x,y,z,w,h,d);
  // Shade the recessed tops of the shelves and speaker bases.
  const inset=cube.clone(),shade=[];
  for(let i=0;i<inset.attributes.normal.count;i++){
    const level=inset.attributes.normal.getY(i)>.5?.075:1;
    shade.push(level,level,level);
  }
  inset.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  const ledge=shelf.clone();
  ledge.vertexColors=true;
  ledge.roughness=.98;
  const plinth=black.clone();
  plinth.vertexColors=true;
  plinth.roughness=1;

  // Undo the perspective of the far edge. Mirror the unobstructed half of the
  // floral pattern across the medallion to keep the furniture out of the pile.
  const carpet=detail(new T.BoxGeometry(1,1,1,32,1,32),(u,v,x,y,z)=>{
    const t=(z+.5)/(1.57-.57*(z+.5));
    return [1009-2*Math.abs(x)*(458+264*t),981+160*t];
  });
  const rug=mesh(carpet,finish(0x999999,1,0,details),root,-1,.045,2.4,11,.035,8);
  rug.material.toneMapped=false;
  rug.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=totalDiffuse;
      #include <opaque_fragment>`);
  };

  for(const x of [-8,2.8]){
    const p=new T.Group();p.position.set(x,0,-2);speakers.add(p);p.rotation.y=x<0?.34:-.34;
    box(p,0,2.7,0,1.5,5.4,1.2,finish(0xf3fbff,.76,0,ash));
    mesh(inset,plinth,p,0,.08,0,1.6,.16,1.45);
    box(p,0,.19,0,1.4,.094,1.2,steel);
    for(const [y,r,outer,cy,pixels] of [[4.9,.10,.24,435,11],[4.15,.30,.36,513,33],[3.1,.53,.59,625,53],[1.9,.53,.59,758,53]]){
      mesh(cylinder,black,p,0,y,.625,r,.06,r).rotation.x=Math.PI/2;
      const cone=detail(new T.CylinderGeometry(1,.27,.16,48,1,true),
        (u,v,x,y,z)=>[224+x*pixels,cy+z*pixels]);
      mesh(cone,printed,p,0,y,.72,r*.91,1,r*.91).rotation.x=Math.PI/2;
      const dome=detail(ball.clone(),(u,v,x,y)=>[224+x*pixels*.3,cy-y*pixels*.3]);
      mesh(dome,printed,p,0,y,.75,r*.3,r*.3,r*.15);
      mesh(new T.TorusGeometry(r,.025,10,64),black,p,0,y,.71);
      mesh(new T.TorusGeometry(outer,.018,10,56),steel,p,0,y,.651);
      for(let j=0;j<6;j++)mesh(ball,black,p,outer*Math.sin(j*Math.PI/3),y+outer*Math.cos(j*Math.PI/3),.675,.015,.015,.011);
    }
    for(const sx of [-.54,.54])for(const y of [.35,5.1])mesh(ball,black,p,sx,y,.61,.025,.025,.015);
  }

  books.position.set(-5.6,0,-3);
  box(books,0,1.9,0,2.8,3.8,.22,finish(0x47362b,.95,0,grain));
  for(const x of [-1.4,1.4])box(books,x,1.9,.3,.16,3.8,.8);
  for(let row=0;row<4;row++)mesh(inset,ledge,books,0,.2+row*1.14,.3,2.9,.12,.9);
  const spines=[
    [827,901,[372,382,391,403,411,423,431,438,452,562,570,581,590,600,610,622,632,643]],
    [712,784,[373,381,391,399,407,414,424,434,442,451,458,569,581,590,599,610,622,632,643]],
    [600,672,[373,380,394,406,418,430,443,456,469,590,600,611,622,634,645]]
  ];
  function book(row,i,x,y,w,h,d,flat=false){
    const [top,bottom,edges]=spines[row];
    const j=i<6?i:edges.length-16+i;
    const binding=detail(cube.clone(),(u,v,a,b,c,normalZ)=>{
      if(normalZ<.5)return [523+u*24,617+v*20];
      if(flat)return [504+u*70,642+(8-i)*11+(1-v)*9];
      return [T.MathUtils.lerp(edges[j],edges[j+1]-1,u),bottom+(top-bottom)*v];
    });
    return mesh(binding,printed,books,x,y,flat?.43:.38,w,h,d);
  }
  for(let row=0;row<3;row++)for(let i=0;i<15;i++){
    if(i>=6&&i<=9){
      if(i<9)book(row,i,.05,.34+row*1.14+(i-6)*.115,.62,.1,.49,true);
      continue;
    }
    const h=.68+(i%4)*.06,b=book(row,i,-1.23+i*.174,.3+row*1.14+h/2,.14,h,.5);
    if(i===10)b.rotation.z=-.13;
  }
  box(books,0,3.85,.3,3.21,.102,1.08,shelf);
  box(books,0,3.72,.55,2.96,.135,.33,shelf);
  for(const sign of [-1,1]){
    box(books,sign*1.365,.11,.27,.158,.22,.8);
    const tilted=book(1,sign<0?3:12,sign*.41,1.8,.1,.76,.53);
    tilted.position.z=.44;tilted.rotation.z=sign*.24;
  }

  table.position.set(-2.2,0,2);
  mesh(cylinder,walnut,table,0,1.9,0,1.15,.14,1.15);
  mesh(cylinder,walnut,table,0,.4,0,.8,.08,.8);
  for(const x of [-.72,.72])for(const z of [-.58,.58]){
    const path=new T.CatmullRomCurve3([[1.01,.04],[.95,.49],[1.08,1.55],[1,1.87]].map(([f,y])=>new T.Vector3(x*f,y,z*f)));
    mesh(new T.TubeGeometry(path,20,.067,10),walnut,table,0,0,0);
  }
  // The reference is a single square mosaic of soft fruit confectionery.
  // Instance the 25 pieces so its fine ridges cost one draw call.
  const confection=new T.MeshStandardMaterial({color:0xffffff,roughness:.48,metalness:0});
  confection.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 snackPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsnackPoint=position;');
    shader.fragmentShader='varying vec3 snackPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float ridges=sin(snackPoint.x*310.)*sin(snackPoint.z*290.);
      float grains=fract(sin(dot(floor(snackPoint*450.),vec3(12.9898,78.233,37.719)))*43758.5453);
      diffuseColor.rgb*=.94+.045*ridges+.075*grains;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*.065;\n#include <opaque_fragment>');
  };
  const snack=new T.InstancedMesh(new RoundedBoxGeometry(.316,.27,.316,3,.019),confection,25);
  const colours=[0xed863b,0xf5dfb1,0xd9475b,0xa54d88,0x9ebd3d,0xf3cb54];
  const pattern=[0,1,2,3,0,2,0,4,1,5,0,3,1,5,2,0,1,4,1,0,2,4,1,0,2];
  for(let row=0;row<5;row++)for(let column=0;column<5;column++){
    const index=row*5+column;
    snack.setMatrixAt(index,new T.Matrix4().makeTranslation((column-2)*.322,2.115,(row-2)*.322));
    snack.setColorAt(index,new T.Color(colours[pattern[index]]));
  }
  snack.castShadow=snack.receiveShadow=true;table.add(snack);
  function lip(x,y,r,t,m){
    mesh(new T.TorusGeometry(r,t,12,64),m,table,x,y,0).rotation.x=Math.PI/2;
  }
  lip(0,1.91,1.142,.044,walnut);
  mesh(cylinder,walnut,table,0,1.775,0,1.042,.16,1.042);
  lip(0,1.69,1.033,.027,walnut);
  for(const group of [...speakers.children,books,table])mergeStatic(group);
  return {root,speakers,books,table,rug};
}
