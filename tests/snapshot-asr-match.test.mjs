import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const w={};vm.runInNewContext(fs.readFileSync(new URL('../js/scoring.js',import.meta.url),'utf8'),{window:w});
const t=JSON.parse(fs.readFileSync(new URL('../data/themes/theme_l2_101.json',import.meta.url)));
const spoken='This chart shows school transport. Bus is the most popular choice. 40% of students travel by bus.';
const preview=w.getSnapshotScorePreview(spoken,t,'elementary');
w.resetScore();w.calculateScore(spoken,t,'elementary');
const final=w.getCompletionStats(t,'elementary');
assert.equal(preview.completionRate,100);assert.equal(final.completionRate,100);
assert.ok(final.clearedWords.some(x=>x.text==='percent'));
assert.ok(final.clearedChunks.some(x=>x.text==='forty percent'));
assert.ok(final.clearedSentences.some(x=>x.text.startsWith('Forty percent')));
assert.equal(w.flexibleMatch('forty percent','14%','chunk'),false);
assert.equal(w.flexibleMatch('forty percent','40','chunk'),false);
assert.equal(w.flexibleMatch('twenty-five percent','25 per cent','chunk'),true);
assert.equal(w.flexibleMatch('students','student','word'),true);
assert.equal(w.flexibleMatch('rise','rose','word'),true);
assert.equal(w.flexibleMatch('bus','business','word'),false);
assert.equal(w.flexibleMatch('by bus','bus by','chunk'),false);
assert.equal(w.flexibleMatch('the chart shows','the chart show','sentence'),false);
console.log('ASR digits, percent, exact order, inflection and live/final parity passed.');
const exact = 'Less, BUS! The school-bus is popular.';
for(const level of ['elementary','junior_high','high_school']){
  const result=w.getSnapshotFinalResult(exact,t,level,60);
  w.resetScore();
  for(const word of ['less','bus']){
    assert.ok(result.stats.clearedWords.some(x=>x.text===word));
    assert.ok(!result.stats.missedWords.some(x=>x.text===word));
    for(const c of Object.values(result.stats.categories)){
      assert.ok(!c.missed.some(x=>x.text===word));
    }
  }
  assert.equal(result.transcript,exact);
}
assert.equal(w.flexibleMatch('less','unless','word'),false);
assert.equal(w.flexibleMatch('bus','business','word'),false);
assert.equal(w.flexibleMatch('bus','The bus’s door','word'),true);
assert.equal(w.flexibleMatch('less','“less”','word'),true);
assert.equal(w.flexibleMatch('less than','less','chunk'),false);
console.log('Final transcript: less and bus cleared in all three levels, even after live score reset.');
