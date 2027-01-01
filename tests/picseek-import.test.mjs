import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm, { Script } from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url));
const html = read('picseek.html').toString();
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const stages = JSON.parse(script.match(/const STAGES=(\[.*?\]),\s*W=/s)[1]);
const dimensions = /W=(\d+),H=(\d+)/.exec(script).slice(1).map(Number);

test('standalone PicSeek inline game script parses', () => {
  assert.doesNotThrow(() => new Script(script));
  assert.match(html, /href="play.html"/);
  assert.match(html, /name="robots" content="noindex"/);
  assert.ok(existsSync(new URL('../assets/picspeaklogo.png', import.meta.url)));
});

test('all 66 missions have valid answer rectangles, source images, thumbnails, and grammar explanations', () => {
  assert.deepEqual(stages.map(s => [s.id, s.missions.length]), [['park',10],['beach',8],['market',8],['space',10],['museum',10],['school',10],['harbor',10]]);
  const [width,height] = dimensions;
  for (const stage of stages) {
    assert.equal(stage.src, 'assets/picseek/' + stage.file);
    const image = read(stage.src);
    assert.equal(image.toString('ascii',0,4),'RIFF');
    assert.equal(image.toString('ascii',8,12),'WEBP');
    const thumbnail=read('assets/picseek/thumbs/'+stage.file);
    assert.equal(thumbnail.toString('ascii',8,12),'WEBP');
    assert.ok(thumbnail.length<image.length);
    for (const mission of stage.missions) {
      assert.ok(mission.text.includes(mission.focus), mission.text);
      assert.ok(mission.title && mission.explanation && mission.pattern, mission.text);
      for (const box of [mission.box, mission.cropBox].filter(Boolean)) {
        const [x1,y1,x2,y2] = box;
        assert.ok(x1 >= 0 && y1 >= 0 && x2 > x1 && y2 > y1 && x2 <= width && y2 <= height, mission.text);
      }
    }
  }
});

test('approved home placement adds a separate PicSeek preview button', () => {
  const home=read('play.html').toString();
  assert.match(home, /class="grid ps-seven-grid/);
  const button=home.match(/<button[^>]*id="ps-picseek-open"[^>]*>[\s\S]*?<\/button>/)[0];
  assert.doesNotMatch(button, /\bmode-btn\b|data-mode=/);
  assert.match(button, /assets\/home\/picseek\.webp/);
  assert.match(read('picseek.html').toString(), /class="picseek-locked" data-picseek-page/);
  assert.ok(existsSync(new URL('../docs/picseek/play-layout-proposal.patch', import.meta.url)));
});

function harness(withAudio=false){
  const nodes=new Map(), timers=new Map(), spoken=[]; let seq=0;
  class Element {
    constructor(){
      this.dataset={}; this.style={setProperty(k,v){this[k]=v}};
      this.children=[]; this.selectors=new Map(); this.textContent='';
      this.clientWidth=800; this.clientHeight=600;
      const cls=new Set(); this.classList={add:(...a)=>a.forEach(x=>cls.add(x)),remove:(...a)=>a.forEach(x=>cls.delete(x)),toggle:(x,force)=>{const on=force??!cls.has(x);on?cls.add(x):cls.delete(x);return on},contains:x=>cls.has(x)};
    }
    querySelector(s){if(!this.selectors.has(s))this.selectors.set(s,new Element());return this.selectors.get(s)}
    addEventListener(){} setAttribute(k,v){this[k]=v} remove(){}
    append(...items){this.children.push(...items)} replaceChildren(...items){this.children=[...items]}
    getBoundingClientRect(){return {left:0,top:0,right:800,bottom:600,width:800,height:600}}
  }
  const body=new Element();
  const document={body,getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)},createElement(){return new Element()},createTextNode(t){return {textContent:t}},querySelectorAll(){return []}};
  const window={innerWidth:1024,innerHeight:768,addEventListener(){},speechSynthesis:{cancel(){},getVoices(){return []},speak(u){spoken.push(u.text);u.onstart?.();u.onend?.()}}};
  const players=[], contexts=[], requests=[];
  let pendingFetch=null, failFetch=false;
  class ContextMock{
    constructor(){this.state='suspended';this.destination={};contexts.push(this)}
    resume(){this.state='running';return Promise.resolve()}
    decodeAudioData(){return Promise.resolve({duration:300})}
    createBufferSource(){const source={playbackRate:{value:1},connect(){},disconnect(){},start(...args){this.args=args;this.started=true},stop(){this.stopped=true}};players.push(source);return source}
  }
  const fetchMock=src=>{requests.push(src);if(failFetch)return Promise.reject(new Error('Network'));if(pendingFetch)return pendingFetch;return Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})};
  if(withAudio)window.AudioContext=ContextMock;
  const {createContext,runInContext}=vm;
  const ctx=createContext({document,window,console,...(withAudio?{fetch:fetchMock}:{}),SpeechSynthesisUtterance:class{constructor(text){this.text=text}},setTimeout(fn,ms){timers.set(++seq,{fn,ms});return seq},clearTimeout(id){timers.delete(id)},setInterval(){return 0}});
  runInContext(script,ctx);
  const run=s=>runInContext(s,ctx);
  run('game.sound=false');
  return {run,window,spoken,nodes,players,contexts,requests,settle:()=>new Promise(resolve=>setImmediate(resolve)),defer(){let resolve;pendingFetch=new Promise(r=>resolve=r);return ()=>{pendingFetch=null;resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})}},fail(){failFetch=true},flush(ms){for(const [id,t] of [...timers])if(t.ms===ms&&timers.has(id)){timers.delete(id);t.fn()}}};
}

