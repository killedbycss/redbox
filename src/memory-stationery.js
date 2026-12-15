import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';

// Grain is sampled in the material's rest frame, including during the fall.
const grain=`
  float hash(vec3 a){
    a=fract(a*.1031);a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise3(vec3 p){
    vec3 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    vec3 s=vec3(1.,0.,0.);
    return mix(mix(mix(hash(i),hash(i+s.xyy),u.x),mix(hash(i+s.yxy),hash(i+s.xxy),u.x),u.y),
               mix(mix(hash(i+s.yyx),hash(i+s.xyx),u.x),mix(hash(i+s.yxx),hash(i+1.),u.x),u.y),u.z);
  }
`;
export function finish(color,detail='',relief=''){
  const mat=new T.MeshStandardMaterial({color,roughness:.91});
  mat.customProgramCacheKey=()=>detail+relief;
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 local;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n local=position;');
    s.fragmentShader='varying vec3 local;\n'+grain+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+detail)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief);
  };
  return mat;
}
export function rubberFinish(){
  return finish(0xcac3b4,`
    vec3 p=local/vec3(8.,6.,7.);
    float pores=smoothstep(.795,.945,noise3(p));
    float tooth=noise3(p*3.1);
    float wear=noise3(p*.24);
    float fleck=smoothstep(.86,.98,tooth);
    float graphite=smoothstep(.66,.9,noise3(local*vec3(.044,.012,.042)+tooth*.08));
    float scuff=smoothstep(.79,.94,noise3(vec3(local.x*.17+local.y*.057,local.y*.03,local.z*.13)));
    float dirt=smoothstep(.54,.88,noise3(p*.078+wear*.2));
    diffuseColor.rgb*=.83+.16*wear+.105*tooth-.39*pores-.32*fleck-.105*graphite-.24*scuff;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.91,.89,.84),dirt);
  `,`
    float rubbed=smoothstep(.42,.84,noise3(local*vec3(.009,.036,.014)+wear*.35));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.51,.56),rubbed*(graphite+.48*scuff));
    roughnessFactor=clamp(.88-.31*rubbed+.12*tooth,.45,1.);
    float relief=wear*2.3+.14*tooth-1.18*pores-.37*fleck-.73*scuff;
    vec3 a=cross(dFdy(vViewPosition),normal),b=cross(normal,dFdx(vViewPosition));
    float det=dot(dFdx(vViewPosition),a);
    normal=normalize(normal+sign(det)*(a*dFdx(relief)+b*dFdy(relief))/max(.01,abs(det)));
  `);
}

