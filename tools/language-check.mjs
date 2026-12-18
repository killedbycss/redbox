import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {copy} from '../src/copy.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const languages=Object.keys(copy);
for(const file of ['index.html','en/index.html']){
  const pickers=[...read(file).matchAll(/<select id="(?:read-)?language">(.*?)<\/select>/gs)];
  assert.equal(pickers.length,2);
  for(const [,body] of pickers){
    const options=[...body.matchAll(/value="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(options.sort(),[...languages].sort());
  }
}
const opening=read('src/opening.js').split('  let progress=')[0];
function check(value,reference,path){
  if(Array.isArray(reference)){
    assert.equal(value.length,reference.length,path);
    reference.forEach((v,i)=>check(value[i],v,path+'.'+i));
  }else assert.ok(typeof value==='string'&&value.trim(),path);
}
for(const [lang,t] of Object.entries(copy)){
  for(const [key,value] of Object.entries(copy.en))check(t[key],value,lang+'.'+key);
  assert.ok(t.features[1].includes(t.warning),lang);
  const html={lang:'ru'};
  const grid={setAttribute(key,value){this[key]=value;}};
  runInNewContext(opening+'})();',{URLSearchParams,location:{search:'?lang='+lang},navigator:{languages:['en']},document:{documentElement:html,createElement:()=>grid}});
  assert.equal(html.lang,lang);
  assert.equal(html.dir,lang==='ar'?'rtl':'ltr');
  assert.ok(!grid['aria-label'].includes('undefined'));
  if(t.camera){
    for(const key of ['end','screen-spread','unfold','box','scroll','snap','clap'])assert.ok(t.camera.prompts[key],lang+'.'+key);
    for(const key of ['spread','up','down','snap','touch','clap'])assert.ok(t.camera.signals[key],lang+'.'+key);
  }
}
console.log(languages.length+' languages: menus, opening, text, gesture prompts OK');