test('all seven Solo games score correct targets, reject off-target taps, show grammar and finish',()=>{
  for(const stage of stages){
    const {run,flush}=harness();
    run(`setConfig('stage','${stage.id}'); startGame()`);
    assert.equal(run('total()'),stage.missions.length);
    assert.equal(run('game.stage.src'),stage.src);
    assert.equal(run('answerImage(boards.solo,-1,-1)'),false);
    for(const [i,m] of stage.missions.entries()){
      const [x1,y1,x2,y2]=m.box;
      assert.equal(run(`answerImage(boards.solo,${(x1+x2)/2},${(y1+y2)/2})`),true);
      assert.equal(run('boards.solo.score'),i+1);
      flush(520);
      assert.equal(run('game.phase'),'review');
      assert.equal(run("boards.solo.review.querySelector('.grammarTitle').textContent"),m.title);
      assert.ok(run("boards.solo.review.querySelector('.cropImage').style.backgroundImage").includes(stage.src));
      const crop=JSON.parse(run('JSON.stringify(cropFor(mission().cropBox||mission().box))'));
      assert.ok(crop[0]>=0 && crop[1]>=0 && crop[0]+crop[2]<=dimensions[0]+0.01 && crop[1]+crop[3]<=dimensions[1]+0.01);
      run('reviewNext(boards.solo)');
    }
    assert.equal(run('game.phase'),'finished');
  }
});

test('duel scores first and second separately, requires both Ready and handles timeouts',()=>{
  const {run,flush,window}=harness();
  run("setConfig('play','duel');startGame()");
  assert.equal(run('boards.p1.rotation'),90); assert.equal(run('boards.p2.rotation'),-90);
  window.innerWidth=768;window.innerHeight=1024;run('layoutDuel()');
  assert.equal(run('boards.p1.rotation'),180);assert.equal(run('boards.p2.rotation'),0);
  run('const [a,b,c,d]=mission().box; answerImage(boards.p1,(a+c)/2,(b+d)/2);answerImage(boards.p2,(a+c)/2,(b+d)/2)');
  assert.equal(run('boards.p1.score'),2);assert.equal(run('boards.p2.score'),1);
  flush(520);assert.equal(run('game.phase'),'review');
  run('reviewNext(boards.p1)');assert.equal(run('game.round'),0);
  run('reviewNext(boards.p2)');assert.equal(run('game.round'),1);
  run('expireRound()');assert.equal(run('game.phase'),'review');assert.equal(run('boards.p1.timeout'),1);assert.equal(run('boards.p2.timeout'),1);
});

test('listening uses a shared utterance, configuration locks and skip advances',()=>{
  const {run,flush,spoken}=harness();
  run("setConfig('mode','listening');setConfig('play','duel');startGame()");
  assert.equal(spoken.length,1);
  run("setConfig('mode','reading');setConfig('play','solo');speakMission()");
  assert.equal(run('game.mode'),'listening');assert.equal(run('game.play'),'duel');
  assert.equal(spoken.length,2);
  run('skipBoard(boards.p1);skipBoard(boards.p2)');flush(300);
  assert.equal(run('game.phase'),'review');assert.equal(run('boards.p1.skipped'),1);assert.equal(run('boards.p2.skipped'),1);
  run("exitGame();setConfig('play','solo');startGame();skipBoard(boards.solo)");flush(220);
  assert.equal(run('game.round'),1);assert.equal(run('boards.solo.skipped'),1);
});

