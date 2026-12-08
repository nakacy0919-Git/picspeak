import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const w={};vm.runInNewContext(fs.readFileSync(new URL('../js/scoring.js',import.meta.url),'utf8'),{window:w});
const levels=['elementary','junior_high','high_school'];
let count=0,models=0,min=Infinity;
for(const id of JSON.parse(fs.readFileSync(new URL('../data/theme_list.json',import.meta.url)))){
 let t=JSON.parse(fs.readFileSync(new URL('../data/themes/'+id+'.json',import.meta.url)));if(Array.isArray(t))t=t[0];
 for(const l of levels){
  const list=w.getSnapshotModels(t,l);assert.ok(list.length>=2,id+'/'+l);
  for(const m of list){const r=w.getSnapshotFinalResult(m.text,t,l,60);assert.equal(r.completionRate,100,id+'/'+l);assert.equal(Object.values(r.rubric.content).reduce((a,b)=>a+b,0),40);assert.equal(Object.values(r.rubric.language).reduce((a,b)=>a+b,0),60);}
  const empty=w.getSnapshotFinalResult('',t,l,60);assert.equal(empty.completionRate,0);
  const one=t.scoringData[l].sentences[0].text;
  assert.equal(w.getSnapshotFinalResult(one,t,l,60).completionRate,w.getSnapshotFinalResult(Array(5).fill(one).join(' '),t,l,60).completionRate,id+'/'+l+' repeat');
  count++;models+=list.length;min=Math.min(min,list.length);
 }
}
console.log({count,models,min});
