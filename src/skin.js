import * as THREE from '../vendor/three.module.js';

// Blend rigid bone transforms as dual quaternions to retain shoulder volume.
const functions = `
#ifdef USE_SKINNING
vec4 skinProduct(vec4 a, vec4 b) {
  return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));
}
vec4 skinRotation(mat4 m) {
  vec4 q;
  float trace=m[0][0]+m[1][1]+m[2][2];
  if(trace>0.0) {
    float s=sqrt(trace+1.0)*2.0;
    q=vec4((m[1][2]-m[2][1])/s,(m[2][0]-m[0][2])/s,(m[0][1]-m[1][0])/s,.25*s);
  } else if(m[0][0]>m[1][1] && m[0][0]>m[2][2]) {
    float s=sqrt(1.0+m[0][0]-m[1][1]-m[2][2])*2.0;
    q=vec4(.25*s,(m[1][0]+m[0][1])/s,(m[2][0]+m[0][2])/s,(m[1][2]-m[2][1])/s);
  } else if(m[1][1]>m[2][2]) {
    float s=sqrt(1.0+m[1][1]-m[0][0]-m[2][2])*2.0;
    q=vec4((m[1][0]+m[0][1])/s,.25*s,(m[2][1]+m[1][2])/s,(m[2][0]-m[0][2])/s);
  } else {
    float s=sqrt(1.0+m[2][2]-m[0][0]-m[1][1])*2.0;
    q=vec4((m[2][0]+m[0][2])/s,(m[2][1]+m[1][2])/s,.25*s,(m[0][1]-m[1][0])/s);
  }
  return normalize(q);
}
vec3 skinTurn(vec4 q,vec3 p) {
  return p+2.0*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
#endif
`;

export function applySkin(shader) {
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\n'+functions)
    .replace('#include <skinbase_vertex>',`
      #include <skinbase_vertex>
      #ifdef USE_SKINNING
        float rigidArm=smoothstep(1.05,1.50,abs((bindMatrix*vec4(position,1.0)).x+.15));
        mat4 linearSkin=boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w;
        vec4 skinReal=vec4(0.0),skinDual=vec4(0.0);
        bool needsRigid=rigidArm>0.0;
        #ifdef USE_TANGENT
          needsRigid=true;
        #endif
        if(needsRigid){
        vec4 qx=skinRotation(boneMatX);
        vec4 qy=skinRotation(boneMatY);
        vec4 qz=skinRotation(boneMatZ);
        vec4 qw=skinRotation(boneMatW);
        if(dot(qx,qy)<0.0) qy=-qy;
        if(dot(qx,qz)<0.0) qz=-qz;
        if(dot(qx,qw)<0.0) qw=-qw;
        skinReal=qx*skinWeight.x+qy*skinWeight.y+qz*skinWeight.z+qw*skinWeight.w;
        skinDual=.5*(skinProduct(vec4(boneMatX[3].xyz,0),qx)*skinWeight.x
                        +skinProduct(vec4(boneMatY[3].xyz,0),qy)*skinWeight.y
                        +skinProduct(vec4(boneMatZ[3].xyz,0),qz)*skinWeight.z
                        +skinProduct(vec4(boneMatW[3].xyz,0),qw)*skinWeight.w);
        float skinLength=max(length(skinReal),1e-8);
        skinReal/=skinLength;
        skinDual/=skinLength;
        skinDual-=skinReal*dot(skinReal,skinDual);
        }
      #endif
    `)
    .replace('#include <skinnormal_vertex>',`
      #ifdef USE_SKINNING
        vec3 linearNormal=mat3(bindMatrixInverse*linearSkin*bindMatrix)*objectNormal;
        if(rigidArm>0.0){
          vec3 rigidNormal=mat3(bindMatrixInverse)*skinTurn(skinReal,mat3(bindMatrix)*objectNormal);
          objectNormal=mix(linearNormal,rigidNormal,rigidArm);
        }else objectNormal=linearNormal;
        #ifdef USE_TANGENT
          objectTangent=mat3(bindMatrixInverse)*skinTurn(skinReal,mat3(bindMatrix)*objectTangent);
        #endif
      #endif
    `)
    .replace('#include <skinning_vertex>',`
      #ifdef USE_SKINNING
        if(rigidArm>0.0){
        vec3 skinPoint=(bindMatrix*vec4(transformed,1.0)).xyz;
        vec4 conjugate=vec4(-skinReal.xyz,skinReal.w);
        vec3 offset=2.0*skinProduct(skinDual,conjugate).xyz;
        vec3 rigidPosition=(bindMatrixInverse*vec4(skinTurn(skinReal,skinPoint)+offset,1.0)).xyz;
        vec3 linearPosition=(bindMatrixInverse*linearSkin*vec4(skinPoint,1.0)).xyz;
        transformed=mix(linearPosition,rigidPosition,rigidArm);
        }else{
          vec3 skinPoint=(bindMatrix*vec4(transformed,1.0)).xyz;
          transformed=(bindMatrixInverse*linearSkin*vec4(skinPoint,1.0)).xyz;
        }
      #endif
    `);
}

export function skinShadows(mesh) {
  mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  mesh.customDistanceMaterial=new THREE.MeshDistanceMaterial();
  const compile=shader=>{mesh.userData.headMotion?.(shader);applySkin(shader);};
  mesh.customDepthMaterial.onBeforeCompile=compile;
  mesh.customDistanceMaterial.onBeforeCompile=compile;
}
