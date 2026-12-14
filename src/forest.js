import * as T from '../vendor/three.module.js';

// Local +Z follows the walk. Keep the final exchange in a clearing.
export function createForest(){
  const root=new T.Group();
  let seed=213;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const bark=new T.MeshStandardMaterial({color:0xdedede,roughness:1,transparent:true});
  bark.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=smoothstep(5.,14.,length(vViewPosition));
      #include <opaque_fragment>`);
  };
  const trunk=new T.CylinderGeometry(.74,1,1,18,16,true);
  const a=trunk.attributes.position;
  for(let i=0;i<a.count;i++){
    const swell=1+.38*Math.exp(-32*(a.getY(i)+.5))+.035*Math.sin(a.getX(i)*15);
    a.setXYZ(i,a.getX(i)*swell,a.getY(i),a.getZ(i)*swell);
  }
  trunk.computeVertexNormals();
  const trees=new T.InstancedMesh(trunk,bark,120);
  const roots=new T.InstancedMesh(new T.ConeGeometry(1,1,10),bark,360);
  root.add(trees,roots);
  // Protect the whole fan of sightlines, including the longest portrait
  // camera radius. Each segment starts at the walker and ends at the camera.
  const corridor=[];
  for(let i=0;i<=100;i++){
    const u=i/100,route=.62+.38*u;
    const angle=1.43*u*u*u*(10+u*(-15+6*u));
    const z=45*(1-((1-route)*2)**1.17);
    corridor.push([z,Math.sin(angle),-Math.cos(angle)]);
  }
  function inShot(x,z){
    if(x<0)return false;
    if(z>=37&&z<=71&&x<44)return true;
    return corridor.some(([start,s,c])=>{
      const d=T.MathUtils.clamp(x*s+(z-start)*c,0,39);
      return (x-s*d)**2+(z-start-c*d)**2<30;
    });
  }
  const m=new T.Object3D();
  for(let i=0;i<120;i++){
    const z=rand()*94-18,r=.28+rand()*.58;
    const x=(i%2?1:-1)*(6+rand()*39);
    if(inShot(x,z)){i--;continue;}
    m.position.set(x,29.9,z);m.scale.set(r,60,r);m.rotation.set(0,i,0);
    m.updateMatrix();trees.setMatrixAt(i,m.matrix);
    for(let j=0;j<3;j++){
      const angle=j*2.094+rand()*.52;
      const base=new T.Vector3(x,r*.32,z);
      const delta=new T.Vector3(Math.sin(angle)*(1.25+rand()*.5),-.82,Math.cos(angle)*1.6).multiplyScalar(r);
      m.position.copy(base).addScaledVector(delta,.5);
      m.scale.set(r*.51,delta.length(),r*.52);
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      m.updateMatrix();roots.setMatrixAt(3*i+j,m.matrix);
    }
  }
  root.visible=false;
  return {root,update(start,dir,fade){
    root.visible=fade>0;
    root.position.copy(start);root.rotation.y=Math.atan2(dir.x,dir.z);
    bark.opacity=fade;
  }};
}