test('coordinate conversion handles every supported rotation',()=>{
  const {run}=harness();
  const cases=[[0,200,150],[90,600,150],[-90,200,450],[180,600,450]];
  for(const [rotation,x,y] of cases){
    assert.equal(run(`JSON.stringify(normalizedPoint({left:0,top:0,right:800,bottom:600,width:800,height:600},${rotation},${x},${y}))`),'[0.25,0.25]');
  }
});

test('selection page provides all seven picture choices, clear play and challenge fields, selected summary and start',()=>{
  const {run,nodes}=harness();
  assert.equal(nodes.get('stageChoices').children.length,7);
  run("setConfig('stage','space');setConfig('play','duel');setConfig('mode','listening')");
  assert.match(nodes.get('selectedStage').textContent,/Space Station/);
  assert.match(nodes.get('setupSummary').textContent,/10 missions · Listening · 2 Players/);
  assert.match(html,/class="setupChoices"/);
  assert.match(html,/class="setupGallery"/);
  assert.match(html,/css\/picseek-setup\.css/);
  assert.match(read('css/picseek-setup.css').toString(),/grid-template-columns:minmax\(240px,300px\)/);
  assert.match(read('css/picseek-setup.css').toString(),/max-width:550px/);
});

test('three levels retain every original answer box and all 198 prompts',()=>{
  const {run}=harness();
  let count=0;
  for(const stage of stages){
    for(const level of ['beginner','intermediate','advanced']){
      run(`setConfig('stage','${stage.id}');setConfig('level','${level}');startGame()`);
      for(const [i,base] of stage.missions.entries()){
        run('game.round='+i);
        const actual=JSON.parse(run('JSON.stringify(mission())'));
        assert.deepEqual(actual.box,base.box);
        assert.equal(actual.text===base.text,level==='beginner');
        assert.ok(actual.text.length>0);
        count++;
      }
      run('exitGame()');
    }
  }
  assert.equal(count,198);
  run("setConfig('stage','harbor');setConfig('level','advanced');startGame()");
  assert.equal(run('game.level'),'advanced');
});
test('21 complete recording packs contain 198 ordered audio segments',()=>{
 const {run}=harness();
 const packs=JSON.parse(run('JSON.stringify(VOICE_PACKS)'));
 let count=0;
 for(const [id,levels] of Object.entries(packs)){
   for(const [level,p] of Object.entries(levels)){
     const stage=stages.find(s=>s.id===id);
     assert.equal(p.segments.length,stage.missions.length);
     assert.ok(existsSync(new URL('../'+p.src,import.meta.url)));
     assert.ok(read(p.src).length>20000);
     for(const [i,[a,b]] of p.segments.entries()){
       assert.ok(b>a&&a>=0);
       assert.equal(a,i?p.segments[i-1][1]:0);
       count++;
     }
   }
 }
 assert.equal(count,198);
 assert.equal(Object.values(packs).flatMap(Object.values).length,21);
 assert.equal(packs.beach.intermediate.segments.length,8);
});
test('all 198 recorded missions advance in solo with correct offsets, speed, and no overlapping playback',async()=>{
 for(const stage of stages)for(const level of ['beginner','intermediate','advanced']){
  const {run,players,spoken,requests,contexts,settle,flush}=harness(true);
  run(`setConfig('stage','${stage.id}');setConfig('level','${level}');setConfig('mode','listening');startGame()`);
  const segments=JSON.parse(run('JSON.stringify(VOICE_PACKS[game.stage.id][game.level].segments)'));
  for(const [i,[start,end]] of segments.entries()){
   await settle();assert.equal(players.length,i+1);
   const player=players[i];assert.deepEqual(player.args,[0,start,end-start]);
   assert.equal(run('game.speaking'),true);
   assert.equal(player.playbackRate.value,1);
   if(i%2===0){
    // Correct -> grammar review -> Next.
    run('answerImage(boards.solo,(mission().box[0]+mission().box[2])/2,(mission().box[1]+mission().box[3])/2)');
    assert.equal(player.stopped,true);flush(520);run('reviewNext(boards.solo)');
   }else{run('skipBoard(boards.solo)');assert.equal(player.stopped,true);flush(220)}
  }
  assert.equal(run('game.phase'),'finished');assert.equal(requests.length,1);assert.equal(contexts.length,1);assert.equal(spoken.length,0);
 }
});
test('recorded playback: replay, end, duel Ready, playback speed, new scene and fallback',async()=>{
 const {run,players,spoken,requests,contexts,settle,flush,fail}=harness(true);
 run("setConfig('stage','park');setConfig('level','advanced');setConfig('mode','listening');setConfig('play','duel');startGame()");
 await settle();assert.equal(players.length,1);
 const oldEnd=players[0].onended;
 run('game.rate=.8;speakMission()');await settle();assert.equal(players.length,2);assert.ok(players[0].stopped);assert.equal(players[1].playbackRate.value,.8);
 oldEnd();assert.equal(run('game.speaking'),true);players[1].onended();assert.equal(run('game.speaking'),false);
 run('skipBoard(boards.p1);skipBoard(boards.p2)');flush(300);
 run('reviewNext(boards.p1)');await settle();assert.equal(players.length,2);
 run('reviewNext(boards.p2)');await settle();assert.equal(players.length,3);assert.equal(players[2].args[1],run('VOICE_PACKS.park.advanced.segments[1][0]'));
 run('exitGame()');assert.ok(players[2].stopped);
 run("setConfig('stage','beach');setConfig('level','intermediate');startGame()");await settle();
 assert.match(requests.at(-1),/sunny_beach_intermediate\.mp3$/);assert.equal(players.length,4);assert.equal(contexts.length,1);
 run('exitGame()');fail();run("setConfig('stage','market');setConfig('level','beginner');startGame()");await settle();assert.equal(spoken.at(-1),run('mission().text'));
});
test('a pending recording never plays the previous question after skipping or leaving',async()=>{
 const {run,players,requests,settle,flush,defer}=harness(true);
 const complete=defer();
 run("setConfig('mode','listening');startGame();skipBoard(boards.solo)");flush(220);
 complete();await settle();
 assert.equal(players.length,1);assert.equal(players[0].args[1],run('VOICE_PACKS.park.beginner.segments[1][0]'));assert.equal(requests.length,1);
 run('exitGame()');assert.equal(players[0].stopped,true);
 const done=defer();run("setConfig('stage','beach');startGame();exitGame()");done();await settle();assert.equal(players.length,1);
});

