// Run from repository root: node scripts/audit-scene-highlights.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};
new Function('window',fs.readFileSync('js/scoring.js','utf8')+'\n'+fs.readFileSync('js/scene_highlight.js','utf8'))(window);
const {resolve,paint}=window.PicSpeakSceneHighlight;
assert.equal(resolve('Her friend is pointing at the floor.',{},'theme_l2_001').label,'friend / pointing');
assert.equal(resolve('She looks very worried.',{woman:{x:55,y:45}},'legacy').kind,'pronoun');
assert.equal(resolve('Unrelated statement',{},'legacy'),null);
assert.equal(resolve('book',{book:{x:999,y:50}},'legacy'),null);
assert.equal(resolve('book',{book:{x:55,y:50}},'legacy').kind,'registered');
assert.equal(resolve('Two men are standing.',{man:{x:55,y:50}},'legacy').kind,'registered');
assert.equal(resolve('They are playing soccer.',{ball:{x:50,y:85}},'legacy').kind,'related');
assert.equal(resolve('I see many children.',{boy:{x:30,y:50},girl:{x:70,y:50}},'legacy').kind,'combined');
assert.equal(resolve('A girl is wearing a hat.',{girl1:{x:30,y:50,word:'girl'},hat1:{x:31,y:32,word:'hat'}},'legacy').kind,'combined');
assert.equal(resolve('Many passengers are standing.',{passenger1:{x:10,y:30,word:'passenger'},passenger2:{x:90,y:30,word:'passenger'}},'legacy').kind,'combined');
assert.equal(resolve('A woman is reading a book.',{woman:{x:20,y:40},book:{x:80,y:60}},'legacy').kind,'combined');
assert.equal(resolve('The teacher is demonstrating a pose.',{},'theme_396').label,'先生と説明図');
assert.equal(resolve('They are forming a structure together.',{},'theme_396').kind,'not-depicted');
assert.equal(resolve('A girl is wearing a white hat.',{hat1:{x:58,y:48}},'theme_390').kind,'not-depicted');
assert.equal(resolve('They sit on a colorful mat.',{},'theme_390').label,'ピクニックシート');
assert.equal(resolve('The boxer on the right is wearing blue gloves.',{},'theme_l2_071').label,'青いグローブ');
assert.equal(resolve('There is a white helmet on the table.',{},'theme_l2_074').label,'白いヘルメット');
assert.equal(resolve('The elderly couple is holding a framed black-and-white photograph.',{},'theme_l2_069').label,'家族写真');
assert.equal(resolve('He is wearing a helmet.',{},'theme_l2_028').label,'打者のヘルメット');
assert.equal(resolve('She is also adjusting her backpack before they continue walking.',{},'theme_l2_013').pin.x,15);
assert.equal(resolve('Her upright stance indicates that she is trying to maintain stability while performing an elegant motion.',{},'theme_l2_030').label,'左側のフープ選手');
assert.equal(resolve('I see many people.',{},'theme_399').kind,'not-depicted');
assert.equal(resolve('We should not ignore such bad behavior in the schoolyard.',{},'theme_323').kind,'scene-wide');
assert.equal(resolve('They are pointing at a colorful bar chart.',{},'theme_328').label,'タブレットの棒グラフと指');
assert.equal(resolve('There is a watering can on the right.',{},'theme_l2_052').pin.x,90);
assert.equal(resolve('She is wearing a helmet.',{},'theme_l2_019').pin.x,18);
assert.equal(resolve('The line becomes almost flat at the end.',{},'theme_l2_097').label,'グラフ右下の横ばい部分');
assert.equal(resolve('The other student is wearing a helmet.',{},'theme_l2_036').pin.x,79);
assert.equal(resolve('There is a wide crosswalk in front.',{},'theme_l2_038').label,'手前の横断歩道');
assert.equal(resolve('Another girl is taking a picture.',{},'theme_l2_016').pin.x,84);
assert.equal(resolve('A big ray is swimming in the tank.',{},'theme_l2_021').label,'水槽上部のエイ');
assert.equal(resolve('He is waiting for the ball.',{},'theme_l2_027').label,'右側のリバウンドを待つ選手');
assert.equal(resolve('There are clean towels on the table.',{},'theme_l2_032').pin.x,40);
assert.equal(resolve('The woman is sitting on the right.',{},'theme_l2_044').pin.x,70);
assert.equal(resolve('Red and orange areas show where the danger may be greatest.',{},'theme_l2_064').label,'地図上の赤とオレンジの危険区域');
assert.equal(resolve('The lights are shining on the water.',{},'theme_l2_073').pin.y,66);
assert.equal(resolve("It is eight o'clock in the morning.",{},'theme_316').pin.x,34);
assert.equal(resolve('The score on the board is 40 to 38.',{},'theme_334').label,'40対38の得点板');
assert.equal(resolve('The girl is pointing at her painting on the table.',{},'theme_354').kind,'not-depicted');
assert.equal(resolve('The boy is wearing safety glasses to protect his eyes.',{},'theme_357').pin.x,27);
assert.equal(resolve('She has a star map.',{},'theme_371').pin.x,79);
assert.equal(resolve('A man is holding his computer.',{},'theme_l2_006').pin.x,81);
assert.equal(resolve('She is adding fresh soil around the plant.',{},'theme_l2_015').label,'母親の手元と土の入った鉢');
assert.equal(resolve('She appears to be preparing an outline for their presentation.',{},'theme_l2_020').pin.x,75);
const mark={style:{},dataset:{}},img={naturalWidth:1600,naturalHeight:900,getBoundingClientRect:()=>({left:10,top:10,width:800,height:600})},frame={getBoundingClientRect:()=>({left:10,top:10})},label={};
assert(paint(mark,img,frame,null,label));assert.equal(mark.dataset.scope,'scene');assert.equal(mark.style.height,'450px');assert.equal(label.textContent,'場面全体・位置未特定');
assert(paint(mark,img,frame,resolve('book',{book:{x:55,y:50}},'legacy'),label));assert.equal(mark.dataset.scope,'region');
const catalog=JSON.parse(fs.readFileSync('data/theme_catalog.json','utf8'));
const rows=[];
for(const entry of catalog){
  const raw=JSON.parse(fs.readFileSync(path.join('data/themes',entry.id+'.json'),'utf8'));
  const theme=Array.isArray(raw)?raw[0]:raw;
  assert(theme&&theme.scoringData,entry.id+': missing scoringData');
  const targets=[...new Map(Object.values(theme.scoringData).flatMap(level=>['words','chunks','sentences'].flatMap(kind=>(level[kind]||[]).map(a=>[kind+':'+a.text,{...a,kind}])))).values()];
  const row={id:entry.id,title:entry.titleJa,legacy:!String(entry.id).startsWith('theme_l2_'),pins:Object.keys(theme.pins||{}).length,total:targets.length,counts:{},sentences:0,unresolvedSentences:0,unresolved:[],sceneWide:[],notDepicted:[]};
  for(const item of targets){
    const found=resolve(item.text,theme.pins,theme.id,'',item.region||item.pin);
    const kind=found?.kind||'unresolved';row.counts[kind]=(row.counts[kind]||0)+1;
    if(item.kind==='sentences')row.sentences++;
    if(kind==='scene-wide')row.sceneWide.push({text:item.text,ja:item.ja,kind:item.kind});
    if(kind==='not-depicted')row.notDepicted.push({text:item.text,ja:item.ja,kind:item.kind});
    if(!found){row.unresolved.push({text:item.text,ja:item.ja,kind:item.kind});if(item.kind==='sentences')row.unresolvedSentences++;}
    else {assert(Number.isFinite(Number(found.pin.x))&&Number.isFinite(Number(found.pin.y)),entry.id+': invalid region');assert(Number(found.pin.x)>=0&&Number(found.pin.x)<=100&&Number(found.pin.y)>=0&&Number(found.pin.y)<=100,entry.id+': out of bounds');}
  }
  rows.push(row);
}
function summarize(rows){return {themes:rows.length,pins:rows.reduce((n,r)=>n+r.pins,0),expressions:rows.reduce((n,r)=>n+r.total,0),unresolved:rows.reduce((n,r)=>n+r.unresolved.length,0),sentences:rows.reduce((n,r)=>n+r.sentences,0),unresolvedSentences:rows.reduce((n,r)=>n+r.unresolvedSentences,0),sceneWide:rows.reduce((n,r)=>n+r.sceneWide.length,0),notDepicted:rows.reduce((n,r)=>n+r.notDepicted.length,0),visualRegion:rows.reduce((n,r)=>n+(r.counts['visual-region']||0),0),zeroPins:rows.filter(r=>r.pins===0).map(r=>r.id)};}
const summary={all:summarize(rows),legacy:summarize(rows.filter(r=>r.legacy)),newSeries:summarize(rows.filter(r=>!r.legacy))};
fs.writeFileSync('highlight-audit.json',JSON.stringify({method:'Data-only audit, not visual verification; unresolved entries use labeled whole-scene fallback.',summary,rows},null,2));
console.log('HIGHLIGHT_AUDIT '+JSON.stringify(summary));
for(const r of rows)console.log(r.id+' '+r.sentences+' sentences, '+r.unresolvedSentences+' unresolved; '+r.total+' expressions, '+r.unresolved.length+' unresolved');
