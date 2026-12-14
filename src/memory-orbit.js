import {debris,hinge,ease} from './memory-motion.js';
import * as T from '../vendor/three.module.js';

export function orbit(m){
  const {w,h,portrait,depth,point,random,add,place,batch,ball,rod,box,solid,floor}=m;
  const X=x=>x-(portrait?700:0),Y=y=>y+(portrait?16:0);
  const P=(x,y,d)=>[X(x),Y(y),d];
  // From throat to tip. The returning loop goes behind the jaw and
  // crosses the main coil twice at different depths.
  const knots=[
    [956,488,2.50,56],[702,468,2.66,62],[545,501,2.58,57],
    [515,570,2.38,62],[658,670,2.07,78],[947,735,1.92,83],
    [1250,685,1.94,82],[1469,530,2.10,77],[1521,348,2.31,73],
    [1390,225,2.55,67],[1152,201,2.68,65],[955,258,2.66,62],
    [828,401,2.38,60],[790,565,2.26,58],[875,768,2.38,53],
    [1048,882,2.55,46],[1260,893,2.71,40],[1382,815,2.74,30],
    [1382,688,2.59,21],[1332,614,2.42,12],[1257,572,2.34,1]
  ];
  const spine=new T.CatmullRomCurve3(knots.map(([x,y,d])=>point(...P(x,y,d))));
  const segments=560,rings=56;
  const mesh=new T.TubeGeometry(spine,segments,1,rings,false),a=mesh.attributes.position;
  for(let i=0;i<=segments;i++){
    const t=spine.getUtoTmapping(i/segments),center=spine.getPoint(t);
    const u=t*(knots.length-1),k=Math.min(knots.length-2,Math.floor(u));
    const radius=T.MathUtils.lerp(knots[k][3],knots[k+1][3],u-k)*(-center.z/m.f);
    for(let j=0;j<=rings;j++){
      const n=i*(rings+1)+j,theta=j*Math.PI*2/rings;
      const seam=i/14+.042*Math.sin(theta*5+i*.12)+.037*Math.sin(theta*9);
      const crack=Math.exp(-90*(seam-Math.round(seam))**2);
      const r=radius*(1.025-.085*crack+.028*Math.sin(theta*7+i*.06)+.014*Math.sin(theta*13-i*.3)+.018*random());
      const p=new T.Vector3().fromBufferAttribute(a,n).sub(center).multiplyScalar(r).add(center);
      a.setXYZ(n,p.x,p.y,p.z);
    }
    a.setXYZ(i*(rings+1)+rings,a.getX(i*(rings+1)),a.getY(i*(rings+1)),a.getZ(i*(rings+1)));
  }
  mesh.computeVertexNormals();add(mesh);const coils=batch('Stone coils');
  const vertices=coils.geometry.attributes.position;
  const rest=vertices.array.slice();
  function jaw(outline,z,t,b){solid(outline.map(([x,y])=>[X(x),Y(y)]),z,t,b);}
  jaw([[868,434],[941,443],[1000,425],[1088,426],[1101,447],[1030,485],[958,513],[886,513]],2.34,139,8);
  const skull=batch("Crown");
  jaw([[908,480],[985,484],[1077,575],[1067,586],[965,546],[915,532]],2.35,109,6);
  const mandible=batch("Mandible");
  jaw([[960,493],[1059,462],[1040,524],[1071,571]],2.42,30,4);
  for(let i=0;i<17;i++){
    const x=1018+i*5,y=478-i*2.15;
    rod(P(x,y,2.335),P(x-2,y+12,2.34),2.6,.15);
  }
  const gums=batch("Upper fangs");
  for(let i=0;i<11;i++)rod(P(1026+i*4,542+i*3.6,2.34),P(1028+i*4,533+i*3.6,2.34),2,.15);
  const fangs=batch("Lower fangs");
  for(let i=0;i<5;i++){
    rod(P(956+i*17,510+i*5,2.35),P(881+i*26,554+i*3,2.41),10,.2);
    rod(P(974+i*12,451,2.36),P(913+i*15,423,2.4),10,.2);
  }
  batch('Jaws and teeth');
  const planet=portrait?[449,519,2.29]:[1150,505,2.29];
  ball(...planet,55);
  batch("Planet");
  const ring=new T.RingGeometry(90,121,160,4);
  place(ring.rotateX(1.405).rotateZ(.285).scale(2.29,2.29,2.29),point(...planet));
  const belt=batch("Planet rings");
  belt.material=new T.MeshBasicMaterial({color:0x93928f,side:T.DoubleSide});
  const outer=new T.Mesh(new T.RingGeometry(126,131,160,1)
    .rotateX(1.405).rotateZ(.285).scale(2.29,2.29,2.29),belt.material);
  outer.position.copy(point(...planet));belt.add(outer);
  const moons=[[1297,445,12],[1235,514,7]].map(([x,y,r])=>{
    ball(...P(x,y,2.42),r);
    const moon=batch('Orbiting moon');
    moon.material=new T.MeshStandardMaterial({color:0xbdbbb7});
    return moon;
  });
  ball(...P(393,672,2.42),8);
  for(const [x,y,tx,ty] of [[799,381,449,289],[1503,514,1781,547],[1380,282,1258,393]]){
    rod(P(x,y,2.19),P(tx,ty,2.12),1.6);
    rod(P(tx,ty,2.12),P(tx+.15*(x-tx),ty+.15*(y-ty),2.13),6,4);
  }
  batch('Planet and satellites');
  function edge(x){
    if(portrait)return 944-37*Math.exp(-((x/139)**2))+7*Math.sin(x*.019);
    return 946-111*Math.exp(-((x-111)**2)/183000)+10*Math.sin(x*.012);
  }
  floor(edge,4);
  for(let i=0;i<800;i++){
    const x=random()*w,y=T.MathUtils.lerp(edge(x)+17,h+12,random());
    if(x>w*.58&&y>h*.84)continue;
    const r=1+random()**6*15,d=depth(y);
    const rock=new T.DodecahedronGeometry(r*d,0);
    place(rock.rotateX(random()*3).scale(1.25,.78,1),point(x,y,d));
  }
  for(const [x,y,r] of portrait?[[24,1039,77],[551,1129,51]]:[[343,1019,115],[1752,1054,101]]){
    const d=depth(y);
    place(new T.IcosahedronGeometry(d*r,1).scale(1.22,.74,1),point(x,y,d));
  }
  batch('Regolith and boulders');
  const x=portrait?642:1467,y=portrait?995:997,d=depth(y);
  rod([x,y,d],[x,y-83,d],3);
  for(const s of [-1,1])rod([x,y-55,d],[x+23*s,y,d],2);
  box(x,y-15,d,33,26,32);
  ball(x-7,y-84,d,24,7,23,-.8);
  for(const s of [-1,1])box(x+62*s,y-9,d,18,19,18);
  batch('Listening station');

  const hub=point(...planet),axis=new T.Vector3(0,0,1).applyEuler(new T.Euler(1.405,0,.285,'ZXY'));
  // The rings turn about their own inclined normal. Fragments mark the rotation.
  const xAxis=new T.Vector3(1,0,0);
  const grains=debris(m,115,0xe5ded2,()=>{
    const phase=random()*Math.PI*2,r=86+random()*44,size=.88+random()**3*4.45;
    return (o,t)=>{
      const a=phase+t*.96;
      o.position.set(Math.cos(a)*r,Math.sin(a)*r,0).multiplyScalar(2.29)
        .applyAxisAngle(xAxis,incline).applyAxisAngle(zAxis,precession).add(hub);
      o.scale.setScalar(size*2.29);
    };
  });
  let incline=1.405,precession=.285;
  const dust=debris(m,300,0xb6b3ad,()=>{
    const phase=random(),speed=.49+random()*.4,r=1.35+random()**4*9,drift=random()*88-44;
    const u=.114+random()*.26;
    const start=spine.getPointAt(u),d=-start.z/m.f;
    return (o,t)=>{
      const age=(phase+speed*t)%1;
      o.position.copy(start);
      const birth=t-age/speed;
      o.position.x+=d*age*drift+39*Math.cos(u*17-birth*1.4);
      o.position.y+=92*Math.sin(u*17-birth*1.4)*Math.sin(Math.PI*u);
      o.position.y-=d*(61+313*age*age);
      o.position.z+=d*24;
      o.rotation.set(phase*7,age*7,age*3);
      o.scale.setScalar(d*r*(.48+.52*Math.cos(birth*2.7+u*23)**2)*(1-ease(age,.47,1)));
    };
  });
  const zAxis=new T.Vector3(0,0,1),joint=point(...P(950,487,2.35));
  const initialRing=new T.Quaternion().setFromEuler(new T.Euler(1.405,0,.285,'ZXY')).invert();
  const axisRotation=new T.Euler();
  const mouthPivot=point(...P(950,487,2.35));
  m.animate=t=>{
    for(let i=0;i<=segments;i++){
      const u=i/segments,phase=17*u-1.4*t;
      const wave=Math.sin(Math.PI*u)**.83;
      const dy=wave*92*Math.sin(phase),dx=wave*49*Math.cos(phase);
      for(let j=0;j<=rings;j++){
        const n=i*(rings+1)+j;
        vertices.setXYZ(n,rest[n*3]+dx,rest[n*3+1]+dy,rest[n*3+2]+wave*52*Math.cos(phase));
      }
    }
    vertices.needsUpdate=true;
    const open=ease(t,1.36,5.84)-.22*ease(t,6.51,8.72);
    joint.copy(mouthPivot);
    for(const jaw of [mandible,fangs])hinge(jaw,joint,zAxis,.44-.77*open);
    for(const jaw of [skull,gums])hinge(jaw,joint,zAxis,-.102+.209*open);
    // Axial spin plus slow precession keeps the ring edge visible.
    incline=1.27+.145*Math.cos(.87*t);
    precession=.285+.26*Math.sin(t*.77);
    belt.quaternion.setFromEuler(axisRotation.set(incline,0,precession,'ZXY'))
      .multiply(new T.Quaternion().setFromAxisAngle(zAxis,t*.96)).multiply(initialRing);
    belt.position.copy(hub).applyQuaternion(belt.quaternion).negate().add(hub);
    moons.forEach((moon,i)=>hinge(moon,hub,axis,t*(i?-.75:.45)));
    grains(t);dust(t);
  };
}
