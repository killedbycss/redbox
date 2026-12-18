import {flashes} from './memory-flashes.js?v=product-26';
import {debris,hinge,ease} from './memory-motion.js?v=product-3';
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
  // Around a crossing, both visible edges must agree in screen space.
  // Ease the wave down at the neck and at the contact with the ground.
  const weights=new Float32Array(vertices.count);
  for(let n=0;n<vertices.count;n++){
    const d=-rest[3*n+2]/m.f;
    const x=rest[3*n]/d+w*.5-X(0),y=m.horizon-rest[3*n+1]/d-Y(0);
    const cross=Math.min(Math.hypot(x-805,y-483),Math.hypot((x-880)*.8,y-726),Math.hypot(x-1365,y-622));
    weights[n]=ease(cross,58,180)*(1-ease(y,775,910));
  }
  function jaw(outline,z,t,b){solid(outline.map(([x,y])=>[X(x),Y(y)]),z,t,b);}
  jaw([[868,434],[941,433],[1000,417],[1088,420],[1104,442],[1088,453],[1030,479],[958,505],[886,513]],2.34,125,6);
  const skull=batch('Crown');
  jaw([[908,480],[970,483],[1048,548],[1084,573],[1067,589],[965,546],[915,532]],2.35,109,5);
  const mandible=batch('Mandible');
  // The folded lining follows both jaws at the hinge.
  const lining=new T.PlaneGeometry(1,1,32,12);
  const mouth=new T.Mesh(lining,new T.MeshStandardMaterial({color:0x321d1b,side:T.DoubleSide}));
  mouth.frustumCulled=false;
  m.scene.add(mouth);
  const lips=Array.from({length:33},(_,i)=>{
    const u=i/32;
    return [point(...P(944+121*u,488-31*u,2.415)),point(...P(944+103*u,493+66*u,2.415))];
  });
  const upper=new T.Vector3(),lower=new T.Vector3(),fold=new T.Vector3();
  function throat(){
    const v=lining.attributes.position;
    skull.updateMatrix();mandible.updateMatrix();
    lips.forEach(([a,b],i)=>{
      upper.copy(a).applyMatrix4(skull.matrix);lower.copy(b).applyMatrix4(mandible.matrix);
      for(let j=0;j<=12;j++){
        fold.lerpVectors(upper,lower,j/12);
        fold.x-=35*Math.sin(j*Math.PI/12)*i/32;
        fold.z-=9*Math.cos(i*1.05)+19*Math.sin(j*Math.PI/12);
        v.setXYZ(j*33+i,fold.x,fold.y,fold.z);
      }
    });
    v.needsUpdate=true;lining.computeVertexNormals();
  }
  for(let i=0;i<18;i++){
    const x=1009+i*5,y=481-i*2.1;
    rod(P(x,y,2.326),P(x-3,y+11+3*Math.sin(i*2),2.33),2.45,.13);
  }
  const gums=batch('Upper fangs');
  for(let i=0;i<12;i++)rod(P(1013+i*5,533+i*3.7,2.33),P(1014+i*5,521+i*3.7,2.33),2.3,.15);
  const fangs=batch('Lower fangs');
  gums.material=fangs.material=new T.MeshStandardMaterial({color:0x857566});
  const planet=portrait?[449,519,2.29]:[1150,505,2.29];
  const globe=new T.Mesh(new T.SphereGeometry(55*2.29,64,40),null);
  // Spherical, globe-local sampling keeps the ring out of the albedo.
  globe.material=new T.ShaderMaterial({
    uniforms:{map:m.material.uniforms.photo},
    vertexShader:`varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 N;uniform sampler2D map;
      void main(){
        vec3 n=normalize(N);
        vec2 at=vec2(1150.,504.)+n.xy*vec2(54.,-54.);
        // Continue the night side below the equator without projected rings.
        float latitude=at.y+.27*(at.x-1150.);
        at.y-=max(0.,latitude-515.)*1.55;
        vec3 tex=texture2D(map,vec2(at.x/2048.,1.-at.y/1152.)).rgb;
        tex=mix(tex,vec3(.004,.008,.013),smoothstep(507.,553.,latitude));
        float rim=pow(1.-max(n.z,0.),2.)*max(dot(n,vec3(-.72,.65,.09)),0.);
        gl_FragColor=vec4(tex+vec3(.19,.36,.5)*rim,1.);
        #include <colorspace_fragment>
      }`
  });
  globe.position.copy(point(...planet));
  m.scene.add(globe);
  const ring=new T.RingGeometry(94,121,160,4);
  place(ring.rotateX(-1.405).rotateZ(.285).scale(2.29,2.29,2.29),point(...planet));
  const belt=batch("Planet rings");
  belt.material=new T.MeshStandardMaterial({color:0x3c3534,emissive:0x151419,side:T.DoubleSide,roughness:.93});
  belt.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying float radius;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n radius=length(position)/2.29;');
    shader.fragmentShader='varying float radius;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb*=.91+.09*sin(radius*.84)+.035*sin(radius*2.2);');
  };
  const center=point(...planet);
  belt.geometry.translate(-center.x,-center.y,-center.z);
  belt.position.copy(center);
  const outer=new T.Mesh(new T.RingGeometry(126,131,160,1)
    .rotateX(-1.405).rotateZ(.285).scale(2.29,2.29,2.29),belt.material);
  belt.add(outer);
  const moons=[[1297,445,12],[1235,514,7]].map(([x,y,r])=>{
    ball(...P(x,y,2.42),r);
    const moon=batch('Orbiting moon');
    moon.material=new T.MeshStandardMaterial({color:0x938f88});
    return moon;
  });
  ball(...P(393,672,2.42),8);
  batch('Outer moon').material=moons[0].material;
  // Bake the initial pose for depth projection. Animate its delta on the GPU.
  const phase=new T.Vector2(),wave=new T.BufferAttribute(new Float32Array(vertices.count*2),2);
  const fire=flashes(m,coils,P,(n,v)=>{
    const a=wave.getX(n),b=wave.getY(n),x=a*phase.x+b*phase.y;
    return v.set(vertices.getX(n)+49*x,vertices.getY(n)+80*(b*phase.x-a*phase.y),vertices.getZ(n)+42*x);
  });
  for(let i=0;i<=segments;i++){
    const u=i/segments,k=Math.sin(Math.PI*u)**.83;
    for(let j=0;j<=rings;j++){
      const n=i*(rings+1)+j,a=k*Math.cos(17*u)*weights[n],b=k*Math.sin(17*u)*weights[n];
      wave.setXY(n,a,b);
      vertices.setXYZ(n,rest[3*n]+49*a,rest[3*n+1]+80*b,rest[3*n+2]+42*a);
    }
  }
  coils.geometry.setAttribute('wave',wave);
  coils.material=new T.ShaderMaterial({
    defines:{...m.material.defines,COILS:1},side:m.material.side,toneMapped:false,
    uniforms:{...m.material.uniforms,phase:{value:phase}},
    vertexShader:m.material.vertexShader,fragmentShader:m.material.fragmentShader
  });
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

  const hub=point(...planet),axis=new T.Vector3(0,0,1).applyEuler(new T.Euler(-1.405,0,.285,'ZXY'));
  // The rings turn about their own inclined normal. Fragments mark the rotation.
  const xAxis=new T.Vector3(1,0,0);
  const grains=debris(m,115,0xe5ded2,()=>{
    const phase=random()*Math.PI*2,r=86+random()*44,size=.39+random()**3*1.71;
    return (o,t)=>{
      const a=phase+t*.96;
      o.position.set(Math.cos(a)*r,Math.sin(a)*r,0).multiplyScalar(2.29)
        .applyAxisAngle(xAxis,incline).applyAxisAngle(zAxis,precession).add(hub);
      o.scale.setScalar(size*2.29);
    };
  });
  let incline=-1.405,precession=.285;
  const dust=debris(m,210,0x77787b,()=>{
    const phase=random(),speed=.49+random()*.4,r=1.05+random()**4*6,drift=random()*88-44;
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
  const initialRing=new T.Quaternion().setFromEuler(new T.Euler(-1.405,0,.285,'ZXY')).invert();
  const axisRotation=new T.Euler();
  const axisSpin=new T.Quaternion();
  m.animate=t=>{
    phase.set(Math.cos(1.4*t)-1,Math.sin(1.4*t));
    const open=ease(t,1.36,5.84)-.22*ease(t,6.51,8.72);

    for(const jaw of [mandible,fangs])hinge(jaw,joint,zAxis,.44-.77*open);
    for(const jaw of [skull,gums])hinge(jaw,joint,zAxis,-.102+.209*open);
    // Axial spin plus slow precession keeps the ring edge visible.
    incline=-1.35-.095*Math.cos(.87*t);
    precession=.285+.14*Math.sin(t*.77);
    belt.quaternion.setFromEuler(axisRotation.set(incline,0,precession,'ZXY'))
      .multiply(axisSpin.setFromAxisAngle(zAxis,t*.96)).multiply(initialRing);
    throat();
    moons.forEach((moon,i)=>hinge(moon,hub,axis,t*(i?-.75:.45)));
    fire(t);grains(t);dust(t);
  };
  m.animate(0);
}
