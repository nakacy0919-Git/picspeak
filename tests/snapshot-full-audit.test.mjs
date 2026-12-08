import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const w={};
vm.runInNewContext(fs.readFileSync(new URL('../js/scoring.js',import.meta.url),'utf8'),{window:w});
const levels=['elementary','junior_high','high_school'];
const counts={words:0,chunks:0,sentences:0};
let combinations=0,duplicates=0;
for(const id of JSON.parse(fs.readFileSync(new URL('../data/theme_list.json',import.meta.url)))){
 let t=JSON.parse(fs.readFileSync(new URL('../data/themes/'+id+'.json',import.meta.url)));if(Array.isArray(t))t=t[0];
 for(const level of levels){
  const data=w.getAggregatedData(t,level);
  // Longer context checks for punctuation, case, and adjacent numeric words.
  for(const k of Object.keys(counts))for(const x of data[k]){
   counts[k]++;
   assert.ok(w.flexibleMatch(x.text,'Well, '+x.text.toUpperCase()+'. Thank you.',k==='words'?'word':k==='chunks'?'chunk':'sentence'),id+'/'+level+'/'+k+'/'+x.text);
  }
  const transcript=Object.values(data).flat().map(x=>x.text).join('. ');
  const final=w.getSnapshotFinalResult(transcript,t,level,60);
  w.resetScore();
  for(const k of Object.keys(counts)){
   assert.equal(final.sets[k].size,data[k].length,id+'/'+level+'/'+k);
   for(const x of data[k]){
    const rows=Object.values(final.stats.categories).flatMap(c=>c.cleared).filter(y=>y.targetKind===k&&y.text===x.text);
    assert.ok(rows.length,id+'/'+level+'/'+k+'/'+x.text+' missing from Result');
   }
  }
  for(const c of Object.values(final.stats.categories)){
   assert.equal(c.missed.length,0,id+'/'+level+' incorrect missed');
   const keys=c.cleared.map(x=>x.targetKind+':'+x.text.toLowerCase());
   assert.equal(new Set(keys).size,keys.length);
   duplicates+=keys.length-new Set(c.cleared.map(x=>x.text.toLowerCase())).size;
  }
  assert.equal(final.completionRate,100);
  combinations++;
 }
}
for(const [target,spoken,kind,expected] of [
 ['five','twenty five students','word',true],['twenty five','25','chunk',true],
 ['less','unless','word',false],['bus','business','word',false],
 ['do not','don’t','chunk',true],['they are','they’re','chunk',true],
 ['can not','cannot','chunk',true],['will not','won’t','chunk',true],
 ['by bus','bus by','chunk',false],['forty percent','14%','chunk',false],
 ['40','40.5','word',false],['less than','less','chunk',false]
])assert.equal(w.flexibleMatch(target,spoken,kind),expected,target+' / '+spoken);
console.log(JSON.stringify({combinations,counts,duplicateCategoryRowsPreserved:duplicates}));
// Render actual Result HTML, with stale live-state and overlapping target kinds.
const els=new Map();
const el=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{removeProperty(){}},classList:{add(){},remove(){},toggle(){}},removeAttribute(){},getAttribute(){return null},querySelector(){return null},replaceChildren(){},append(){}});return els.get(id);};
let event,submitted,log;
const doc={readyState:'complete',getElementById:el,querySelector(){return null},createElement(){return {}},addEventListener(){},dispatchEvent(e){event=e.detail}};
w.addEventListener=()=>{};
w.appState={selectedMode:'snapshot',selectedLevel:'elementary',customTimeLimit:60};
w.currentTheme={id:'audit',scoringData:{elementary:{words:[{text:'bus',category:'object'},{text:'less',category:'object'}],chunks:[{text:'bus',category:'object'},{text:'by bus',category:'object'}],sentences:[{text:'I travel by bus.',category:'object'}]}}};
w.snapshotFinalResult=w.getSnapshotFinalResult('Less. I travel by buses.',w.currentTheme,'elementary',60);
w.resetScore();
w.renderSnapshotResult=()=>{throw Error('legacy result unexpectedly used')};
w.setupSubmitButton=x=>submitted=x;w.saveLearningLog=x=>log=x;
vm.runInNewContext(fs.readFileSync(new URL('../js/snapshot_result_ui.js',import.meta.url),'utf8'),{window:w,document:doc,MutationObserver:class{observe(){}},CustomEvent:class{constructor(type,options){this.detail=options.detail}},console});
w.renderSnapshotResult();
const html=el('snapshot-item-grid').innerHTML;
assert.match(html,/data-status="cleared"[\s\S]*?単語[\s\S]*?bus/);
assert.match(html,/data-status="cleared"[\s\S]*?チャンク[\s\S]*?bus/);
assert.match(html,/data-status="missed"[\s\S]*?by bus/);
assert.equal((html.match(/snapshot-item-row/g)||[]).length,5);
assert.match(el('ranking-container').innerHTML,/Less\. I travel by buses\./);
assert.equal(event.completion,w.snapshotFinalResult.completionRate);
assert.equal(submitted,event.completion);
assert.equal(log.score,w.snapshotFinalResult.score);
console.log('Actual Result renderer: overlapping words/chunks, Transcript, event, submission and learning history agree.');
