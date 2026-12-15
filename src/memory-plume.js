import * as T from '../vendor/three.module.js';

export const turbulence=`
  float hash(vec2 q){
    vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }`;

// The narrow end of the plume is attached to the moving surface.
export function plume(snow,seed){
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1).translate(0,.5,0),new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{clock:{value:0},phase:{value:seed},snow:{value:snow}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float clock,phase;uniform bool snow;
      ${turbulence}
      void main(){
        vec2 p=st*vec2(4.,6.)+vec2(phase,phase-clock*2.);
        float eddy=noise(p)+.48*noise(p*2.57)+.21*noise(p*6.);
        float x=st.x-.5+(eddy-.78)*(.085+.13*st.y);
        float width=(snow?.20:.052)+.19*st.y;
        float alpha=exp(-x*x/(width*width))*smoothstep(0.,.12,st.y)*(1.-smoothstep(.2,.98,st.y));
        alpha*=smoothstep(.28,1.35,eddy)*(1.-smoothstep(.39,.5,abs(st.x-.5)));
        gl_FragColor=vec4(snow?vec3(.78,.83,.91):vec3(.24,.30,.35),alpha*(snow?.53:.21));
        #include <colorspace_fragment>
      }`
  }));
  mesh.renderOrder=1;
  return mesh;
}