export function stationery(m){
  const {portrait:p,point,scene,ground}=m;
  const boards=[],pages=[],wires=[],leather=[];
  // A recessed wall closes the space above the stack.
  if(!p){
    const wall=new T.Mesh(new T.BoxGeometry(m.w*3.42,m.h*4,28),
      finish(0x948f82,'diffuseColor.rgb*=(.68+.38*smoothstep(400.,3600.,local.x))*(.78+.17*noise3(local*.004)+.10*noise3(local*.033)+.045*hash(floor(local)));'));
    wall.position.copy(point(-35,210,3.71));
    const base=wall.material.onBeforeCompile;
    wall.material.transparent=true;
    wall.material.onBeforeCompile=s=>{
      base(s);
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
        'diffuseColor.a=1.-smoothstep(3560.,4560.,local.x);\n#include <opaque_fragment>');
    };
    scene.add(wall);
  }
  // Each book has two boards and a recessed page block. The ends of the
  // binding are specified in camera space to match both perspective layouts.
  function book(left,right,thickness,overhang,back,binding=boards){
    const A=point(...left),B=point(...right);
    const span=B.clone().sub(A),width=span.length();
    const yaw=-Math.atan2(span.z,span.x);
    const mid=A.clone().lerp(B,.5);
    function layer(list,y,height,inset,r){
      const geo=new RoundedBoxGeometry(width-inset*2,height,back-inset*2,3,r);
      const pos=geo.attributes.position;
      const data=new Float32Array(pos.count*2);
      for(let i=0;i<pos.count;i++){
        const v=pos.getY(i)/height+.5;
        data[i*2]=pos.getY(i);data[i*2+1]=v;
        if(inset)pos.setZ(i,pos.getZ(i)-Math.sign(pos.getZ(i))*Math.sin(v*Math.PI)*overhang*.53);
      }
      geo.setAttribute('uv',new T.BufferAttribute(data,2));
      geo.translate(0,y,-back/2).rotateY(yaw).translate(mid.x,mid.y,mid.z);
      list.push(geo);
    }
    layer(binding,overhang*.5,overhang,0,overhang*.43);
    layer(binding,thickness-overhang*.5,overhang,0,overhang*.43);
    layer(pages,thickness*.5,thickness-2*overhang,overhang*.88,overhang*.44);
  }
  let y=ground;
  const volumes=p?[[384,362,2.55],[207,362,2.49],[192,366,2.5],[418,357,2.52]]:
    [[691,1451,2.52],[340,1398,2.55],[396,1418,2.52],[585,1396,2.61]];
  for(const [j,[height,end,z]] of volumes.entries()){
    const start=p?[-230,2.13]:[845-j*4,2.11];
    book([start[0],m.horizon-y/start[1],start[1]],[end,m.horizon-y/z,z],height,p?13:22,p?724:1430,j===1||j===2?leather:boards);
    y+=height;
  }
  // Spiral notebooks. Rings lie in planes perpendicular to each binding.
  for(const top of [false,true]){
    const [x0,x1,z0,z1,r]=p?[-84,147,1.44,1.96,135]:[-96,718,1.38,1.76,247];
    const height=r*1.51,level=ground+r+(top?2.07*r:0);
    const tilt=top?(p?-.12:-.21):0;
    const end=(x,d)=>[x,m.horizon-(level-height/2)/d,d];
    const before=wires.length;
    const A=point(...end(x0,z0)),B=point(...end(x1,z1));
    book(end(x0,z0),end(x1,z1),height,r*.077,r*3.95);
    const yaw=-Math.atan2(B.z-A.z,B.x-A.x);
    const count=p?11:16;
    for(let i=0;i<count;i++){
      const v=A.clone().lerp(B,(i+.5)/count);
      const ring=new T.TorusGeometry(r,r*.04,10,72);
      ring.rotateY(yaw+Math.PI/2).translate(v.x,level,v.z);
      wires.push(ring);
    }
    if(top){
      const pivot=new T.Vector3(B.x,level,B.z);
      for(const g of [...wires.slice(before),...boards.slice(-2),pages.at(-1)]){
        g.translate(-pivot.x,-pivot.y,-pivot.z).rotateZ(tilt).translate(pivot.x,pivot.y-.13*r,pivot.z);
      }
    }
  }
  // Recessed covers visible beneath the tilted notebook.
  if(!p){
    const edge=(x,d)=>[x,m.horizon-(ground+469)/d,d];
    book(edge(-375,1.73),edge(398,1.96),172,16,860,leather);
  }
  function batch(list,material,name){
    const mesh=new T.Mesh(mergeGeometries(list),material);
    mesh.name=name;scene.add(mesh);
  }
  const paper=finish(0xbca98d,`
    float yPage=vUv.x+.55*sin(local.x*.02+local.z*.013+vUv.x*.16);
    float lines=noise3(vec3(local.x*.002,yPage*.34,local.z*.003));
    float leaf=noise3(vec3(local.x*.0006,yPage*.141,local.z*.001));
    float grooves=smoothstep(.72,.86,leaf);
    float pulp=hash(floor(local*.56));
    float edge=min(vUv.y,1.-vUv.y);
    float ao=.24+.76*smoothstep(0.,.28,edge);
    ao*=.62+.38*smoothstep(-1340.,0.,local.x);
    float hardback=1.-smoothstep(-4170.,-3260.,local.z);
    diffuseColor.rgb*=mix(vec3(.91,1.03,1.30),vec3(1.03,1.,1.),hardback);
    diffuseColor.rgb*=ao*(.67+.41*lines+.115*pulp+.21*leaf-.54*grooves);
  `);
  paper.defines={USE_UV:''};
  batch(pages,paper,'Recessed leaves');
  const cloth='diffuseColor.rgb*=.58+.52*noise3(local*.33)+.27*noise3(local*.024);';
  batch(boards,finish(0x273335,cloth),'Cloth covers');
  batch(leather,finish(0x57312a,cloth),'Leather spines');
  const steel=finish(0x434044,'diffuseColor.rgb*=.72+.42*noise3(local*.27);',`
    vec3 refl=reflect(-normalize(vViewPosition),normal);
    float glint=pow(max(0.,dot(refl,normalize(vec3(.64,.42,-.42)))),6.);
    float softbox=pow(max(0.,dot(refl,normalize(vec3(-.62,.28,.62)))),8.);
    totalEmissiveRadiance+=vec3(.68,.74,.82)*(.98*glint+.46*softbox);
  `);
  steel.roughness=.22;steel.metalness=.48;
  batch(wires,steel,'Wire binding');
}

