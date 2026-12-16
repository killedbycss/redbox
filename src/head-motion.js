import * as THREE from '../vendor/three.module.js';

// Deform the continuous neck and facial surface from immutable rest coordinates.
export function createHeadMotion(figure,options={}) {
  figure.updateMatrixWorld(true);
  const eyeBounds = new Map();
  const eyeSide = name => /^Eye[ _]aperture[ _]([LR])(?:_|$)/.exec(name)?.[1];
  figure.traverse(node => {
    const side = eyeSide(node.name);
    if (!side) return;
    if (!eyeBounds.has(side)) eyeBounds.set(side,new THREE.Box3());
    eyeBounds.get(side).expandByObject(node,true);
  });
  const eyes = [...eyeBounds.values()].map(bounds => ({
    center:bounds.getCenter(new THREE.Vector3()),size:bounds.getSize(new THREE.Vector3()),
  }));
  const center = new THREE.Vector3();
  for (const eye of eyes) center.add(eye.center);
  center.multiplyScalar(1/Math.max(1,eyes.length));
  const pivot = new THREE.Vector3(center.x, center.y-.26, center.z-.18);
  const meshes = [];
  const point = new THREE.Vector3();
  figure.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.geometry = mesh.geometry.clone();
    const geometry = mesh.geometry;
    const positions = geometry.attributes.position;
    const normals = geometry.attributes.normal;
    const rest = new Float32Array(positions.count*3);
    const restNormals = new Float32Array(positions.count*3);
    const weights = new Float32Array(positions.count);
    const lids = new Float32Array(positions.count);
    const brow = new Float32Array(positions.count);
    const lips = new Float32Array(positions.count);
    const breath = new Float32Array(positions.count);
    const eyeMesh = /^Eye[ _]aperture/.test(mesh.name);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for(let i=0;i<positions.count;i++) {
      point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
      rest.set([point.x,point.y,point.z],i*3);
      weights[i] = THREE.MathUtils.smoothstep(point.y,center.y-.58,center.y-.21);
      if (!eyeMesh) {
        for(const eye of eyes) {
          const dx = (point.x-eye.center.x)/(eye.size.x*.62);
          const dy = (point.y-eye.center.y)/(eye.size.y*.61);
          const front = THREE.MathUtils.smoothstep(point.z,eye.center.z-.015,eye.center.z+.035);
          const mask = Math.exp(-dx*dx*2)*(1-THREE.MathUtils.smoothstep(Math.abs(dy),.65,1.20))*front;
          lids[i] += THREE.MathUtils.clamp(eye.center.y-point.y,-.034,.022)*mask;
        }
      }
      const frontFace = THREE.MathUtils.smoothstep(point.z,center.z-.02,center.z+.06);
      brow[i] = Math.exp(-(((point.y-center.y-.070)/.045)**2))
        *Math.exp(-(((point.x-center.x)/.19)**2))*frontFace;
      lips[i] = Math.exp(-(((point.y-center.y+.29)/.055)**2))
        *Math.exp(-(((point.x-center.x)/.16)**2))*frontFace;
      breath[i] = Math.exp(-(((point.y-center.y+1.50)/.75)**2));
      point.fromBufferAttribute(normals,i).applyMatrix3(normalMatrix).normalize();
      restNormals.set([point.x,point.y,point.z],i*3);
    }
    meshes.push({mesh,positions,normals,rest,restNormals,weights,lids,brow,lips,breath,eyeMesh,
      eye: eyeMesh ? eyeBounds.get(eyeSide(mesh.name)).getCenter(new THREE.Vector3()) : null,
      fixedNormalsReady:false,
      inverse: mesh.matrixWorld.clone().invert(),
      inverseNormal: new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld.clone().invert())});
    positions.setUsage(THREE.DynamicDrawUsage);
    normals.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  });
  function blinkAt(time) {
    // Uneven pauses, with a quick close and a softer reopening.
    const phase = time%13.7;
    let blink = 0;
    for(const start of [2.4,6.8,7.22,11.9]) {
      const t = phase-start;
      if(t>=0 && t<.32) blink = Math.max(blink,t<.10 ?
        THREE.MathUtils.smoothstep(t,0,.10) : 1-THREE.MathUtils.smoothstep(t,.10,.32));
    }
    return blink;
  }
  const stateUniform={value:new THREE.Vector4()},extraUniform={value:new THREE.Vector3()};
  if(options.gpu)for(const item of meshes){
    const {mesh,rest,weights,lids,brow,lips,breath}=item;
    const mask=new Float32Array(weights.length*4);
    for(let i=0;i<weights.length;i++)mask.set([weights[i],lids[i],brow[i],lips[i]],i*4);
    mesh.geometry.setAttribute('rbHeadRest',new THREE.BufferAttribute(rest,3));
    mesh.geometry.setAttribute('rbHeadMask',new THREE.BufferAttribute(mask,4));
    mesh.geometry.setAttribute('rbBreath',new THREE.BufferAttribute(breath,1));
    mesh.material=mesh.material.clone();
    const hook=shader=>{
      Object.assign(shader.uniforms,{
        rbHeadState:stateUniform,rbHeadExtra:extraUniform,rbHeadPivot:{value:pivot},
        rbHeadEye:{value:item.eye??new THREE.Vector3()},rbEye:{value:item.eyeMesh},
        rbHeadInverse:{value:item.inverse},rbHeadNormalWorld:{value:item.inverseNormal.clone().invert()},
        rbHeadNormalInverse:{value:item.inverseNormal},
      });
      shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
        attribute vec3 rbHeadRest;attribute vec4 rbHeadMask;attribute float rbBreath;
        uniform vec4 rbHeadState;uniform vec3 rbHeadExtra,rbHeadPivot,rbHeadEye;
        uniform mat4 rbHeadInverse;uniform mat3 rbHeadNormalWorld,rbHeadNormalInverse;uniform bool rbEye;
        vec3 rbTurn(vec3 p,float yaw,float nod){
          float c=cos(yaw),s=sin(yaw),cp=cos(nod),sp=sin(nod);
          vec3 a=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);
          return vec3(a.x,cp*a.y-sp*a.z,sp*a.y+cp*a.z);
        }
        vec3 rbPosition(){
          vec3 p=rbHeadRest-rbHeadPivot;
          if(rbEye){
            vec3 e=rbTurn(rbHeadRest-rbHeadEye,rbHeadState.w,rbHeadExtra.x);
            e.y*=1.-rbHeadState.z*.96;p=e+rbHeadEye-rbHeadPivot;
          }else{
            p.y+=rbHeadMask.y*rbHeadState.z-rbHeadMask.z*.006*rbHeadExtra.y+rbBreath*rbHeadExtra.z*.35;
            p.z+=rbHeadMask.w*.004*rbHeadExtra.y+rbBreath*rbHeadExtra.z;
          }
          return (rbHeadInverse*vec4(rbTurn(p,rbHeadState.x*rbHeadMask.x,rbHeadState.y*rbHeadMask.x)+rbHeadPivot,1.)).xyz;
        }
        vec3 rbNormal(vec3 localNormal){
          vec3 n=rbHeadNormalWorld*localNormal;
          if(rbEye)n=rbTurn(n,rbHeadState.w,rbHeadExtra.x);
          return normalize(rbHeadNormalInverse*rbTurn(n,rbHeadState.x*rbHeadMask.x,rbHeadState.y*rbHeadMask.x));
        }`)
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=rbNormal(objectNormal);')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=rbPosition();');
    };
    mesh.material.userData.headMotion=hook;
    mesh.material.onBeforeCompile=hook;
    mesh.material.customProgramCacheKey=()=>`head-gpu-${item.eyeMesh}`;
    mesh.userData.headMotion=hook;
    // Immutable GPU buffers replace per-frame position/normal uploads.
    item.positions.setUsage(THREE.StaticDrawUsage);item.normals.setUsage(THREE.StaticDrawUsage);
    // The packed attributes retain everything the GPU needs. Release CPU-only
    // deformation arrays instead of keeping a second copy for the whole visit.
    item.restNormals=item.weights=item.lids=item.brow=item.lips=item.breath=null;
  }
  const previous=new Float64Array(7);
  let applied=false;
  function update(seconds, enabled, state = {orbit:0,finale:0}, gaze = {x:0,y:0}) {
    const fade = THREE.MathUtils.smoothstep(seconds,0,1.5);
    const settling = 1-THREE.MathUtils.smoothstep(state.unfolding??0,.25,.75);
    const turn=(1-settling)*(1-THREE.MathUtils.smoothstep(state.finale,0,.35));
    const glance=-.093*Math.sin(2*Math.PI*state.orbit)+.028*Math.sin(seconds*.67);
    const yaw = enabled ? fade*(turn*glance+settling*THREE.MathUtils.clamp(.08*Math.sin(seconds*.39)+.025*Math.sin(seconds*.79)+gaze.x*.14,-.22,.22)) : 0;
    const nod = enabled ? settling*fade*(.026*Math.sin(seconds*.51)+gaze.y*.055) : 0;
    const blink = enabled ? blinkAt(seconds) : 0;
    const eyeYaw = enabled ? gaze.x*.085 : 0;
    const eyePitch = enabled ? gaze.y*.045 : 0;
    const ec = Math.cos(eyeYaw), es = Math.sin(eyeYaw);
    const pc = Math.cos(eyePitch), ps = Math.sin(eyePitch);
    const tension = enabled ? THREE.MathUtils.smoothstep(Math.sin(seconds*.29),.35,.90)*settling : 0;
    const breathing = enabled ? .008*Math.sin(seconds*1.35) : 0;
    if(applied&&Object.is(previous[0],yaw)&&Object.is(previous[1],nod)
      &&Object.is(previous[2],blink)&&Object.is(previous[3],eyeYaw)&&Object.is(previous[4],eyePitch)
      &&Object.is(previous[5],tension)&&Object.is(previous[6],breathing))return;
    previous[0]=yaw;previous[1]=nod;previous[2]=blink;previous[3]=eyeYaw;
    previous[4]=eyePitch;previous[5]=tension;previous[6]=breathing;applied=true;
    if(options.gpu){stateUniform.value.set(yaw,nod,blink,eyeYaw);extraUniform.value.set(eyePitch,tension,breathing);return;}
    const yawCos=Math.cos(yaw),yawSin=Math.sin(yaw),nodCos=Math.cos(nod),nodSin=Math.sin(nod);
    for(const item of meshes) {
      const {rest,restNormals,weights,lids,positions,normals} = item;
      const output=positions.array,normalOutput=normals.array;
      const e=item.inverse.elements,n=item.inverseNormal.elements;
      for(let i=0;i<positions.count;i++) {
        const k=i*3, angle=yaw*weights[i], pitch=nod*weights[i];
        const weight=weights[i];
        const c=weight===0?1:weight===1?yawCos:Math.cos(angle);
        const s=weight===0?0:weight===1?yawSin:Math.sin(angle);
        const cp=weight===0?1:weight===1?nodCos:Math.cos(pitch);
        const sp=weight===0?0:weight===1?nodSin:Math.sin(pitch);
        let x=rest[k]-pivot.x, y=rest[k+1]-pivot.y, z=rest[k+2]-pivot.z;
        if(item.eyeMesh) {
          const ex = rest[k]-item.eye.x;
          const ey = rest[k+1]-item.eye.y;
          const ez = rest[k+2]-item.eye.z;
          const rotatedZ = -es*ex+ec*ez;
          x = ec*ex+es*ez+item.eye.x-pivot.x;
          y = (pc*ey-ps*rotatedZ)*(1-blink*.96)+item.eye.y-pivot.y;
          z = ps*ey+pc*rotatedZ+item.eye.z-pivot.z;
        }
        else {
          y += lids[i]*blink - item.brow[i]*.006*tension;
          z += item.lips[i]*.004*tension + item.breath[i]*breathing;
          y += item.breath[i]*breathing*.35;
        }
        const rx=c*x+s*z, rz=-s*x+c*z;
        const px=rx+pivot.x,py=cp*y-sp*rz+pivot.y,pz=sp*y+cp*rz+pivot.z;
        const w=1/(e[3]*px+e[7]*py+e[11]*pz+e[15]);
        output[k]=(e[0]*px+e[4]*py+e[8]*pz+e[12])*w;
        output[k+1]=(e[1]*px+e[5]*py+e[9]*pz+e[13])*w;
        output[k+2]=(e[2]*px+e[6]*py+e[10]*pz+e[14])*w;
        // Breathing translates these vertices; their normal never rotates.
        // Calculate it once using the original math to retain exact rounding.
        if(weight===0&&!item.eyeMesh&&item.fixedNormalsReady)continue;
        x=restNormals[k]; y=restNormals[k+1]; z=restNormals[k+2];
        if(item.eyeMesh) {
          const ez = -es*x+ec*z;
          x = ec*x+es*z;
          z = ps*y+pc*ez;
          y = pc*y-ps*ez;
        }
        const nx=c*x+s*z, nz=-s*x+c*z;
        const ny=cp*y-sp*nz,normalZ=sp*y+cp*nz;
        const lx=n[0]*nx+n[3]*ny+n[6]*normalZ;
        const ly=n[1]*nx+n[4]*ny+n[7]*normalZ;
        const lz=n[2]*nx+n[5]*ny+n[8]*normalZ;
        const scale=1/(Math.sqrt(lx*lx+ly*ly+lz*lz)||1);
        normalOutput[k]=lx*scale;
        normalOutput[k+1]=ly*scale;
        normalOutput[k+2]=lz*scale;
      }
      positions.needsUpdate = normals.needsUpdate = true;
      item.fixedNormalsReady=true;
    }
  }
  return {update};
}
