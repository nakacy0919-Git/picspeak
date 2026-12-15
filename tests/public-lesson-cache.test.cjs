const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx={URL,URLSearchParams,setTimeout,clearTimeout};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/public-lesson-cache.js','utf8'),ctx);
const {createLoader,keyFor,createStorage}=ctx.PicSpeakPublicLessonCache;
const origin='https://picspeak.example';
const url='data/themes/301.json';
function fixture(){
  let clock=1000,calls=0,body='{"words":["one","two"]}',status=200;
  const disk=new Map();
  const storage={get:async key=>disk.get(key),put:async entry=>disk.set(entry.key,entry)};
  const fetcher=async(path,options)=>{calls++;assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-cache');return {ok:status===200,status,text:async()=>body};};
  return {disk,storage,loader:(extra={})=>createLoader({origin,fetcher,storage,now:()=>clock,...extra}),
    advance:ms=>clock+=ms,calls:()=>calls,body:v=>body=v,status:v=>status=v};
}
test('public allowlist excludes API, authentication, external URLs and arbitrary query parameters',()=>{
  assert.equal(keyFor(url,origin),'/data/themes/301.json');
  assert.equal(keyFor('data/theme_catalog.json?v=20261215',origin),'/data/theme_catalog.json?v=20261215');
  for(const path of ['/api/results','/data/students.json','/data/themes/301.json?token=private','https://other.example/data/themes/301.json','/data/themes/301.json#private'])assert.equal(keyFor(path,origin),null);
});
test('simultaneous consumers share a network request but get independent parsed objects',async()=>{
  const f=fixture(),loader=f.loader();
  const [a,b]=await Promise.all([loader.load(url),loader.load(url)]);
  a.words.reverse();assert.equal(b.words[0],'one');assert.equal(f.calls(),1);
});
test('a new page uses persistent content without a network request',async()=>{
  const f=fixture();await f.loader().load(url);const b=await f.loader().load(url);
  assert.equal(b.words[0],'one');assert.equal(f.calls(),1);
});
test('expired catalog is validated after five minutes; lesson details expire after thirty minutes',async()=>{
  const f=fixture();await f.loader().load('data/theme_catalog.json');await f.loader().load(url);
  f.advance(300001);f.body('{"words":["updated"]}');
  assert.equal((await f.loader().load('data/theme_catalog.json')).words[0],'updated');
  assert.equal((await f.loader().load(url)).words[0],'one');
  f.advance(1500000);assert.equal((await f.loader().load(url)).words[0],'updated');
  assert.equal(f.calls(),4);
});
test('versioned URLs are isolated',async()=>{
  const f=fixture();await f.loader().load(url+'?v=1');await f.loader().load(url+'?v=2');assert.equal(f.calls(),2);
});
test('classroom ignores old disk cache but reuses its own freshly validated page data',async()=>{
  const f=fixture();await f.loader().load(url);f.body('{"words":["fresh"]}');
  const l=f.loader({forceFresh:()=>true});
  assert.equal((await l.load(url)).words[0],'fresh');assert.equal((await l.load(url)).words[0],'fresh');assert.equal(f.calls(),2);
});
test('storage denial is nonfatal',async()=>{
  const f=fixture(),l=f.loader({storage:{get:async()=>{throw Error('denied')},put:async()=>{throw Error('quota')}}});
  assert.equal((await l.load(url)).words[0],'one');assert.equal((await l.load(url)).words[0],'one');assert.equal(f.calls(),1);
  assert.equal(await createStorage(null).get('/data/themes/301.json'),null);
});
test('malformed JSON and HTTP failure are not cached and can be retried',async()=>{
  const f=fixture(),l=f.loader();f.body('<html>');await assert.rejects(l.load(url));assert.equal(f.disk.size,0);
  f.status(404);await assert.rejects(l.load(url),e=>e.status===404);assert.equal(f.disk.size,0);
  f.status(200);f.body('{"words":["valid"]}');assert.equal((await l.load(url)).words[0],'valid');assert.equal(f.calls(),3);
});
test('expired content is not silently served during an outage',async()=>{
  const f=fixture();await f.loader().load(url);f.advance(1800001);f.status(503);
  await assert.rejects(f.loader().load(url),e=>e.status===503);
});
test('oversized lesson does not fill the persistent cache',async()=>{
  const f=fixture();f.body(JSON.stringify({text:'a'.repeat(300000)}));await f.loader().load(url);assert.equal(f.disk.size,0);
});

test('public fetches are capped at four simultaneous requests',async()=>{
  let active=0,peak=0;
  const loader=createLoader({origin,storage:{get:async()=>null,put:async()=>{}},fetcher:async()=>{
    active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,10));active--;
    return {ok:true,text:async()=>'{}'};
  }});
  await Promise.all(Array.from({length:12},(_,i)=>loader.load('data/themes/t'+i+'.json')));
  assert.equal(peak,4);
});
test('overload response pauses subsequent requests until Retry-After',async()=>{
  let clock=1000,calls=0;
  const loader=createLoader({origin,now:()=>clock,storage:{get:async()=>null,put:async()=>{}},fetcher:async()=>{
    calls++;return calls===1?{ok:false,status:429,headers:{get:()=> '30'}}:{ok:true,text:async()=>'{}'};
  }});
  await assert.rejects(loader.load('data/themes/a.json'),e=>e.status===429);
  await assert.rejects(loader.load('data/themes/b.json'),e=>e.status===429);
  assert.equal(calls,1);
  clock+=30001;
  await loader.load('data/themes/b.json');assert.equal(calls,2);
});

