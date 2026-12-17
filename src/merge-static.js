import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/addons/utils/BufferGeometryUtils.js';

// Bake only rigid meshes into the group's local coordinates. Materials,
// normals, UVs and shadow participation are preserved; animated and instanced
// objects retain their own draw path.
export function mergeStatic(root){
  if(new URLSearchParams(location.search).get('batch')==='off')return;
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(),groups=new Map();
  root.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||Array.isArray(mesh.material))return;
    const geometry=mesh.geometry;
    if(geometry.morphAttributes.position)return;
    const signature=Object.keys(geometry.attributes).sort().map(key=>key+geometry.attributes[key].itemSize).join(',');
    const key=[mesh.material.id,mesh.castShadow,mesh.receiveShadow,mesh.renderOrder,signature].join('|');
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);
  });
  for(const meshes of groups.values()){
    if(meshes.length<2)continue;
    const indexed=meshes.some(mesh=>mesh.geometry.index);
    const geometries=meshes.map(mesh=>{
      const geometry=mesh.geometry.clone();
      // Keep shared vertices. Only a non-indexed member of a mixed batch
      // needs an identity index to preserve the original triangle order.
      if(indexed&&!geometry.index){
        const count=geometry.attributes.position.count;
        const Index=count>65534?Uint32Array:Uint16Array;
        const indices=new Index(count);
        for(let i=0;i<count;i++)indices[i]=i;
        geometry.setIndex(new T.BufferAttribute(indices,1));
      }
      geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
      return geometry;
    });
    const geometry=mergeGeometries(geometries);
    geometries.forEach(geo=>geo.dispose());
    if(!geometry)continue;
    const reference=meshes[0],merged=new T.Mesh(geometry,reference.material);
    merged.castShadow=reference.castShadow;merged.receiveShadow=reference.receiveShadow;merged.renderOrder=reference.renderOrder;
    merged.name='Static '+(root.name||'set');
    meshes.forEach(mesh=>mesh.removeFromParent());root.add(merged);
  }
}
