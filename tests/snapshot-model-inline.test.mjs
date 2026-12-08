import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
let instance,overlay;
const handlers={};
const make=()=>({textContent:'',dataset:{},style:{setProperty(k,v){this[k]=v}},setAttribute(){},focus(){},remove(){},addEventListener(k,v){this[k]=v},querySelector(k){return this.nodes[k]??=(make())},nodes:{}});
class Recognition {constructor(){instance=this;}start(){}stop(){this.onend?.()}abort(){this.aborted=true}}
const w={appState:{selectedMode:'snapshot',selectedLevel:'elementary'},currentTheme:{imageSrc:'test.webp'},getSnapshotModels:(t,l)=>[1,2,3].map(i=>({text:l+' '+i,ja:'モデル'})),picSpeakEscapeHTML:x=>String(x),picSpeakPracticeMatchRate:(a,b)=>a===b?100:40,SpeechRecognition:Recognition,addEventListener(){},speechSynthesis:{cancel(){}},playResultTTS(){}};
const document={createElement(){overlay=make();return overlay},body:{append(){}},addEventListener(k,v){handlers[k]=v}};
vm.runInNewContext(fs.readFileSync(new URL('../js/snapshot_models.js',import.meta.url),'utf8'),{window:w,document,setTimeout,clearTimeout,alert(){}});
w.openSnapshotModels();assert.match(overlay.innerHTML,/ps-model-reading-panel/);assert.match(overlay.innerHTML,/Model 3/);
function click(selector,dataset={}){overlay.click({target:{closest:s=>s===selector?{dataset}:null}})}
click('[data-model-read]');assert.equal(overlay.querySelector('[data-model-read]').textContent,'■ STOP');
const first=instance;const partial=[{transcript:'elementary'}];partial.isFinal=false;first.onresult({results:[partial]});assert.equal(overlay.querySelector('.ps-model-rate').textContent,'40%');
const final=[{transcript:'elementary 1'}];final.isFinal=true;first.onresult({results:[final]});assert.equal(overlay.querySelector('.ps-model-rate').textContent,'100%');assert.equal(overlay.querySelector('[data-model-read]').textContent,'↻ RETRY');
click('[data-model-read]');const second=instance;click('[data-model-level]',{modelLevel:'high_school'});assert.ok(second.aborted);assert.match(overlay.innerHTML,/high_school 1/);assert.equal(overlay.querySelector('.ps-model-rate').textContent,'—');
click('[data-model-index]',{modelIndex:'2'});assert.match(overlay.innerHTML,/high_school 3/);assert.equal(w.appState.selectedLevel,'elementary');
click('[data-model-read]');const third=instance;click('[data-model-close]');assert.ok(third.aborted);
console.log('Inline model recording, transcript, 100%, retry, switches, cancellation and level isolation passed.');
assert.match(w.picSpeakModelHighlight('The bus travels quickly.','The bus walks quickly.'),/is-match">The<.*is-match">bus<.*is-unmatched">walks<.*is-match">quickly</);
assert.match(w.picSpeakModelHighlight('school bus','school-bus'),/is-match">school<.*-.*is-match">bus</);
assert.equal((w.picSpeakModelHighlight('bus','bus bus').match(/is-match"/g)||[]).length,1);
assert.match(overlay.innerHTML,/上級編/);
console.log('Ordered transcript highlighting, punctuation and repeated word checks passed.');
