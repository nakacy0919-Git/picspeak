const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync('scripts/pages-media-sw.js','utf8');
const origin='https://picspeak.example',path='/assets/images/301.webp',bytes=Buffer.from('example image'),hash=createHash('sha256').update(bytes).digest('hex'),url=origin+path+'?psv='+hash;
function fixture({failCache=false,body=bytes,headers={'content-type':'image/webp'}}={}){
 const handlers={},map=new Map();let calls=0;
 const self={location:{origin},crypto:webcrypto,PICSPEAK_MEDIA_MANIFEST:{[path]:[hash,bytes.length]},addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}}};
 const cache={match:async k=>map.get(k)?.clone(),keys:async()=>[...map.keys()],delete:async k=>map.delete(k),put:async(k,r)=>{map.set(k,r);}};
 const fetch=async request=>{calls++;assert.equal(request.credentials,'omit');return new Response(body,{headers});};
 vm.runInNewContext(source,{self,caches:{open:async()=>{if(failCache)throw Error('denied');return cache;}},URL,Request,Uint8Array,fetch});
 async function send(request){let answer,done;handlers.fetch({request,respondWith:p=>answer=p,waitUntil:p=>done=p});if(!answer)return null;const r=await answer;await done;return r;}
 return {send,map,calls:()=>calls};
}
test('only versioned same-origin GET media; no navigation, data, code, auth, POST or range',async()=>{
 const f=fixture();
 for(const request of [new Request(origin+path),new Request(url+'&token=x'),new Request(url.replace(hash,'b'.repeat(64))),new Request('https://other.example'+path+'?psv='+hash),new Request(origin+'/data/themes/301.json?psv='+hash),new Request(origin+'/js/main.js?psv='+hash),new Request(url,{method:'POST'}),new Request(url,{headers:{Authorization:'Bearer test'}}),new Request(url,{headers:{Range:'bytes=0-1'}}),new Request(url,{cache:'no-store'}),{method:'GET',mode:'navigate'}])assert.equal(await f.send(request),null);
 assert.equal(f.calls(),0);
});
test('verified media is reused on next request with no network',async()=>{
 const f=fixture();assert.equal(await (await f.send(new Request(url))).text(),bytes.toString());
 assert.equal(await (await f.send(new Request(url))).text(),bytes.toString());assert.equal(f.calls(),1);
});
test('mismatched or noncacheable media is served but not persisted',async()=>{
 for(const opts of [{body:Buffer.from('wrong content')},{headers:{'content-type':'text/html'}},{headers:{'content-type':'image/webp','cache-control':'private'}}]){
  const f=fixture(opts);assert.ok(await f.send(new Request(url)));assert.equal(f.map.size,0);
 }
});
test('storage denial falls back to network',async()=>{
 const f=fixture({failCache:true});assert.equal(await (await f.send(new Request(url))).text(),bytes.toString());assert.equal(f.calls(),1);
});
test('bounded FIFO evicts before storing and does not prefetch',async()=>{
 const f=fixture();for(let i=0;i<128;i++)f.map.set('https://picspeak.example/old-'+i,new Response('old'));
 await f.send(new Request(url));assert.equal(f.map.size,128);assert.equal(f.map.has('https://picspeak.example/old-0'),false);assert.equal(f.calls(),1);
});