// The tabletop receives the projected silhouettes in world units. Sampling
// up the light ray widens the penumbra as the caster lifts off the surface.
export function tabletop(m,edge,eraser,pencil,b,a,d,radius,length){
  const {point,horizon,f,w,h}=m;
  const inverse=new T.Matrix4(),penInverse=new T.Matrix4();
  const size=new T.Vector3(b,a,b*.61).multiplyScalar(.5*d);
  const material=new T.ShaderMaterial({
    uniforms:{wood:m.surfaceAtlas,room:m.material.uniforms.photo,inverseRubber:{value:inverse},inversePen:{value:penInverse},size:{value:size},
      radius:{value:radius},lengthPen:{value:length},power:m.material.uniforms.power,
      page:{value:new T.Vector2(w,h)},focus:{value:new T.Vector2(f,horizon)}},
    vertexShader:`varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world;
      uniform sampler2D wood,room;
      uniform mat4 inverseRubber,inversePen;
      uniform vec3 size;
      uniform vec2 page,focus;
      uniform float radius,lengthPen,power;
      ${grain}
      void main(){
        vec2 q=vec2(page.x*.5,focus.y)+world.xy*vec2(1.,-1.)*focus.x/(-world.z);
        bool portrait=page.x<1000.;
        vec2 uv=q/page;
        vec2 lamp=portrait?vec2(.72,.678):vec2(.726,.646);
        vec2 ball=portrait?vec2(.863,.715):vec2(.88,.718);
        vec2 notebook=portrait?vec2(.19,.726):vec2(.266,.754);
        // Two clean strips of worn wood, sampled in the table plane.
        vec2 grainUV=world.xz*vec2(.00056,.00138);
        grainUV.y+=.024*sin(grainUV.x*4.)+.015*noise3(world*.008);
        vec2 plank=abs(1.-mod(grainUV,2.));
        vec2 grain2=abs(1.-mod(grainUV*vec2(1.59,1.48)+.49,2.));
        vec3 oak=texture2D(wood,vec2(.026,.008)+plank*vec2(.60,.147)).rgb;
        vec3 pores=texture2D(wood,vec2(.31,.012)+grain2*vec2(.34,.13)).rgb;
        vec3 timber=mix(oak,pores,.32);
        float light=.63+.48*uv.x+.20*uv.y;
        light+=.47*exp(-4.*abs(uv.x-.87))*smoothstep(.6,1.,uv.y);
        light+=power*.24*exp(-10.*dot(uv-vec2(.53,.66),uv-vec2(.53,.66)));
        light+=.012*(hash(floor(world*.34))-.5);
        vec2 v=(uv-ball)*vec2(portrait?5.:8.,23.);
        light*=1.-.73*exp(-dot(v,v))-.21*exp(-4.*dot(v,v));
        v=(uv-lamp)*vec2(portrait?8.:13.,55.);
        light*=1.-.72*exp(-dot(v,v));
        float seam=portrait?.687-.025*uv.x:.77-.196*uv.x;
        light*=1.-.54*exp(-85.*abs(uv.y-seam))*(1.-smoothstep(portrait?.465:.524,portrait?.50:.553,uv.x));
        v=vec2(max(uv.x-notebook.x,0.)*15.,(uv.y-notebook.y+min(0.,uv.x-notebook.x)*.215)*21.);
        light*=1.-.91*exp(-dot(v,v));
        vec3 ray=vec3(1.31,1.,-.17);
        vec3 pos=(inverseRubber*vec4(world,1.)).xyz;
        vec3 dir=mat3(inverseRubber)*ray;
        float r=size.x*.45;
        float ao=0.,shadow=0.;
        for(int i=0;i<16;i++){
          float y=float(i)*size.x*.29;
          float sd=length(max(abs(pos+dir*y)-size+r,0.))-r;
          shadow=max(shadow,1.-smoothstep(-.32*y,15.+.45*y,sd));
          ao=max(ao,exp(-max(0.,sd)*.041-y*.018));
        }
        vec3 pen=(inversePen*vec4(world,1.)).xyz;
        float tip=clamp(pen.x/lengthPen,0.,1.);
        float rad=radius*(1.-smoothstep(.77,1.02,tip));
        vec3 delta=pen-vec3(tip*lengthPen,0.,0.);
        float gap=max(0.,length(delta)-rad);
        float penAO=exp(-gap*.062);
        vec3 L=mat3(inversePen)*ray;
        float penShadow=1.-smoothstep(rad*.78,rad*1.65+6.,length(delta+L*radius));
        light*=(1.-.77*shadow)*(1.-.94*ao)*(1.-.74*penAO)*(1.-.55*penShadow);
        vec3 lit=light*timber;
        if(portrait){
          vec3 farEdge=texture2D(room,vec2(uv.x,1.-uv.y)).rgb;
          lit=mix(farEdge,lit*vec3(1.16,1.01,.87),smoothstep(.631,.721,uv.y));
        }
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
      }`
  });
  const front=point(w/2,h*1.4,m.depth(h*1.4)),far=point(w/2,edge,m.depth(edge));
  const plane=new T.Mesh(new T.PlaneGeometry(w*6,front.z-far.z),material);
  plane.rotation.x=-Math.PI/2;
  plane.position.copy(front.lerp(far,.5));
  plane.name='Desktop';m.scene.add(plane);
  return ()=>{
    eraser.updateMatrix();pencil.updateMatrix();
    inverse.copy(eraser.matrix).invert();
    penInverse.copy(pencil.matrix).invert();
  };
}
