import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {finishPortrait} from '../src/portrait-finish.js';
import {ShaderLib} from '../vendor/three.module.js';

const loader=new GLTFLoader();
let total=0;
for(const name of ['tsoi','aster','socrates','musk','dostoevsky','pasternak','kojima']){
  const bytes=await readFile(new URL('../assets/gallery/'+name+'.glb',import.meta.url));
  total+=bytes.length;
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  finishPortrait(scene);
  const roles=new Set();
  scene.traverse(node=>{
    if(!node.isMesh)return;
    const {geometry,material}=node;
    const role=material.name;
    roles.add(role);
    const {position,color,normal,uv}=geometry.attributes;
    assert.equal(position.count,color.count);
    assert.equal(position.count,normal.count);
    if(role==='Hair')assert.equal(position.count,uv.count);
    assert.ok(material.vertexColors);
    assert.ok(!material.map);
    assert.ok(geometry.index.array.every(i=>i<position.count));
    if(role==='Skin'){
      const shader={...ShaderLib.standard};
      material.onBeforeCompile(shader);
      assert.ok(shader.fragmentShader.includes('float incidence=dot('));
      assert.ok(material.color.r>material.color.b);
    }
  });
  assert.deepEqual(roles,new Set(['Eyes','Skin','Hair',...(['aster','kojima'].includes(name)?['Frames']:[])]));
}
console.log('All seven portraits loaded, geometry and materials OK.',total,'bytes');
