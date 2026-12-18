import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../js/picflash.js',import.meta.url),'utf8');
function harness(){
 const nodes=new Map(), timers=new Map();let seq=0,now=10000;
 class Rec { static instances=[];constructor(){Rec.instances.push(this)} start(){this.onstart?.()} abort(){} }
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',innerText:'',style:{},classList:{add(){},remove(){},replace(){},contains(){return false}},addEventListener(){},getAttribute(){return ''}});return nodes.get(id)},addEventListener(){},querySelectorAll(){return []}};
 const win={SpeechRecognition:Rec,picSpeakMediaUrl:s=>s,CATEGORIES_DATA:[]};
 const ctx=vm.createContext({window:win,document:doc,Audio:class{play(){return Promise.resolve()}},console,Date:class extends Date{static now(){return now}},setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq},clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){},localStorage:{getItem(){return null},setItem(){}},alert(){}});
 vm.runInContext(source,ctx);
 const run=s=>vm.runInContext(s,ctx);
 const state=run('pfState');
 const setup=(langs=['en-US'])=>{state.mode='trial';state.isPlaying=true;state.languages=langs;state.cards=[{img:'dog.webp',targets:{'en-US':['dog','a dog'],'ja-JP':['犬','いぬ']}},{img:'dog2.webp',targets:{'en-US':['dog']}}];state.currentIndex=0;state.currentLangIndex=0;state.timePerCard=5;run("startPfRecognition('trial', pfState.languages[0])");return Rec.instances.at(-1)};
 const emit=(rec,text,isFinal=true,alt)=>{const item=[{transcript:text},...(alt?[{transcript:alt}]:[])];item.isFinal=isFinal;rec.onresult?.({resultIndex:0,results:[item]})};
 const flush=(ms)=>{for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.fn()}};
 return {run,state,setup,emit,flush,Rec,win,nodes,advance:ms=>now+=ms};
}
test('strict answer normalization, exact alternatives, wrappers and punctuation',()=>{
 const h=harness(), match=h.run('checkIsCorrect'), card={targets:{'en-US':['dog','a dog'],'ja-JP':['犬'],'zh-CN':['鱼']}};
 for(const s of ['dog','A DOG!','It is a dog.','I see the dog'])assert.equal(match(card,s,'en-US'),true,s);
 for(const s of ['hot dog','not a dog','dog or cat','dog cat','doghouse',''])assert.equal(match(card,s,'en-US'),false,s);
 assert.equal(match(card,'イヌ。','ja-JP'),true);assert.equal(match(card,'犬ではない','ja-JP'),false);
 assert.equal(match(card,'鱼。','zh-CN'),true);assert.equal(match(card,'金鱼','zh-CN'),false);
 assert.equal(match({targets:{'en-US':['ice cream']}},'ice','en-US'),false);
 assert.equal(match({targets:{'en-US':['ice cream']}},'cream ice','en-US'),false);
});
test('all registered answers self-match',()=>{
 const h=harness(), match=h.run('checkIsCorrect');
 const dir=new URL('../data/picflash/',import.meta.url);
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json')&&f!=='categories.json')){
  for(const card of JSON.parse(fs.readFileSync(new URL(file,dir),'utf8')))for(const [lang,answers] of Object.entries(card.targets))for(const answer of answers)
   assert.equal(match(card,answer,lang),true,card.id+' '+lang+' '+answer);
 }
});
test('interim, lower-ranked alternative and stale session cannot score',()=>{
 const h=harness(), rec=h.setup();let old=rec.onresult;
 h.emit(rec,'dog',false);assert.equal(h.state.correctCount,0);
 h.emit(rec,'cat',true,'dog');assert.equal(h.state.correctCount,0);
 // a distinct final segment
 const item=[{transcript:'dog'}];item.isFinal=true;
 rec.onresult({resultIndex:1,results:[[],item]});assert.equal(h.state.correctCount,1);
 old({resultIndex:1,results:[[],item]});assert.equal(h.state.correctCount,1);
 h.flush(1200);assert.equal(h.state.currentIndex,1);
 old({resultIndex:1,results:[[],item]});assert.equal(h.state.correctCount,1);
});
test('multilingual card scores once only after all languages',()=>{
 const h=harness(), rec=h.setup(['en-US','ja-JP']);h.emit(rec,'dog');assert.equal(h.state.correctCount,0);assert.equal(h.state.currentLangIndex,1);
 h.flush(650);const ja=h.Rec.instances.at(-1);assert.equal(ja.lang,'ja-JP');h.emit(ja,'犬');assert.equal(h.state.correctCount,1);
});
test('expired recognition skips, quit cancels transition and restart',()=>{
 const h=harness(), rec=h.setup();h.advance(5001);h.emit(rec,'dog');assert.equal(h.state.correctCount,0);assert.equal(h.state.skippedCount,1);
 h.run('cancelPfRun()');h.flush(1500);assert.equal(h.state.currentIndex,0);assert.equal(h.state.isPlaying,false);
 const rec2=h.setup();rec2.onend();h.run('cancelPfRun()');h.flush(250);assert.equal(h.Rec.instances.length,2);
});
test('permission error stops game and offers restart',()=>{
 const h=harness(), rec=h.setup();rec.onerror({error:'not-allowed'});assert.equal(h.state.isPlaying,false);assert.equal(h.state.micFatal,true);assert.match(h.nodes.get('pf-start-message').textContent,/権限/);
});
test('practice uses isolated final recognition and treats transcript as text',()=>{
 const h=harness();h.state.mode='practice';h.state.cards=[{targets:{'en-US':['dog']}}];
 h.run("window.startPracticeRec(0,'en-US','p')");const rec=h.Rec.instances.at(-1);h.emit(rec,'<img src=x onerror=alert(1)>',false);assert.match(h.nodes.get('p').textContent,/<img/);assert.equal(h.nodes.get('p').innerHTML,'');
 h.emit(rec,'dog');assert.equal(h.nodes.get('p').textContent,'✨ Excellent!');assert.equal(h.win.practiceTargetWords,null);
});