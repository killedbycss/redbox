import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

// Six cut surfaces share a single instanced material. Use object space so
// the flesh, pith and seeds remain attached to the turning cubes.
export function fruit(){
  const material=new T.MeshStandardMaterial({roughness:.37});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fruitPoint; varying float cut;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      fruitPoint=position/.363;
      cut=fruitCut;
    `);
    shader.vertexShader='attribute float fruitCut;\n'+shader.vertexShader;
    shader.fragmentShader='varying vec3 fruitPoint; varying float cut;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=fruitPoint;
      float edge=max(max(abs(p.x),abs(p.z)),abs(p.y));
      vec2 q=abs(p.y)>.47?p.xz:vec2(abs(p.x)>.47?p.z:p.x,p.y);
      float radius=length(q);
      float angle=atan(q.y,q.x+.0001);
      vec3 grain=fract((p+cut)*vec3(13.91,16.45,14.73));
      float juice=fract(dot(grain,grain.yzx+31.59));
      vec3 flesh=diffuseColor.rgb;
      if(cut<.5){
        // Citrus membranes
        float pith=abs(sin(5.*angle+.1*juice));
        flesh=mix(flesh,vec3(1.,.82,.39),.54*(1.-smoothstep(.015,.22,pith)));
      }else if(cut<1.5){
        // Kiwi core and seeds
        flesh=mix(flesh,vec3(.92,1.,.57),1.-smoothstep(.09,.21,radius));
        float seeds=length(vec2(radius-.27,sin(9.*angle)*.076));
        flesh*=1.-.81*(1.-smoothstep(.013,.047,seeds));
      }else if(cut<2.5){
        vec2 seed=fract(q*2.9+vec2(.22,.3))-.5;
        flesh*=1.-.69*(1.-smoothstep(.05,.145,length(seed*vec2(1.7,1.))));
      }else if(cut<3.5){
        float ring=cos(46.*length(q+vec2(.42,.18)));
        flesh=mix(flesh,vec3(1.,.84,.79),smoothstep(-.2,.9,ring)*.86);
      }else if(cut<4.5){
        flesh*=.91+.09*sin(q.x*63.+sin(q.y*8.));
      }else{
        float vein=sin(39.*q.y+2.6*q.x+1.1*sin(5.*q.x));
        flesh=mix(flesh,vec3(1.,.83,.66),.65*smoothstep(.42,1.,vein));
      }
      diffuseColor.rgb=flesh*(.89+.21*juice)*(.81+.19*smoothstep(-.5,.34,p.y));
      diffuseColor.rgb+=.048*smoothstep(.45,.5,edge);
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*.22;
      #include <opaque_fragment>
    `);
  };
  const shape=new RoundedBoxGeometry(.363,.363,.363,3,.029);
  const pattern=[0,1,4,2,2,3,5,4,4,2,3,1,0,5,1,2];
  shape.setAttribute('fruitCut',new T.InstancedBufferAttribute(new Float32Array(pattern),1));
  const palette=[0xff8a13,0x9acb24,0xe41938,0xb34c90,0xffe691,0xff7541];
  const snack=new T.InstancedMesh(shape,material,pattern.length);
  pattern.forEach((id,i)=>{
    snack.setMatrixAt(i,new T.Matrix4().makeTranslation((i%4-1.5)*.365,2.156,(Math.floor(i/4)-1.5)*.365));
    snack.setColorAt(i,new T.Color(palette[id]));
  });
  snack.rotation.y=-Math.PI/4;
  snack.castShadow=snack.receiveShadow=true;
  return snack;
}
