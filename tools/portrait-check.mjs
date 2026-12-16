import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../vendor/addons/loaders/GLTFLoader.js';
import {finishPortrait} from '../src/portrait-finish.js?v=9';
import {registerPortrait} from '../src/portrait-registration.js?v=9';
import {TextureLoader,ShaderLib} from '../vendor/three.module.js';

import {portraitSlots,portraitAzimuth,portraitStudio} from '../src/portrait-gallery.js';
const sequence=['aster','tsoi','kojima','pasternak','dostoevsky','musk','socrates'];
for(const [step,name] of sequence.entries()){
  const slot=portraitSlots.indexOf(name);
  assert.ok(slot>=0);
  const center=portraitAzimuth(slot);
  assert.ok(Math.abs(center+2*Math.PI*step/7)<1e-7);
  assert.ok(portraitAzimuth(slot,-.32)>=center&&portraitAzimuth(slot,.32)<center);
  assert.equal(portraitStudio(name,slot,0).children.length,4);
}
const loader=new GLTFLoader();
// The browser handles JPEG decoding. Exercise the real cache, URLs and shader
// path here without requiring DOM APIs or a GPU.
const images=new Set();
TextureLoader.prototype.loadAsync=async url=>{
  assert.ok(!images.has(url),'Repeated texture load');
  images.add(url);
  const data=await readFile(new URL(url));
  assert.equal(data.readUInt16BE(0),0xffd8);
  return {url};
};
let total=0;
for(const name of ['tsoi','aster','socrates','musk','dostoevsky','pasternak','kojima']){
  const bytes=await readFile(new URL('../assets/gallery/'+name+'.glb',import.meta.url));
  total+=bytes.length;
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const source=await registerPortrait(name);
  assert.ok(source?.texture);
  const atlas=!['musk','dostoevsky'].includes(name);
  assert.equal(!!source.atlas,atlas);
  finishPortrait(scene,source);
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
    if(role==='Skin'||role==='Eyes'){
      const shader={...ShaderLib.standard,uniforms:{}};
      material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.sourcePortrait.value,source.texture);
      assert.ok(shader.fragmentShader.includes('registerSurface(diffuseColor.rgb,headSpace)'));
      if(atlas){
        assert.deepEqual(shader.uniforms.eyes.value,source.atlas[0]);
        assert.deepEqual(shader.uniforms.anchors.value,source.atlas[1]);
      }
    }
    if(role==='Skin'){
      const shader={...ShaderLib.standard,uniforms:{}};
      material.onBeforeCompile(shader);
      assert.ok(shader.fragmentShader.includes('float incidence=dot('));
      assert.ok(material.color.r>material.color.b);
    }
  });
  assert.deepEqual(roles,new Set(['Eyes','Skin','Hair',...(['aster','kojima'].includes(name)?['Frames']:[])]));
}
assert.equal(images.size,3);
console.log('All seven portraits loaded, geometry and materials OK.',total,'bytes');
