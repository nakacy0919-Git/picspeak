import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpeechSession,isAppleMobile,speechErrorMessage,selectRecognition} from '../js/oralquest_exam.js';

function fixture(options={}){
 const instances=[],events=[];
 class FakeRecognition{
  constructor(){instances.push(this)}
  start(){this.onstart?.()}
  stop(){this.stopCalls=(this.stopCalls||0)+1;if(!options.deferStop)this.onend?.()}
  abort(){this.abortCalls=(this.abortCalls||0)+1;this.onend?.()}
  result(...values){this.onresult?.({results:values.map(v=>[{transcript:v}])})}
  end(){this.onend?.()}
  error(error){this.onerror?.({error})}
 }
 const session=createSpeechSession({SR:FakeRecognition,mode:'normal',restartDelay:0,onStart:()=>events.push(['start']),onText:t=>events.push(['text',t]),onDone:t=>events.push(['done',t]),onError:(e,t)=>events.push(['error',e,t]),...options});
 return {session,instances,events};
}
const tick=()=>new Promise(r=>setTimeout(r,10));
test('iPad desktop UA detection and single-utterance mode',()=>{
 assert.equal(isAppleMobile({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}),true);
 assert.equal(isAppleMobile({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:0}),false);
 const {session,instances}=fixture({mode:'natural'});session.start();assert.equal(instances[0].continuous,false);session.abort();
});
test('iOS automatic onend reconnects and preserves full answer without duplicated snapshots',async()=>{
 const {session,instances,events}=fixture();session.start();const a=instances[0];a.result('A girl');a.result('A girl is cooking.');a.end();await tick();
 assert.equal(instances.length,2);assert.equal(events.some(e=>e[0]==='done'),false);
 a.result('stale');instances[1].result('A boy washes dishes.');session.stop();
 assert.deepEqual(events.at(-1),['done','A girl is cooking. A boy washes dishes.']);
});
test('empty auto-end retries then surfaces failure instead of submitting zero',async()=>{
 const {session,instances,events}=fixture();session.start();instances[0].error('no-speech');instances[0].end();await tick();instances[1].end();
 assert.deepEqual(events.at(-1),['error','no-speech','']);assert.equal(events.some(e=>e[0]==='done'),false);
});
test('permission errors never restart or finalize a response',async()=>{
 const {session,instances,events}=fixture();session.start();instances[0].error('not-allowed');instances[0].end();await tick();assert.equal(instances.length,1);assert.deepEqual(events.at(-1),['error','not-allowed','']);assert.match(speechErrorMessage('not-allowed'),/マイク/);
});
test('explicit stop while waiting for reconnect preserves captured text',async()=>{
 const {session,instances,events}=fixture();session.start();instances[0].result('I agree.');instances[0].end();session.stop();await tick();assert.equal(instances.length,1);assert.deepEqual(events.at(-1),['done','I agree.']);
});
test('explicit stop with no speech is retryable and abort prevents stale callbacks',()=>{
 const {session,instances,events}=fixture();session.start();session.stop();assert.deepEqual(events.at(-1),['error','no-speech','']);
 const other=fixture();other.session.start();other.session.abort();other.instances[0].result('stale');assert.deepEqual(other.events,[]);
});
test('iPad uses the native WebKit recognition constructor when both are present',()=>{
 const win={SpeechRecognition:class Standard{},webkitSpeechRecognition:class WebKit{}};
 assert.equal(selectRecognition(win,{userAgent:'iPad'}),win.webkitSpeechRecognition);
 assert.equal(selectRecognition(win,{userAgent:'Windows'}),win.SpeechRecognition);
});
test('start without audio or transcription cannot stay listening indefinitely',async()=>{
 const {session,events}=fixture({mode:'natural',resultTimeout:5});session.start();await tick();assert.deepEqual(events.at(-1),['error','no-audio','']);
});
test('audio events without transcript produce a distinct error and release recognizer',async()=>{
 const signals=[];const {session,instances,events}=fixture({mode:'natural',resultTimeout:5,onSignal:s=>signals.push(s)});session.start();instances[0].onaudiostart();instances[0].onspeechstart();await tick();assert.deepEqual(signals,['service','audio','speech']);assert.deepEqual(events.at(-1),['error','no-transcript','']);instances[0].result('late');assert.deepEqual(events.at(-1),['error','no-transcript','']);
});
test('received result cancels first-result watchdog',async()=>{
 const {session,instances,events}=fixture({resultTimeout:5});session.start();instances[0].result('This is a book.');await tick();session.stop();assert.deepEqual(events.at(-1),['done','This is a book.']);
});
test('PowerSlide-style natural mode waits for cue, then final result and natural end',()=>{
 let cue;const host={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},speechSynthesis:{cancel(){},speak(u){cue=u}}};
 const {session,instances,events}=fixture({mode:'natural',host,deferStop:true});session.start();assert.equal(instances.length,0);assert.equal(cue.text,'Please wait.');cue.onend();assert.equal(instances.length,1);assert.equal(instances[0].continuous,false);
 instances[0].result('The girl is reading.');session.stop();assert.equal(instances[0].stopCalls,1);assert.equal(events.some(e=>e[0]==='done'),false);instances[0].result('The girl is reading a book.');instances[0].end();assert.deepEqual(events.at(-1),['done','The girl is reading a book.']);assert.equal(instances[0].abortCalls,undefined);
});
test('FINISH immediately stops both recognition modes and forcibly releases a stalled recognizer',async()=>{
 for(const mode of ['natural','normal']){
  const f=fixture({mode,deferStop:true,stopTimeout:5});f.session.start();const mic=f.instances[0];mic.result('Hello.');const late=mic.onresult;f.session.stop();f.session.stop();assert.equal(mic.stopCalls,1);await tick();assert.equal(mic.abortCalls,1);assert.deepEqual(f.events.at(-1),['done','Hello.']);late({results:[[{transcript:'late'}]]});assert.deepEqual(f.events.at(-1),['done','Hello.']);assert.equal(f.instances.length,1);
 }
});
test('stopping during natural cue prevents delayed microphone start',async()=>{
 let cue;const host={SpeechSynthesisUtterance:class{},speechSynthesis:{cancel(){},speak(u){cue=u}}};const f=fixture({mode:'natural',host});f.session.start();const late=cue.onend;f.session.stop();late();await tick();assert.equal(f.instances.length,0);assert.deepEqual(f.events.at(-1),['error','no-speech','']);
});
test('natural end auto-finalizes without restarting, normal mode uses continuous recognition',()=>{
 const natural=fixture({mode:'natural'});natural.session.start();natural.instances[0].result('Yes, I do.');natural.instances[0].end();assert.deepEqual(natural.events.at(-1),['done','Yes, I do.']);assert.equal(natural.instances.length,1);
 const normal=fixture();normal.session.start();assert.equal(normal.instances[0].continuous,true);normal.session.abort();
});
test('ten consecutive natural answers release old callbacks without aborting a completed microphone',()=>{
 for(let i=0;i<10;i++){
  const f=fixture({mode:'natural'});f.session.start();const mic=f.instances[0],late=mic.onresult;mic.result('Answer '+i);mic.end();assert.deepEqual(f.events.at(-1),['done','Answer '+i]);assert.equal(mic.abortCalls,undefined);late({results:[[{transcript:'old answer'}]]});assert.deepEqual(f.events.at(-1),['done','Answer '+i]);assert.equal(f.instances.length,1);
 }
});
