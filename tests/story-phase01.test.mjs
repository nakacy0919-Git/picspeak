import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const root=new URL('..',import.meta.url);
const levels={elementary:[25,45],junior_high:[50,90],high_school:[90,150]};
const words=s=>s.match(/\b[\w]+(?:[-'][\w]+)*\b/g)?.length||0;
test('phase 01: 2 original stories, 8 WebP scenes, 24 correctly sized level passages',()=>{
 const list=read('data/story_list.json');
 const manifest=read('docs/story/phase01_audio_manifest.json').tracks;
 assert.equal(manifest.length,24);
 assert.equal(new Set(manifest.map(t=>t.filename)).size,24);
 for(const id of ['story9','story10']){
  assert.ok(list.includes(id));
  const story=read('data/stories/'+id+'.json');
  assert.equal(story.id,id);assert.equal(story.scenes.length,4);
  assert.equal(story.imageSrc,story.scenes[0].imageSrc);
  for(const [i,s] of story.scenes.entries()){
   assert.equal(s.sceneIndex,i+1);
   assert.equal(s.imageSrc,'assets/images/story/'+id+'_scene'+(i+1)+'.webp');
   const image=fs.readFileSync(new URL(s.imageSrc,root));
   assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
   assert.deepEqual(Object.keys(s.levels).sort(),Object.keys(levels).sort());
   for(const [level,[min,max]] of Object.entries(levels)){
    const d=s.levels[level],count=words(d.readingText);
    assert.ok(count>=min&&count<=max,JSON.stringify({id,scene:i+1,level,count}));
    assert.ok(d.readingJa&&d.retellingModel&&d.retellingJa);
    assert.ok(d.vocabulary.length>=8&&d.vocabulary.every(v=>v.word&&v.meaning));
    assert.equal(d.targets.length,2);assert.ok(d.targets.every(t=>t.text&&t.keywords.length));
    const track=manifest.find(t=>t.storyId===id&&t.scene===i+1&&t.level===level);
    assert.ok(track);assert.equal(track.script,d.readingText);
    assert.equal(track.filename,id+'_scene'+(i+1)+'_'+level+'.mp3');
    assert.equal(track.status,'awaiting_user_audio');assert.equal(d.audioSrc,undefined);
   }
  }
 }
});
