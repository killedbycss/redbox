import * as T from '../vendor/three.module.js';
import {atlas} from './memory-model.js';

// This portion of the ground is in the chair's coordinate system. Its top
// meets the floor under the feet and rolls down to the distant set behind it.
export function createMemoryGround(){
  const geometry=new T.PlaneGeometry(20,18,96,80);
  geometry.rotateX(-Math.PI/2);
  const position=geometry.attributes.position;
  const rocky=[];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i)+1;
    const edge=T.MathUtils.smoothstep(Math.hypot(x,z),2.9,6.6);
    const relief=.12*Math.sin(1.7*x+.83*z)*Math.sin(2.2*z)+.045*Math.cos(4*x-2*z);
    const y=.035+.24*T.MathUtils.smoothstep(-z,2.9,6);
    position.setXYZ(i,x,y,z);
    rocky.push(x,y+edge*relief,z);
  }
  geometry.morphAttributes.position=[new T.Float32BufferAttribute(rocky,3)];
  const uniforms={
    before:{value:null},after:{value:null},oldKind:{value:0},kind:{value:0},
    fade:{value:0},blend:{value:0},portrait:{value:0}
  };
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec3 local;
      #include <common>
      #include <morphtarget_pars_vertex>
      void main(){
        #include <begin_vertex>
        #include <morphtarget_vertex>
        local=transformed;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      }`,
    fragmentShader:`varying vec3 local;
      uniform sampler2D before,after;
      uniform float oldKind,kind,fade,blend,portrait;
      vec2 mirror(vec2 p){return 1.-abs(mod(p,2.)-1.);}
      vec4 sampleFloor(sampler2D tex,float id){
        vec2 p=local.xz;
        vec2 uv=mirror(vec2(.4,.55)+mat2(.046,.016,-.025,.073)*p);
        vec3 color;
        if(id<.5){
          vec2 coords=mix(vec2(.26,.008)+uv*vec2(.34,.12),vec2(.04,.009)+uv*vec2(.91,.21),portrait);
          color=texture2D(tex,coords).rgb;
          color=.83*color+.17*vec3(.195);
        }else if(id<1.5){
          color=texture2D(tex,vec2(.24,.012)+uv*vec2(.32,.147)).rgb;
          color*=.97+.04*sin(.5*p.x-.24*p.y);
        }else{
          vec2 coords=mix(vec2(.29,.012)+uv*vec2(.099,.15),vec2(.005,.007)+uv*vec2(.307,.135),portrait);
          color=texture2D(tex,coords).rgb;
          color=mix(color,vec3(.72,.76,.80),.18);
        }
        float rough=id<.5?1.:id>1.5?.24:0.;
        float ridge=rough*(.35*sin(p.x*1.1)+.14*sin(p.x*2.7+.13*p.y));
        float apron=1.-smoothstep(2.15,5.85,-p.y+ridge);
        float sides=1.-smoothstep(1.95,4.35,abs(p.x)+.13*max(0.,p.y-2.));
        apron*=1.-smoothstep(1.87,id<.5?7.:4.4,p.y+ridge);
        if(id>1.5)apron*=.72;
        return vec4(color,apron*sides);
      }
      void main(){
        vec4 a=sampleFloor(before,oldKind),b=sampleFloor(after,kind);
        vec4 result=mix(a,b,blend);
        gl_FragColor=vec4(result.rgb,result.a*fade);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Seat support';mesh.visible=false;mesh.renderOrder=-1;
  function update(chair,yaw,aspect,index,blend,fade){
    mesh.visible=fade>0;
    if(!mesh.visible)return;
    const old=Math.max(index-1,0),portrait=aspect<.94;
    uniforms.before.value=atlas(old,portrait);uniforms.after.value=atlas(index,portrait);
    uniforms.oldKind.value=old;uniforms.kind.value=index;
    uniforms.fade.value=fade;uniforms.blend.value=blend;uniforms.portrait.value=+portrait;
    mesh.position.copy(chair.position);mesh.rotation.y=yaw;
    const relief=[1,0,.24];
    mesh.morphTargetInfluences[0]=T.MathUtils.lerp(relief[old],relief[index],blend);
  }
  return {mesh,update};
}