test('four new scenes retain 30 original recording boundaries and distinct picture answer centers',()=>{
 const manifest=JSON.parse(read('docs/picseek/new-scene-audio-boundaries.json'));
 const {run}=harness();const packs=JSON.parse(run('JSON.stringify(VOICE_PACKS)'));
 for(const scene of stages.slice(3)){
  const original=manifest[scene.id];assert.equal(original.boundaries.length,31);
  assert.equal(original.boundaries[0],0);assert.ok(Math.abs(original.boundaries.at(-1)-original.originalDuration)<.002);
  for(const [i,level] of ['beginner','intermediate','advanced'].entries()){
   const segs=packs[scene.id][level].segments;
   for(const [j,[a,b]] of segs.entries()){
    const expected=original.boundaries[i*10+j+1]-original.boundaries[i*10+j];
    assert.ok(Math.abs(b-a-expected)<.003);
   }
  }
  for(const [i,mission] of scene.missions.entries()){
   const [x1,y1,x2,y2]=mission.box,cx=(x1+x2)/2,cy=(y1+y2)/2;
   for(const [j,other] of scene.missions.entries())if(i!==j){const [a,b,c,d]=other.box;assert.ok(!(cx>=a&&cx<=c&&cy>=b&&cy<=d),scene.id+' overlapping answer centers '+i+'/'+j)}
  }
 }
});

