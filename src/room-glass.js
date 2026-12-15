import * as T from '../vendor/three.module.js';

export function rubyDrop(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{phase:{value:0}},
    vertexShader:`varying vec2 q;void main(){
      q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 q;uniform float phase;
    void main(){
      vec2 p=q;
      p.y+=.52*(phase-.5);
      float a=atan(p.y,p.x);
      float wave=.046*sin(3.*a+phase*6.)+.021*cos(5.*a-phase*11.);
      float radius=1.6*smoothstep(0.,.78,phase);
      float d=length(p)*(1.+wave+.085*p.y)-radius;
      float lip=exp(-abs(d)*28.);
      float film=(1.-smoothstep(-.018,.006,d))*(1.-smoothstep(.60,1.,phase));
      float spot=exp(-38.*dot(p-vec2(-.27,.36),p-vec2(-.27,.36)));
      vec3 color=mix(vec3(.24,.001,.004),vec3(1.,.014,.012),.6+.3*p.y+.1*sin(a));
      color+=vec3(1.,.43,.31)*(lip*.61+.5*spot);
      gl_FragColor=vec4(color,(.59+.39*lip+.16*spot)*film);
      #include <colorspace_fragment>
    }`
  });
}
