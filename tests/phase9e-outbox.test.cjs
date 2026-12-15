const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('bridge/copeak-lms-bridge.js','utf8');
const factory=vm.runInNewContext(source.slice(source.indexOf('  function createAttemptOutbox('),source.indexOf('  const uuid='))+'\ncreateAttemptOutbox');
const token='a'.repeat(64),other='b'.repeat(64),key='test';
const item=(i,t=token)=>({p_token:t,p_run_id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),p_score_percent:80});
function fixture({initial=[],send,offline=false,denied=false}={}){
 let current=token,time=100000,connected=!offline;const map=new Map([[key,JSON.stringify(initial)]]),calls=[],states=[];
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(denied)throw Error('quota');map.set(k,v);},removeItem:k=>map.delete(k)};
 const out=factory({storage,key,tokenFor:()=>current,online:()=>connected,now:()=>time,send:async p=>{calls.push(p);return send?.(p);},onState:s=>states.push(s)});
 return {out,calls,states,map,read:()=>JSON.parse(map.get(key)||'[]'),connect:()=>connected=true,advance:ms=>time+=ms,change:t=>current=t};
}
test('ordinary visitor never sends or accesses storage',()=>{
 let requests=0,storage=0;const window={addEventListener(){throw Error('must return early')}};
 vm.runInNewContext(source,{window,location:{hash:''},URLSearchParams,fetch:()=>requests++,sessionStorage:{getItem(){storage++;}}});
 assert.equal(requests,0);assert.equal(storage,0);
});
test('persist before send, concurrent submissions serialize, one notification after drain',async()=>{
 let release;const gate=new Promise(r=>release=r);
 const f=fixture({send:()=>gate});
 const a=f.out.enqueue(item(1)),b=f.out.enqueue(item(2));
 assert.equal(f.read().length,2);assert.equal(f.calls.length,1);release();
 await Promise.all([a,b]);assert.equal(f.calls.length,2);assert.equal(f.read().length,0);
 assert.equal(f.states.filter(s=>s.saved).length,1);assert.equal(f.states.at(-1).saved,2);
});
test('network error retains same run ID and backoff suppresses repeated requests',async()=>{
 let n=0;const f=fixture({send:()=>{if(++n===1)throw Error('offline');}});
 await f.out.enqueue(item(1));assert.equal(f.read().length,1);await f.out.drain({manual:true});assert.equal(f.calls.length,1);
 f.advance(15001);await f.out.drain();assert.equal(f.calls.length,2);assert.equal(f.calls[0].p_run_id,f.calls[1].p_run_id);assert.equal(f.read().length,0);
});
test('offline outbox retains more than ten entries and never sends another token',async()=>{
 const f=fixture({initial:[item(99,other)],offline:true});
 for(let i=0;i<12;i++)await f.out.enqueue(item(i));
 assert.equal(f.read().length,13);assert.equal(f.calls.length,0);
 f.connect();await f.out.drain();assert.equal(f.calls.length,12);
 assert.equal(f.read().length,1);assert.equal(f.read()[0].p_token,other);
 assert.equal(f.states.at(-1).other,1);
});
test('permanent error requires manual retry and respects cooldown',async()=>{
 const f=fixture({send:()=>{throw Object.assign(Error('forbidden'),{status:403});}});
 await f.out.enqueue(item(1));f.advance(60000);await f.out.drain();assert.equal(f.calls.length,1);
 await f.out.drain({manual:true});assert.equal(f.calls.length,2);assert.equal(f.read().length,1);
});
test('429 honors Retry-After and keeps later rows',async()=>{
 const f=fixture({send:()=>{throw Object.assign(Error('busy'),{status:429,retryAfterMs:60000});}});
 await f.out.enqueue(item(1));await f.out.enqueue(item(2));f.advance(59000);await f.out.drain();assert.equal(f.calls.length,1);assert.equal(f.read().length,2);
});
test('quota failure is reported and unsuccessful attempt stays in memory',async()=>{
 const f=fixture({denied:true,send:()=>{throw Error('network');}});await f.out.enqueue(item(1));assert.equal(f.states.at(-1).storageFailed,true);assert.equal(f.states.at(-1).pending,1);
});
