const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/scoring.js','utf8');
function scoring(code){const w={};vm.runInNewContext(code,{window:w});return w;}
const w=scoring(source);
// Independent uncached reference: same functions, only the wrapper disabled.
const original=scoring(source.replace('window[name]=psWithMatchScope(window[name]);','/* uncached reference */'));
const plain=x=>JSON.parse(JSON.stringify(x,(_,v)=>v instanceof Set?[...v]:v));
// VM realm sets need explicit serialization to compare target lists.
const simplify=r=>({score:r.score,completionRate:r.completionRate,rubric:plain(r.rubric),stats:plain(r.stats),sets:Object.fromEntries(Object.entries(r.sets).map(([k,v])=>[k,[...v]]))});
test('scoring memoization preserves full outputs for every registered model and edge cases',()=>{
 const ids=JSON.parse(fs.readFileSync('data/theme_list.json','utf8'));
 let checked=0;
 for(const id of ids){
  let t=JSON.parse(fs.readFileSync('data/themes/'+id+'.json','utf8'));if(Array.isArray(t))t=t[0];
  for(const level of ['elementary','junior_high','high_school']){
   const models=t.scoringData[level].sentences.map(x=>x.text);
   for(const text of ['',models.slice(0,4).join(' '),models[0]||'', '25 students. They are going by bus. Forty percent.']){
    assert.deepEqual(simplify(w.getSnapshotScorePreview(text,t,level)),simplify(original.getSnapshotScorePreview(text,t,level)),id+'/'+level);
    checked++;
   }
  }
 }
 assert.ok(checked>500);console.log('Exact cached/uncached scoring comparisons:',checked);
});
test('normalization calls decrease, and cache is discarded after each operation',()=>{
 const t=JSON.parse(fs.readFileSync('data/themes/theme_l2_024.json','utf8'));
 const text=t.scoringData.elementary.sentences.map(x=>x.text).join(' ');
 function count(engine){
  let calls=0;const raw=engine.picSpeakTokens;engine.picSpeakTokens=(...a)=>{calls++;return raw(...a);};
  try{engine.getSnapshotScorePreview(text,t,'elementary');return calls;}finally{engine.picSpeakTokens=raw;}
 }
 const baseline=count(original),optimized=count(w),again=count(w);
 assert.ok(optimized<baseline);assert.equal(optimized,again);
 console.log('Tokenization calls:',baseline,'->',optimized);
});
const speech=fs.readFileSync('js/speech.js','utf8');
function speechFixture({throws=false}={}){
 const timers=new Map();let n=0,instances=[],events=[],ended=0;
 class Recognition{
  constructor(){if(throws)throw Error('constructor failure');instances.push(this);}
  start(){this.onstart?.();}
  stop(){this.onend?.();}
  abort(){this.onend?.();}
 }
 const window={SpeechRecognition:Recognition},ctx={window,navigator:{userAgent:'iPad',platform:'MacIntel',maxTouchPoints:5},console:{log(){},warn(){},error(){}},alert(){},setTimeout:fn=>{timers.set(++n,fn);return n;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(speech,ctx);window.initSpeechRecognition((...v)=>events.push(v),()=>ended++);
 const result=(text,isFinal)=>Object.assign([{transcript:text}],{isFinal});
 const emit=(r,index,...results)=>r.onresult({resultIndex:index,results});
 return {window,instances,events,timers,result,emit,endCount:()=>ended};
}
test('duplicate final index and identical interim are suppressed, legitimate repeats preserved',()=>{
 const f=speechFixture();assert.equal(f.window.startSpeech(),true);const r=f.instances[0];
 f.emit(r,0,f.result('hello',false));f.emit(r,0,f.result('hello',false));
 f.emit(r,0,f.result('hello',true));f.emit(r,0,f.result('hello',true));
 f.emit(r,1,f.result('hello',true),f.result('hello',true));
 f.emit(r,2,f.result('hello',true),f.result('hello',true),f.result('next',false));
 f.emit(r,2,f.result('hello',true),f.result('hello',true));
 assert.deepEqual(f.events,[['','hello'],['hello',''],['hello',''],['','next'],['','']]);
});
test('duplicate end schedules exactly one retry; new recognition resets final-index tracking',()=>{
 const f=speechFixture();f.window.startSpeech();const r=f.instances[0];f.emit(r,0,f.result('hello',true));r.onend();r.onend();
 assert.equal(f.timers.size,1);assert.equal(f.window.speechRetryCount,1);
 const [id,fn]=[...f.timers][0];f.timers.delete(id);fn();
 const next=f.instances[1];f.emit(next,0,f.result('hello',true));assert.equal(f.events.length,2);
 f.window.stopSpeech();assert.equal(f.timers.size,0);
});
test('recognizer constructor failure does not leave recording active',()=>{
 const f=speechFixture({throws:true});assert.equal(f.window.startSpeech(),false);assert.equal(f.window.isRecording,false);assert.equal(f.window.isForceStopped,true);
});
