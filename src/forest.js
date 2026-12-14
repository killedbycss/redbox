import * as T from '../vendor/three.module.js';

// Local +Z follows the walk. Keep the final exchange in a clearing.
export function createForest(){
  const root=new T.Group();
  let seed=213;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const bark=new T.MeshStandardMaterial({color:0xdedede,roughness:1,transparent:true});
  const trunk=new T.CylinderGeometry(.74,1,1,18,16,true);
  const a=trunk.attributes.position;
  for(let i=0;i<a.count;i++){
    const swell=1+.38*Math.exp(-32*(a.getY(i)+.5))+.035*Math.sin(a.getX(i)*15);
    a.setXYZ(i,a.getX(i)*swell,a.getY(i),a.getZ(i)*swell);
  }
  trunk.computeVertexNormals();
  const trees=new T.InstancedMesh(trunk,bark,120);
  const roots=new T.InstancedMesh(new T.ConeGeometry(1,1,10),bark,600);
  root.add(trees,roots);
  const m=new T.Object3D();
  for(let i=0;i<120;i++){
    const z=rand()*94-18,r=.28+rand()*.58;
    const x=(i%2?1:-1)*(6+rand()*39);
    if(z>32&&z<58&&x<0&&Math.abs(x)<22){i--;continue;}
    m.position.set(x,29.9,z);m.scale.set(r,60,r);m.rotation.set(0,i,0);
    m.updateMatrix();trees.setMatrixAt(i,m.matrix);
    for(let j=0;j<5;j++){
      const angle=j*1.257+rand()*.52;
      const base=new T.Vector3(x,r*.54,z);
      const delta=new T.Vector3(Math.sin(angle)*(2+rand()),-.82,Math.cos(angle)*2.5).multiplyScalar(r);
      m.position.copy(base).addScaledVector(delta,.5);
      m.scale.set(r*.51,delta.length(),r*.52);
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      m.updateMatrix();roots.setMatrixAt(5*i+j,m.matrix);
    }
  }
  const floor=new T.Mesh(new T.PlaneGeometry(200,220),new T.ShaderMaterial({
    transparent:true,uniforms:{fade:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float fade;
    void main(){
      float d=p.x*.51+p.y+.28*sin(p.x*1.7+p.y)+.19*sin(p.y*3.1-p.x);
      float sun=smoothstep(-.6,.9,sin(d)+.58*sin(d*2.7+.3*p.x)+.33*cos(d*6.2));
      float shade=mix(.59,.98,sun)*(.93+.07*sin(p.y*.54+p.x*.18));
      gl_FragColor=vec4(vec3(mix(shade,1.,smoothstep(15.,56.,length(p)))),fade);
      #include <colorspace_fragment>
    }`
  }));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,-.045,25);floor.renderOrder=-4;root.add(floor);
  root.visible=false;
  return {root,update(start,dir,fade){
    root.visible=fade>0;
    root.position.copy(start);root.rotation.y=Math.atan2(dir.x,dir.z);
    bark.opacity=floor.material.uniforms.fade.value=fade;
  }};
}