test('duel presents mirrored player controls, scores, and an unambiguous shared timer',()=>{
 const {run,nodes,flush}=harness();
 run("setConfig('play','duel');setConfig('stage','school');setConfig('mode','reading');startGame()");
 assert.match(html,/css\/picseek-duel\.css/);
 for(const id of ['duelSfx1','duelSfx2','duelExit1','duelExit2','score1','score2','duelClock','duelClock2']){
  assert.match(html,new RegExp('id="'+id+'"'));
 }
 assert.equal(nodes.get('duelClock').textContent,'30s');
 assert.equal(nodes.get('duelClock2').textContent,'30s');
 assert.equal(nodes.get('score1').textContent,'0');
 assert.equal(nodes.get('score2').textContent,'0');
 run("showDuelClock(4)");
 assert.equal(nodes.get('duelClock').textContent,'04s');
 assert.equal(nodes.get('duelClock2').textContent,'04s');
 assert.equal(nodes.get('duelTimer1').classList.contains('urgent'),true);
 assert.equal(nodes.get('duelTimer2').classList.contains('urgent'),true);
 run("let [x1,y1,x2,y2]=mission().box;answerImage(boards.p1,(x1+x2)/2,(y1+y2)/2);answerImage(boards.p2,(x1+x2)/2,(y1+y2)/2)");
 assert.equal(nodes.get('score1').textContent,'2');
 assert.equal(nodes.get('score2').textContent,'1');
 flush(520);
 assert.equal(nodes.get('clockLabel1').textContent,'REVIEW');
 assert.equal(nodes.get('clockLabel2').textContent,'REVIEW');
 assert.equal(run('boards.p1.listen.disabled'),true);
 run("reviewNext(boards.p1);reviewNext(boards.p2)");
 assert.equal(nodes.get('duelClock').textContent,'30s');
 assert.equal(nodes.get('duelClock2').textContent,'30s');
 assert.equal(nodes.get('round1').textContent,'02/10');
 assert.equal(nodes.get('round2').textContent,'02/10');
 assert.equal(run('boards.p1.listen.disabled'),false);
 run("$('duelSfx1').onclick()");
 assert.equal(nodes.get('duelSfx1')['aria-pressed'],'true');
 assert.equal(nodes.get('duelSfx2')['aria-pressed'],'true');
 run("$('duelSfx2').onclick()");
 assert.equal(nodes.get('duelSfx1')['aria-pressed'],'false');
 assert.equal(nodes.get('duelSfx2')['aria-pressed'],'false');
 run("$('duelExit1').onclick()");
 assert.equal(run('game.phase'),'setup');
 run("startGame();$('duelExit2').onclick()");
 assert.equal(run('game.phase'),'setup');
});

test('round replay dock preserves full picture in letterbox space and reserves footer when needed',()=>{
 const {run}=harness();
 // Large landscape tablet, picture already width-limited: use bottom gutter.
 assert.equal(run('duelDockExpanded(812,560,W/H,1,64,34)'),false);
 // Height-limited image with enough horizontal letterbox: use side gutter.
 assert.equal(run('duelDockExpanded(790,350,W/H,1,64,34)'),false);
 // Nearly exact 16:9 stage, or zoomed image: avoid any picture overlap.
 assert.equal(run('duelDockExpanded(790,444,W/H,1,64,34)'),true);
 assert.equal(run('duelDockExpanded(812,560,W/H,1.5,64,34)'),true);
 assert.equal(run('duelDockExpanded(390,219,W/H,1,54,30)'),true);
 const css=read('css/picseek-duel.css').toString();
 assert.match(css,/border-radius: 50%/);
 assert.match(css,/rotate\(90deg\)/);
 assert.match(css,/rotate\(-90deg\)/);
 assert.match(css,/rotate\(180deg\)/);
 assert.match(css,/\.gameFoot\.dock-expanded/);
});

test('both player replay buttons control one recording without duplicate playback',async()=>{
 const {run,players,settle}=harness(true);
 run("setConfig('play','duel');setConfig('stage','school');setConfig('mode','listening');startGame()");
 await settle();
 assert.equal(players.length,1);
 assert.equal(run("boards.p1.listen.querySelector('span').textContent"),'Replay');
 assert.equal(run("boards.p2.listen.querySelector('span').textContent"),'Replay');
 run('boards.p1.listen.onclick()');await settle();
 assert.equal(players.length,2);assert.ok(players[0].stopped);
 run('boards.p2.listen.onclick()');await settle();
 assert.equal(players.length,3);assert.ok(players[1].stopped);
 assert.equal(run('boards.p1.listen.dataset.voiceSource'),'recorded');
 assert.equal(run('boards.p2.listen.dataset.voiceSource'),'recorded');
});
