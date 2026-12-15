import * as T from '../vendor/three.module.js';

// Manually traced horizontal sections in the source images, from crown to collar.
// Contours, sockets and nose are modelled in the same coordinate system.
const plates={
  dostoevsky:{width:238,cx:116,cy:85,eye:77,nose:96,
    sections:[[21,110,119],[24,99,133],[32,85,146],[44,73,152],[57,69,158],
      [73,68,162],[82,69,156],[97,74,155],[105,81,158],[123,84,161],
      [138,78,160],[160,96,154],[184,103,149],[209,117,137],[220,125,128]]},
  musk:{width:225,cx:111,cy:91,eye:99,nose:121,
    sections:[[20,101,120],[24,84,132],[33,73,145],[39,64,153],[47,59,164],[55,55,168],
      [68,60,166],[84,63,161],[96,64,162],[113,68,159],[128,70,151],
      [141,72,150],[149,77,145],[159,85,134],[165,91,124],[168,97,117],[169,101,112]]}
};
export async function photoRelief(name){
  const plate=plates[name];
  if(!plate)return;
  const image=await new T.TextureLoader().loadAsync(new URL('../assets/gallery/'+name+'-relief.jpg',import.meta.url).href);
  image.colorSpace=T.SRGBColorSpace;
  image.anisotropy=4;
  const {width,cx,cy,eye,nose,sections}=plate;
  const rows=112,cols=88,geo=new T.PlaneGeometry(1,1,cols,rows);
  const {position,uv}=geo.attributes;
  const scale=name==='musk'?.00665:.0071;
  const bell=(x,y)=>Math.exp(-x*x-y*y);
  for(let j=0;j<=rows;j++){
    const y=T.MathUtils.lerp(sections[0][0],sections.at(-1)[0],j/rows);
    const k=Math.max(1,sections.findIndex(v=>v[0]>=y));
    const a=sections[k-1],b=sections[k],t=(y-a[0])/(b[0]-a[0]);
    const edge=side=>{
      const prev=sections[Math.max(0,k-2)][side],next=sections[Math.min(k+1,sections.length-1)][side];
      const s0=.5*(b[side]-prev),s1=.5*(next-a[side]);
      return T.MathUtils.lerp(a[side],b[side],t*t*(3-2*t))+t*(1-t)*((1-t)*s0-t*s1);
    };
    const left=edge(1),right=edge(2);
    for(let i=0;i<=cols;i++){
      const u=i/cols;
      const x=T.MathUtils.lerp(left,right,u);
      const dx=x-(name==='musk'?104:131);
      const relief=28*Math.sqrt(4*u*(1-u))+13*bell(dx/9,(y-nose)/18)
        -5*bell((Math.abs(dx)-16)/11,(y-eye)/6)+4*bell(dx/22,(y-nose-17)/8);
      const n=j*(cols+1)+i;
      position.setXYZ(n,(x-cx)*scale,(cy-y)*scale,(relief-18)*scale);
      uv.setXY(n,x/width,1-y/300);
    }
  }
  geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:image,bumpMap:image,bumpScale:.0016,
    roughness:.82,metalness:.04,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float tone=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=vec3(.024+.57*pow(tone,.78));
    `);
  };
  const bust=new T.Group();
  const relief=new T.Mesh(geo,mat);
  const collar=new T.CylinderGeometry(.161,.224,.56,48,22);
  const colors=[];
  const points=collar.attributes.position;
  for(let i=0;i<points.count;i++){
    const t=(.28-points.getY(i))/.56;
    const shade=.34+.66*T.MathUtils.smoothstep(t,.14,.87);
    colors.push(shade,shade,shade);
    points.setX(i,points.getX(i)+t*t*(name==='musk'?.093:0));
  }
  collar.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const neck=new T.Mesh(collar,new T.MeshStandardMaterial({color:0xb7aaa0,roughness:.89,vertexColors:true}));
  neck.position.set(0,-.62,-.18);
  bust.add(neck,relief);
  return bust;
}