const {createHash}=require('node:crypto');
const hashText=async text=>createHash('sha256').update(text).digest('hex');
const versionOf=async text=>({'/data/themes/301.json':await hashText(text)});
test('verified unchanged content survives the old TTL across pages',async()=>{
  const f=fixture(),versions=await versionOf('{"words":["one","two"]}');
  await f.loader({versions,hashText}).load(url);
  f.advance(2*24*60*60*1000);
  assert.equal((await f.loader({versions,hashText}).load(url)).words[0],'one');
  assert.equal(f.calls(),1);
});
test('changed release version fetches the changed content immediately',async()=>{
  const f=fixture();
  await f.loader({versions:await versionOf('{"words":["one","two"]}'),hashText}).load(url);
  const updated='{"words":["new"]}';f.body(updated);
  assert.equal((await f.loader({versions:await versionOf(updated),hashText}).load(url)).words[0],'new');
  assert.equal(f.calls(),2);
});
test('mismatched response is never stored under a release hash',async()=>{
  const f=fixture(),versions=await versionOf('{"words":["old"]}');
  const l=f.loader({versions,hashText});
  assert.equal((await l.load(url)).words[0],'one');
  assert.equal(f.disk.size,0);
  await l.load(url);assert.equal(f.calls(),2);
});
test('Classroom does not reuse release-pinned disk cache',async()=>{
  const f=fixture(),versions=await versionOf('{"words":["one","two"]}');
  await f.loader({versions,hashText}).load(url);
  f.body('{"words":["fresh"]}');
  const l=f.loader({versions,hashText,forceFresh:()=>true});
  assert.equal((await l.load(url)).words[0],'fresh');
  assert.equal((await l.load(url)).words[0],'fresh');
  assert.equal(f.calls(),2);
});
test('unavailable hashing preserves existing TTL; verified entries also have an upper bound',async()=>{
  const f=fixture(),versions=await versionOf('{"words":["one","two"]}');
  await f.loader({versions}).load(url);f.advance(1800001);
  await f.loader({versions}).load(url);assert.equal(f.calls(),2);
  await f.loader({versions,hashText}).load(url);f.advance(7*24*60*60*1000+1);
  await f.loader({versions,hashText}).load(url);assert.equal(f.calls(),4);
});
