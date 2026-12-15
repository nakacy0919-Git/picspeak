/* PicSpeak Pages public media cache. Generated manifest is prepended at build time.
 * Only explicitly versioned, same-origin public media GETs are intercepted.
 * No navigation, lesson JSON, code, API, identity, scores or speech data.
 */
'use strict';
const CACHE='picspeak-public-media-v1', LIMIT=128, MAX_BYTES=512*1024;
const origin=self.location.origin;
const manifest=self.PICSPEAK_MEDIA_MANIFEST||{};
let writes=Promise.resolve();
function eligible(request){
 if(request.method!=='GET'||request.mode==='navigate'||request.cache==='no-store'||request.cache==='reload'||request.headers.has('range')||request.headers.has('authorization'))return null;
 const u=new URL(request.url);
 if(u.origin!==origin||u.username||u.password||u.hash)return null;
 if(!/^\/assets\/(?:images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|avif|svg)|home\/main-hd\.\d{2}\.bin)$/i.test(u.pathname))return null;
 const version=manifest[u.pathname];
 if(!version||!Array.isArray(version)||!/^[a-f0-9]{64}$/.test(version[0])||!Number.isInteger(version[1])||version[1]<1||version[1]>MAX_BYTES||u.search!=='?psv='+version[0])return null;
 return {url:u.href,hash:version[0],size:version[1],binary:u.pathname.endsWith('.bin')};
}
async function verified(response,entry){
 if(!response.ok||response.status!==200||response.redirected||response.type==='opaque'||/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control')||''))return false;
 const type=response.headers.get('content-type')||'';
 if(entry.binary?!/^application\/octet-stream(?:;|$)/i.test(type):!/^image\//i.test(type))return false;
 // Bound reading even if a changed server response is unexpectedly larger.
 if(!response.body||!self.crypto?.subtle)return false;
 const reader=response.body.getReader(),bytes=new Uint8Array(entry.size);let count=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;
   if(count+value.byteLength>entry.size){void reader.cancel().catch(()=>{});return false;}
   bytes.set(value,count);count+=value.byteLength;
  }
 }finally{reader.releaseLock();}
 if(count!==entry.size)return false;
 const digest=await self.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===entry.hash;
}
function store(cache,response,entry){
 // Serialize only writes, not downloads or rendering. Bound cache by FIFO eviction.
 const task=writes.then(async()=>{
  const keys=await cache.keys();
  while(keys.length>=LIMIT){await cache.delete(keys.shift());}
  await cache.put(entry.url,response);
 });
 writes=task.catch(()=>{});return task;
}
async function serve(request,entry){
 let cache=null;
 try{cache=await caches.open(CACHE);const hit=await cache.match(entry.url);if(hit)return {response:hit};}catch{}
 // Media URLs are public and contain only the generated content fingerprint.
 const response=await fetch(new Request(request,{credentials:'omit',cache:'no-cache'}));
 if(!cache)return {response};
 let copy;try{copy=response.clone();}catch{return {response};}
 const settled=(async()=>{try{if(await verified(copy.clone(),entry))await store(cache,copy,entry);else if(copy.body)void copy.body.cancel().catch(()=>{});}catch{if(copy.body)void copy.body.cancel().catch(()=>{});}})();
 return {response,settled};
}
self.addEventListener('fetch',event=>{
 const entry=eligible(event.request);
 if(!entry)return;
 const work=serve(event.request,entry);
 event.respondWith(work.then(x=>x.response));
 event.waitUntil(work.then(x=>x.settled).catch(()=>{}));
});
self.addEventListener('activate',event=>{
 // Do not force skipWaiting: a newer release never reuses an older fingerprint.
 event.waitUntil(self.clients.claim());
});
