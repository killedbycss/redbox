import fs from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),three=pathToFileURL(root+'/vendor/three.module.js').href;
const source=fs.readFileSync(new URL('../src/head-motion.js',import.meta.url),'utf8').replace("'../vendor/three.module.js'",JSON.stringify(three));
const before=fs.readFileSync(new URL('./fixtures/head-motion-reference.js',import.meta.url),'utf8').replace("'../../vendor/three.module.js'",JSON.stringify(three));
const load=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const [old,newer]=await Promise.all([load(before),load(source)]);
const {GLTFLoader}=await import(pathToFileURL(root+'/vendor/addons/loaders/GLTFLoader.js').href);
const data=fs.readFileSync(new URL('../assets/bust.glb',import.meta.url));
const loader=new GLTFLoader();
const a=(await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'' )).scene;
const b=(await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'' )).scene;
const first=old.createHeadMotion(a),second=newer.createHeadMotion(b);
let comparisons=0;
const cases=Array.from({length:20},(_,i)=>[i*.73,i!==0,{orbit:i/19,finale:i/37,unfolding:i/25},{x:Math.sin(i),y:Math.cos(i)}]);
for(const t of [0,0,2.4,2.45,2.5,2.6,6.9,7.3,12,13.7]){
 const args=[t,t!==0,{orbit:.6,finale:0,unfolding:.1},{x:1,y:-1}];
 cases.push(args,args); // identical inputs must not change coordinates or normals.
}
for(let i=0;i<cases.length;i++){
 const args=cases[i];first.update(...args);second.update(...args);
 const aa=[],bb=[];a.traverse(n=>{if(n.isMesh)aa.push(n)});b.traverse(n=>{if(n.isMesh)bb.push(n)});
 aa.forEach((mesh,j)=>{for(const key of ['position','normal']){const x=mesh.geometry.attributes[key].array,y=bb[j].geometry.attributes[key].array;if(!Buffer.from(x.buffer,x.byteOffset,x.byteLength).equals(Buffer.from(y.buffer,y.byteOffset,y.byteLength)))throw Error('Mismatch '+i+' '+key);comparisons+=x.length;}
 });
}
console.log('Exact geometry/normal comparison passed:',comparisons,'float components across',cases.length,'updates');
if(process.argv.includes('--bench')){
 const timings=[[],[]];
 for(let i=0;i<120;i++){
  const args=[i*.173,true,{orbit:i/120,finale:0,unfolding:.2},{x:.3,y:-.2}];
  for(const j of i%2?[1,0]:[0,1]){
   const start=performance.now();[first,second][j].update(...args);
   timings[j].push(performance.now()-start);
  }
 }
 console.log(JSON.stringify(timings.map((times,i)=>{
  times.sort((a,b)=>a-b);return {version:i?'optimized':'original',p50:times[59],p95:times[113]};
 })));
}
