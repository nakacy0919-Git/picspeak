/* Public lesson JSON only: bounded, best-effort IndexedDB, never user or score data. */
(function(root){
  'use strict';
  const DB='picspeak-public-lessons-v1', STORE='json', MAX_ROWS=96, MAX_BYTES=512*1024;
  const TIMEOUT=1200, MEMORY_LIMIT=48, VERSION_TTL=7*24*60*60*1000;
  const CATALOG=/^\/data\/(?:theme_catalog|oralquest_list|mosaic_list|detective_list|story_list|synonyms|snapshot_grammar_index)\.json$/;
  const DETAIL=/^\/data\/(?:themes|oralquest|mosaic|detective|stories|picflash)\/[A-Za-z0-9_-]+\.json$/;
  function keyFor(value,origin){
    try{
      const u=new URL(value,origin+'/');
      if(u.origin!==origin||u.username||u.password||u.hash||!(CATALOG.test(u.pathname)||DETAIL.test(u.pathname)))return null;
      if(u.search&&!/^\?v=[A-Za-z0-9_.-]{1,80}$/.test(u.search))return null;
      return u.pathname+u.search;
    }catch{return null;}
  }
  function ttl(key){return /(?:_list|_catalog|categories|_index)\.json(?:\?|$)/.test(key)?300000:1800000;}
  function bounded(promise, fallback=null){
    return new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(fallback),TIMEOUT);
      Promise.resolve(promise).then(v=>{clearTimeout(timer);resolve(v);},()=>{clearTimeout(timer);resolve(fallback);});
    });
  }
  function createStorage(indexedDB){
    let opening;
    function open(){
      if(!indexedDB)return Promise.resolve(null);
      if(!opening)opening=bounded(new Promise((resolve,reject)=>{
        let request;
        try{request=indexedDB.open(DB,1);}catch(error){reject(error);return;}
        request.onupgradeneeded=()=>{
          const store=request.result.createObjectStore(STORE,{keyPath:'key'});
          store.createIndex('savedAt','savedAt');
        };
        request.onerror=()=>reject(request.error);
        request.onblocked=()=>resolve(null);
        request.onsuccess=()=>{
          const db=request.result;
          db.onversionchange=()=>{db.close();opening=null;};
          resolve(db);
        };
      }));
      return opening;
    }
    async function get(key){
      const db=await open();if(!db)return null;
      return bounded(new Promise((resolve,reject)=>{
        const req=db.transaction(STORE,'readonly').objectStore(STORE).get(key);
        req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
      }));
    }
    async function put(entry){
      const db=await open();if(!db)return;
      await bounded(new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
        tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
        store.put(entry);
        const count=store.count();
        count.onsuccess=()=>{
          let excess=Math.max(0,count.result-MAX_ROWS);
          const cursor=store.index('savedAt').openCursor();
          cursor.onsuccess=()=>{
            const c=cursor.result;
            if(c&&excess>0){c.delete();excess--;c.continue();}
          };
        };
      }));
    }
    return {get,put};
  }
  function createLoader({origin,fetcher,storage,now=Date.now,forceFresh=()=>false,versions={},hashText=null}){
    const memory=new Map(),pending=new Map();
    const queue=[];let active=0,cooldownUntil=0;
    function drain(){
      while(active<4&&queue.length){const job=queue.shift();active++;Promise.resolve().then(job.task).then(job.resolve,job.reject).finally(()=>{active--;drain();});}
    }
    function schedule(task){return new Promise((resolve,reject)=>{queue.push({task,resolve,reject});drain();});}
    function cooldownError(){const e=Error('Server busy; please try again shortly.');e.status=429;return e;}
    const fresh=(entry,key,version)=>entry&&typeof entry.text==='string'&&Number.isFinite(entry.savedAt)&&now()>=entry.savedAt&&now()-entry.savedAt<(version?VERSION_TTL:ttl(key));
    const remember=(key,entry)=>{
      memory.delete(key);memory.set(key,entry);
      while(memory.size>MEMORY_LIMIT)memory.delete(memory.keys().next().value);
    };
    async function download(url){
      if(now()<cooldownUntil)throw cooldownError();
      const response=await fetcher(url,{cache:'no-cache',credentials:'omit'});
      if(!response.ok){
        if(response.status===429||response.status===503){
          const header=response.headers?.get?.('Retry-After');
          const seconds=header&&/^\d+$/.test(header)?Number(header)*1000:Date.parse(header)-now();
          cooldownUntil=Math.max(cooldownUntil,now()+Math.min(300000,Math.max(5000,Number.isFinite(seconds)?seconds:15000)));
        }
        const err=Error('HTTP '+response.status+': '+url);err.status=response.status;throw err;
      }
      const text=await response.text();
      JSON.parse(text); // Never persist HTML error pages or malformed JSON.
      return text;
    }
    async function load(url){
      const key=keyFor(url,origin);
      if(!key)throw Error('Not a public lesson JSON path');
      const bypass=forceFresh();
      // Only build-provided SHA-256 versions can extend cache lifetime. Never do so for Classroom.
      const candidate=versions?.[key.split('?')[0]];
      const version=!bypass&&typeof hashText==='function'&&typeof candidate==='string'&&/^[a-f0-9]{64}$/.test(candidate)?candidate:null;
      const storageKey=version?key+'|sha256='+version:key;
      const pendingKey=storageKey+(bypass?'|fresh':'');
      if(!pending.has(pendingKey)){
        const operation=(async()=>{
          // A Classroom launch bypasses prior persistent data, but reuses its own freshly fetched page data.
          let entry=memory.get(pendingKey);
          if(!bypass&&!fresh(entry,key,version)){
            try{entry=await storage.get(storageKey);}catch{entry=null;}
          }
          if(fresh(entry,key,version)){
            try{JSON.parse(entry.text);remember(pendingKey,entry);return entry.text;}catch{}
          }
          const text=await schedule(()=>download(key));
          entry={key:storageKey,text,savedAt:now()};
          // A deploy may change while an older tab is open. Do not persist a response
          // under the wrong content hash. Network data remains usable as before.
          let verified=!version;
          if(version){try{verified=(await hashText(text))===version;}catch{}}
          if(verified&&text.length*2<=MAX_BYTES){
            remember(pendingKey,entry);
            try{await storage.put(entry);}catch{}
          }
          return text;
        })();
        pending.set(pendingKey,operation);
        operation.then(()=>pending.delete(pendingKey),()=>pending.delete(pendingKey));
      }
      // A separate parsed copy prevents game shuffling from changing cached data.
      return JSON.parse(await pending.get(pendingKey));
    }
    return {load};
  }
  root.PicSpeakPublicLessonCache={createLoader,createStorage,keyFor};
  if(root.location&&root.fetch){
    let indexedDB=null;try{indexedDB=root.indexedDB;}catch{}
    const classroomLaunch=new URLSearchParams(root.location.hash.slice(1)).has('copeak_assignment')||
      new URLSearchParams(root.location.search).has('copeak_assignment');
    const loader=createLoader({origin:root.location.origin,fetcher:root.fetch.bind(root),storage:createStorage(indexedDB),
      // Classroom launches use fresh content rather than an older cached scoring model.
      forceFresh:()=>classroomLaunch,
       versions:root.PICSPEAK_LESSON_VERSIONS||{},
       hashText:root.crypto?.subtle&&root.TextEncoder?async text=>{
         const digest=await root.crypto.subtle.digest('SHA-256',new root.TextEncoder().encode(text));
         return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
       }:null});
    root.picSpeakLoadPublicJson=loader.load;
  }
})(typeof window==='undefined'?globalThis:window);
