import * as T from '../vendor/three.module.js';

// Local +Z follows the walk. The camera swings around the +X side,
// so keep that slope low and leave a level strip for both figures.
export function createWhiteSands(){
  const terrain=new T.PlaneGeometry(240,240,240,240).rotateX(-Math.PI/2);
  const points=terrain.attributes.position;
  const {sin,cos,sqrt}=Math;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    const across=.78*x+.63*z,along=.78*z-.63*x;
    const wave=.147*across+.92*sin(.071*along)+.56*cos(.117*along+.032*across);
    // The slip face falls away faster than the windward slope.
    const crest=1-sqrt(.505-.5*cos(wave+.56*sin(wave+1.57)));
    const envelope=T.MathUtils.smoothstep(Math.hypot(x,Math.max(0,z-27,-z-46)),5,33);
    const height=7.4+2.8*sin(.067*along+.04*across)+2*cos(.11*along);
    points.setY(i,envelope*(.65+height*crest)*(1-.91*T.MathUtils.smoothstep(x,0,20)));
  }
  terrain.computeVertexNormals();
  const reveal={value:0};
  const sand=new T.ShaderMaterial({
    toneMapped:false,uniforms:{reveal},
    vertexShader:`
      varying vec3 point,slope;
      void main(){
        point=position;
        slope=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 point,slope;
      uniform float reveal; uniform mat4 modelMatrix;
      void main(){
        vec2 p=point.xz;
        float range=length(cameraPosition-(modelMatrix*vec4(point,1.)).xyz);
        float mist=smoothstep(36.,106.,range);
        if(mist>=1.){gl_FragColor=vec4(1.);return;}
        vec3 n=normalize(slope);
        float sun=dot(n,normalize(vec3(1.,.49,.38)));
        float shade=1.-smoothstep(-.32,.65,sun);
        float value=.998-.43*shade+.045*n.z-.065*(1.-exp(-.38*point.y));
        // Fine ridges disappear before their spacing drops below two pixels.
        float u=dot(p,vec2(.78,.63)),v=dot(p,vec2(-.63,.78));
        float phase=12.*u+2.4*sin(.83*v+.42*u)+1.1*sin(1.4*v-.27*u);
        float detail=1.-smoothstep(.55,3.1,fwidth(phase));
        if(detail>0.){
          float ripple=sin(phase+.65*sin(phase));
          float drift=smoothstep(-.8,.62,sin(.41*v+.13*u)+.48*cos(.64*u-.31*v));
          value-=detail*(.034+.044*ripple)*(.16+.84*drift);
        }
        vec3 sand=vec3(value)*vec3(1.,.995,.982);
        gl_FragColor=vec4(mix(vec3(1.),sand,reveal*(1.-mist)),1.);
        #include <colorspace_fragment>
      }`
  });
  const root=new T.Mesh(terrain,sand);
  root.visible=false;
  return {root,update(start,dir,distance,fade){
    root.visible=fade>0;
    root.position.copy(start).addScaledVector(dir,distance);
    root.rotation.y=Math.atan2(dir.x,dir.z);
    reveal.value=fade;
  }};
}
