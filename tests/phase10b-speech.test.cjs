const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('js/speech.js','utf8');
function setup({ios=false,neverStart=false,neverStop=false}={}){
 const instances=[],timers=new Map(),failures=[],results=[];let id=0,ends=0;
 class SR{
  constructor(){instances.push(this);}
  start(){if(!neverStart)this.onstart?.();}
  stop(){if(!neverStop)this.onend?.();}
  abort(){this.aborted=true;this.onend?.();}
 }
 const w={SpeechRecognition:SR,handleSpeechFailure:x=>failures.push(x)};
 const ctx={window:w,navigator:{userAgent:ios?'Macintosh':'Windows',platform:ios?'MacIntel':'Win32',maxTouchPoints:ios?5:0},console:{log(){},warn(){},error(){}},alert(){},setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(code,ctx);w.initSpeechRecognition((...args)=>results.push(args),()=>ends++);
 const run=ms=>{const timer=[...timers].find(([,t])=>t.ms===ms);assert.ok(timer,'missing timer '+ms);timers.delete(timer[0]);timer[1].fn();};
 return {w,instances,timers,failures,results,ends:()=>ends,run};
}
test('iPad and PC maintain intended mode; repeated sessions do not leak handlers',()=>{
 for(const ios of [false,true]){
  const f=setup({ios});for(let i=0;i<20;i++){
   assert.equal(f.w.startSpeech(),true);const r=f.instances.at(-1);assert.equal(r.continuous,!ios);
   const late=r.onresult;r.onresult({resultIndex:0,results:[Object.assign([{transcript:'Hello'}],{isFinal:true})]});
   f.w.resetSpeechSession();late({resultIndex:0,results:[Object.assign([{transcript:'stale'}],{isFinal:true})]});
   assert.equal(f.w.myRecognition,null);assert.equal(f.timers.size,0);
   assert.equal(r.onresult,null);assert.equal(r.onend,null);
  }assert.equal(f.results.length,20);
 }
});
test('missing start event times out and releases recognizer without restart',()=>{
 const f=setup({neverStart:true});f.w.startSpeech();assert.equal(f.timers.size,1);f.run(10000);
 assert.deepEqual(f.failures,['start-timeout']);assert.equal(f.w.isRecording,false);assert.equal(f.instances[0].aborted,true);assert.equal(f.timers.size,0);
});
test('missing stop event releases microphone and restores UI once',()=>{
 const f=setup({neverStop:true});f.w.startSpeech();const late=f.instances[0].onend;f.w.stopSpeech();f.w.stopSpeech();f.run(2500);
 assert.equal(f.instances[0].aborted,true);assert.equal(f.ends(),1);late();assert.equal(f.ends(),1);assert.equal(f.timers.size,0);
});
test('pause during iPad reconnect cancels timer and restores UI',()=>{
 const f=setup({ios:true});f.w.startSpeech();f.instances[0].onend();assert.equal(f.timers.size,1);f.w.stopSpeech();
 assert.equal(f.timers.size,0);assert.equal(f.ends(),1);assert.equal(f.w.isRecording,false);
});
test('permission denial is not overwritten by normal end UI',()=>{
 const f=setup();f.w.startSpeech();const r=f.instances[0];r.onerror({error:'not-allowed'});r.onend();assert.deepEqual(f.failures,['not-allowed']);assert.equal(f.ends(),0);assert.equal(f.timers.size,0);
});
test('finalization preserves final result and ignores late callbacks',async()=>{
 const f=setup({neverStop:true});f.w.startSpeech();const r=f.instances[0];const pending=f.w.finishSnapshotSpeech();r.onresult({resultIndex:0,results:[Object.assign([{transcript:'final phrase'}],{isFinal:true})]});r.onend();await pending;
 assert.deepEqual(f.results,[['final phrase','']]);assert.equal(f.w.isRecording,false);assert.equal(f.timers.size,0);
});
test('ORAL QUEST microphone start failure stops timer and restores retry controls',()=>{
 const els=new Map(),make=()=>({textContent:'',style:{},classList:{add(x){this[x]=true;},remove(x){this[x]=false;}}});
 const doc={getElementById(id){if(!els.has(id))els.set(id,make());return els.get(id);}};
 const w={startSpeech:()=>false,isRecording:false};const code=fs.readFileSync('js/oralquest_game.js','utf8');
 let intervals=0;
 vm.runInNewContext(code,{window:w,document:doc,clearInterval(){},setInterval(){intervals++;return 1;},setTimeout(){},console});
 assert.equal(w.OralQuestGame.startRecording(),false);assert.equal(intervals,0);assert.equal(w.OralQuestGame.timerInterval,null);assert.equal(doc.getElementById('btn-oq-start').classList.hidden,false);assert.match(doc.getElementById('oq-status-text').textContent,/RETRY/);
});
