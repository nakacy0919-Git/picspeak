import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import vm from 'node:vm';
const out=resolve('dist-pages');
async function walk(dir){const paths=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=join(dir,entry.name);if(entry.isDirectory())paths.push(...await walk(p));else paths.push(p);}return paths;}
test('only static public files and headers are published; free-plan bounds',async()=>{
 const files=await walk(out);
 assert.ok(files.length<=20000);
 for(const f of files){const rel=f.slice(out.length+1);assert.ok(!/(^|\/)(?:\.git|\.github|tests|scripts|supabase|api|functions|node_modules|_worker\.js|\.env)(\/|$)/.test(rel),rel);assert.ok((await stat(f)).size<=25*1024*1024,rel);}
 assert.match(await readFile(join(out,'_headers'),'utf8'),/\/data\/\*[\s\S]*Cache-Control: public, max-age=300/);
 assert.ok((await stat(join(out,'404.html'))).isFile());
});
test('all local HTML script, stylesheet and image references exist in output',async()=>{
 const files=(await walk(out)).filter(f=>f.endsWith('.html'));
 const missing=[];
 for(const file of files){
   const html=await readFile(file,'utf8');const relative=file.slice(out.length+1);
   for(const match of html.matchAll(/<(script|link|img|source)\b[^>]*?\b(src|href)=["']([^"'<>]+)["']/gi)){
     const val=match[3];if(/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(val)||val.includes('${'))continue;
     const url=new URL(val,'https://static.example/'+relative);
     if(!/\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|ico|gif|woff2?|mp3|mp4|webmanifest|avif|wav|ogg)$/i.test(url.pathname))continue;
     const path=join(out,decodeURIComponent(url.pathname));
     try{assert.ok((await stat(path)).isFile());}catch{missing.push(relative+' -> '+val);}
   }
 }
 assert.deepEqual(missing,[]);
});
test('public theme catalog references present in static release',async()=>{
 const catalog=JSON.parse(await readFile(join(out,'data/theme_catalog.json'),'utf8'));
 let count=0;
 for(const row of catalog){for(const key of ['imageSrc','imageSrcA','imageSrcB']){
   const value=row[key];if(typeof value!=='string'||!value.startsWith('assets/'))continue;
   assert.ok((await stat(join(out,value))).isFile(),value);count++;
 }}
 assert.ok(count>100);
});
test('Classroom launch bridge permits old and clean Pages routes, rejects wrong route',async()=>{
 const source=await readFile(join(out,'bridge/copeak-lms-bridge.js'),'utf8');
 function launch(path,mode){
   let messageListener=false;let messages=[];
   const context={URLSearchParams,location:{pathname:path,hash:'#copeak_assignment=11111111-1111-1111-1111-111111111111&copeak_origin=https%3A%2F%2Fclassroom.example&copeak_mode='+mode+'&copeak_content=301&copeak_level=elementary&copeak_time=30'},document:{createElement:()=>({setAttribute(){},style:{},replaceChildren(){}}),createTextNode:t=>t,body:{append(){}}},window:{opener:{postMessage:(msg,origin)=>messages.push({msg,origin})},addEventListener:(event)=>{if(event==='message')messageListener=true;},setInterval:()=>1,setTimeout:()=>1},console};
   vm.runInNewContext(source,context);return {messageListener,messages};
 }
 for(const [mode,path] of [['snapshot','play'],['mosaic','play'],['detective','play'],['oralquest','play'],['story','story'],['picflash','picflash']]){
   for(const route of ['/'+path,'/'+path+'.html']){const r=launch(route,mode);assert.equal(r.messageListener,true,mode+route);assert.equal(r.messages[0].msg.type,'copeak-picspeak-ready');assert.equal(r.messages[0].origin,'https://classroom.example');}
 }
 for(const route of ['/badplay.html','/nested/play.html','/story','/play/'])assert.equal(launch(route,'snapshot').messageListener,false,route);
});

test('Pages embeds public content hashes and cache-busts loader HTML references',async()=>{
 const {createHash}=await import('node:crypto');
 const source=await readFile(join(out,'js/public-lesson-cache.js'),'utf8');
 const first=source.split('\n')[0];
 assert.match(first,/^globalThis\.PICSPEAK_LESSON_VERSIONS=/);
 const versions=JSON.parse(first.slice('globalThis.PICSPEAK_LESSON_VERSIONS='.length,-1));
 assert.ok(Object.keys(versions).length>100);
 for(const [path,hash] of Object.entries(versions)){
   assert.match(path,/^\/data\/.*\.json$/);
   const text=(await readFile(join(out,path.slice(1)),'utf8')).replace(/^\uFEFF/,'');
   assert.equal(hash,createHash('sha256').update(text,'utf8').digest('hex'),path);
 }
 const loaderHash=createHash('sha256').update(source,'utf8').digest('hex');
 for(const name of ['play.html','story.html','picflash.html']){
   const html=await readFile(join(out,name),'utf8');
   assert.ok(html.includes('js/public-lesson-cache.js?v='+loaderHash),name);
 }
});

test('Pages media worker is static, content-pinned and opt-in on learning pages',async()=>{
 const {createHash}=await import('node:crypto');
 const source=await readFile(join(out,'picspeak-media-sw.js'),'utf8');
 const first=source.split('\n')[0];
 const prefix='self.PICSPEAK_MEDIA_MANIFEST=';
 assert.ok(first.startsWith(prefix));
 const map=JSON.parse(first.slice(prefix.length,-1));
 assert.ok(Object.keys(map).length>1000);
 for(const [path,[hash,size]] of Object.entries(map)){
  assert.match(path,/^\/assets\/(images\/|home\/main-hd\.)/);
  const bytes=await readFile(join(out,path.slice(1)));
  assert.equal(bytes.length,size);assert.ok(size<=512*1024);
  assert.equal(hash,createHash('sha256').update(bytes).digest('hex'));
 }
 for(const page of ['play.html','story.html','picflash.html']){
  const html=await readFile(join(out,page),'utf8');
  assert.match(html,/src="\/js\/picspeak-media-register\.js\?v=[a-f0-9]{64}"/);
  assert.match(html,/src="js\/public-media-config\.js\?v=[a-f0-9]{64}"/);
 }
 assert.match(await readFile(join(out,'_headers'),'utf8'),/\/picspeak-media-sw\.js\s+Cache-Control: no-cache/);
});
