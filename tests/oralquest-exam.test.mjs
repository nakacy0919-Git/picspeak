import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSteps, readingScore, scoreAnswer, summarizeAnswers} from '../js/oralquest_exam.js';
const {lessons}=JSON.parse(fs.readFileSync(new URL('../data/oralquest_master.json',import.meta.url)));
test('all 150 master lessons retained; only image-ready sets exposed',()=>{
 assert.equal(lessons.length,150);
 const available=lessons.filter(l=>l.practice_ready);
 assert.deepEqual(Object.fromEntries(['3','p2','p2plus','2','p1'].map(g=>[g,available.filter(l=>l.grade===g).length])),{'3':20,p2:30,p2plus:30,'2':30,p1:30});
 for(const l of available){
  assert.ok(fs.existsSync(new URL('../'+l.practice_image,import.meta.url)));
  const steps=buildSteps(l);
  assert.equal(steps.filter(s=>s.type==='question').length,l.questions.length+(l.grade==='p1'&&l.narration?1:0));
  for(const s of steps) if(s.image)assert.ok(fs.existsSync(new URL('../'+s.image,import.meta.url)),s.image);
  for(const s of steps.filter(s=>s.type!=='prep')){
   assert.equal(scoreAnswer(s,'').score,0);
   assert.ok(scoreAnswer(s,s.type==='reading'?s.text:s.question.model_answers[0].en).score>0,s.title);
  }
 }
});
test('reading and picture content practice scoring',()=>{
 assert.equal(readingScore('A boy runs.','A boy runs.'),100);
 assert.equal(readingScore('A boy runs.',''),0);
 const s={type:'question',question:{coverage_targets:['A boy is reading a book.','A woman is carrying a bag.']}};
 assert.ok(scoreAnswer(s,'A boy is reading a book. A woman is carrying a bag.').score>scoreAnswer(s,'A boy is reading a book.').score);
 assert.equal(scoreAnswer(s,'unrelated').score,0);
});
test('result overview counts recognized responses and selects the lowest score',()=>{
 assert.deepEqual(summarizeAnswers([{score:80,text:'Hello'},{score:0,text:''},{score:50,text:'A book'}]),{total:43,answered:2,weakest:1});
 assert.deepEqual(summarizeAnswers([]),{total:0,answered:0,weakest:-1});
 assert.deepEqual(summarizeAnswers([{score:0,text:' '},{score:0,text:''}]),{total:0,answered:0,weakest:0});
});
test('per-question score exposes bounded components and actual keyword evidence',()=>{
 const photo={type:'question',question:{coverage_targets:['A boy is reading a book.','A woman is carrying a bag.']}};
 const full=scoreAnswer(photo,'A boy is reading a book. A woman is carrying a bag.');assert.equal(full.score,100);assert.equal(full.components.reduce((n,c)=>n+c.max,0),100);assert.ok(full.keywords.includes('book'));
 const partial=scoreAnswer(photo,'A boy is reading a book.');assert.ok(partial.score<full.score);assert.equal(partial.components.reduce((n,c)=>n+c.points,0),partial.score);
 const general={type:'question',question:{type:'opinion',prompt_en:'Should schools provide books?',model_answers:[{en:'Yes. Books help students learn.'}]}};
 const detailed=scoreAnswer(general,'Yes, because books help students learn and improve their reading skills.');const short=scoreAnswer(general,'Yes.');assert.ok(detailed.score>short.score);assert.ok(detailed.keywords.includes('books'));assert.equal(detailed.components.reduce((n,c)=>n+c.max,0),100);
 assert.ok(detailed.note.includes('未判定'));assert.equal(scoreAnswer(general,'').score,0);
});
