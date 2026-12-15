import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const w={};vm.runInNewContext(fs.readFileSync('js/scoring.js','utf8'),{window:w});
const ids=JSON.parse(fs.readFileSync('data/theme_list.json','utf8'));
const missing=[],badModels=[];let levels=0;
for(const id of ids){
 let t=JSON.parse(fs.readFileSync('data/themes/'+id+'.json','utf8'));if(Array.isArray(t))t=t[0];
 for(const level of ['elementary','junior_high','high_school']){
  const agg=w.getAggregatedData(t,level),sets=Object.fromEntries(Object.entries(agg).map(([k,v])=>[k,new Set(v.map(x=>x.text))]));
  const stats=w.getCompletionStats(t,level,sets);
  const absent=['object','attribute','detail','gist'].filter(k=>stats.categories[k].max===0);
  if(absent.length||stats.completionRate!==100)missing.push({id,level,absent,legacyCoverage:stats.completionRate});
  const models=(t.scoringData[level].sentences||[]).slice(0,4);
  const result=w.getSnapshotFinalResult(models.map(x=>x.text).join(' '),t,level,60);
  if(result.completionRate!==100)badModels.push({id,level,score:result.completionRate,modelCount:models.length});
  levels++;
 }
}
console.log(JSON.stringify({themes:ids.length,levels,legacyCategoryGaps:missing,finalModelFailures:badModels},null,2));
assert.equal(badModels.length,0,'current final model rubric must reach 100');

const expected=JSON.parse(fs.readFileSync('tests/fixtures/legacy-category-gaps.json','utf8')).legacyCategoryGaps;
assert.deepEqual(missing,expected,'legacy coverage gap inventory changed; review data');
