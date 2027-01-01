import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildSteps,materialMarkup,scoreAnswer} from '../js/oralquest_exam.js';

const {lessons}=JSON.parse(fs.readFileSync(new URL('../data/oralquest_master.json',import.meta.url)));
const active=lessons.filter(l=>l.practice_ready);
const sharedPhoto='assets/images/oralquest/held-exam-card.webp';

test('every active grade and material-bearing step uses the same physical card',()=>{
 const byGrade=new Set();
 let textSteps=0,imageSteps=0,conversationSteps=0;
 for(const l of active){
  byGrade.add(l.grade);
  const steps=buildSteps(l);
  for(const s of steps){
   const html=materialMarkup(s,l.title_en);
   if(s.text||s.image){
    assert.ok(html.includes('class="held-card"'),l.id);
    assert.ok(html.includes(sharedPhoto),l.id);
    assert.equal(html.split(sharedPhoto).length,2,l.id);
    if(s.text){
     textSteps++;
     assert.ok(html.includes('class="held-title"'),l.id);
     assert.ok(html.includes('class="passage"'),l.id);
    }else{
     imageSteps++;
     assert.ok(html.includes(s.image),l.id);
     assert.ok(html.includes('class="image-frame"'),l.id);
    }
   }else{
    conversationSteps++;
    assert.equal(html,'',l.id); // Do not add visual clues to card-free questions.
   }
   if(s.type!=='prep'){
    assert.equal(scoreAnswer(s,'').score,0,l.id);
    assert.ok(scoreAnswer(s,s.type==='reading'?s.text:s.question.model_answers[0].en).score>0,l.id);
   }
  }
 }
 assert.deepEqual([...byGrade].sort(),['2','3','p1','p2','p2plus']);
 assert.ok(textSteps>0&&imageSteps>0&&conversationSteps>0);
 assert.ok(fs.existsSync(new URL('../'+sharedPhoto,import.meta.url)));
});

test('card title, passage and opening remain live, escaped content',()=>{
 const html=materialMarkup({text:'A < B & "C".',opening:"Let's go."},'<b>Title</b>');
 assert.match(html,/&lt;b&gt;Title&lt;\/b&gt;/);
 assert.match(html,/A &lt; B &amp; &quot;C&quot;\./);
 assert.match(html,/Let&#39;s go\./);
 assert.ok(!html.includes('<b>Title</b>'));
 const photo=materialMarkup({image:'assets/example.webp',question:{highlight_regions:[{bounds_pct:[1,2,40,60]}]}},'Title');
 assert.match(photo,/data-bounds="1,2,40,60"/);
 assert.match(photo,/id="zoom-image"/);
});
