// Oral Quest: original mock interview content (not official EIKEN scoring).
const grades = [
    ['3','3級','基本の受け答え'], ['p2','準2級','行動・状況描写'],
    ['p2plus','準2級プラス','3コマの物語'], ['2','2級','社会的な意見'], ['p1','準1級','4コマ・社会問題']
];
const stop = new Set('a an the is are was were be been being he she they it i you we his her their my our your him them at in on of to for with and or as by from that this these those some one day later then very can could would should do does did have has had'.split(' '));
export function tokens(s) {
    return String(s || '').toLowerCase().replace(/’/g,"'").match(/[a-z]+(?:'[a-z]+)?|\d+/g) || [];
}
function stem(w) {
    const irregular = {went:'go',gone:'go',bought:'buy',brought:'bring',took:'take',taken:'take',made:'make',saw:'see',seen:'see',gave:'give',given:'give',found:'find',thought:'think',said:'say',read:'read',children:'child',men:'man',women:'woman',people:'person',ran:'run',running:'run',swam:'swim',swimming:'swim',sat:'sit',sitting:'sit',wrote:'write',written:'write'};
    if(irregular[w])return irregular[w];
    return w.replace(/ies$/,'y').replace(/(?:ing|ed|es|s)$/,'').replace(/(.)\1$/,'$1').replace(/e$/,'');
}
const meaningful = s => [...new Set(tokens(s).filter(w=>!stop.has(w)).map(stem))];
export function readingScore(expected, spoken) {
    const a=tokens(expected), b=tokens(spoken);
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
        const next=[i];
        for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));
        row=next;
    }
    return a.length?Math.round(100*Math.max(0,1-row[b.length]/a.length)):0;
}
function coverage(target,spoken) {
    const required=meaningful(target), supplied=new Set(meaningful(spoken));
    if(!required.length)return 0;
    return required.filter(w=>supplied.has(w)).length/required.length;
}
export function scoreAnswer(step, spoken) {
    if(step.type==='reading')return {score:readingScore(step.text,spoken),coverage:[],label:'音読認識一致率'};
    const words=tokens(spoken), q=step.question;
    if(!words.length)return {score:0,coverage:[],label:'未回答'};
    if(q.coverage_targets?.length){
        const hits=q.coverage_targets.map(target=>({target,ratio:coverage(target,spoken)}));
        const raw=hits.reduce((sum,h)=>sum+Math.min(1,h.ratio/0.72),0)/hits.length;
        // Do not treat unconnected keyword lists as a complete description.
        const sentenceEvidence=/\b(is|are|was|were|can|cannot|can't|could|has|have|had|went|made|said|bought|found|wants|wanted|likes|because)\b/i.test(spoken);
        return {score:Math.round(100*raw*(sentenceEvidence?1:.65)),coverage:hits,label:'描写の目標表現カバー率'};
    }
    if(q.type==='passage_comprehension'){
        const best=Math.max(0,...q.model_answers.map(a=>coverage(a.en,spoken)));
        return {score:Math.round(100*Math.min(1,best/.8)),coverage:[],label:'本文の要点一致'};
    }
    // Open answers admit other valid ideas; do not penalize a different opinion.
    const unique=meaningful(spoken).length;
    const reason=/\b(because|since|so|for example|such as|as a result)\b/i.test(spoken);
    const sentence=words.length>=5&&unique>=2;
    const isOpinion=/opinion|yes_no/.test(q.type);
    const score=isOpinion?(sentence?65:25)+(reason&&unique>=4?35:0):(sentence?80:Math.min(65,unique*20))+(sentence&&unique>=5?20:0);
    return {score:Math.min(100,score),coverage:[],label:'応答量・理由の練習指標（意味は未判定）'};
}
export function buildSteps(lesson) {
    const result=[];
    if(lesson.passage_en){
        result.push({type:'prep',title:'Silent reading',prompt:'Please read the passage silently for 20 seconds.',text:lesson.passage_en,seconds:20});
        result.push({type:'reading',title:'Reading aloud',prompt:'Now, please read the passage aloud.',text:lesson.passage_en});
    }
    if(lesson.grade==='p1'&&lesson.narration){
        result.push({type:'prep',title:'Preparation',prompt:'Please look at the pictures and prepare your narration.',image:lesson.practice_image,seconds:lesson.prep_seconds||60,opening:lesson.opening_sentence_en});
        result.push({type:'question',title:'Narration',prompt:'Please begin your narration.',image:lesson.practice_image,opening:lesson.opening_sentence_en,seconds:lesson.narration_seconds||120,question:{type:'story_narration',coverage_targets:lesson.narration.coverage_targets,model_answers:[{en:lesson.narration.model_en,ja:lesson.narration.model_ja}]}});
    }
    for(const q of lesson.questions){
        const narration=q.type==='story_narration';
        let image=null;
        if(q.type==='picture_a_actions')image=lesson.panels[0].image_file;
        else if(q.type==='picture_b_situation')image=lesson.panels[1].image_file;
        else if(narration||q.type==='picture_individual'||q.type==='character_perspective')image=lesson.practice_image;
        if(narration)result.push({type:'prep',title:'Story preparation',prompt:'Please look at the pictures and prepare your answer.',image,opening:lesson.opening_sentence_en,seconds:lesson.prep_seconds||20});
        result.push({type:'question',title:'Question '+q.number,prompt:q.prompt_en,image,question:q,
            text:q.type==='passage_comprehension'?lesson.passage_en:null,opening:narration?lesson.opening_sentence_en:null,
            seconds:narration?(lesson.narration_seconds||60):null});
    }
    return result;
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const $=id=>document.getElementById(id);
let master, grade='3', lesson, steps=[], index=0, answers=[], recognition=null, active=false, finalText='', interim='', clock=null, run=0, interviewer=1, followupUsed=false, priorText='';
const displayText=()=>[priorText,finalText,interim].filter(Boolean).join(' ').trim();
function stopAudio(){
    run++;active=false;clearInterval(clock);clock=null;
    if(recognition){try{recognition.abort()}catch{}recognition=null;}
    if(window.speechSynthesis)window.speechSynthesis.cancel();
}
function speak(text){
    if(!window.speechSynthesis)return;
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.88;window.speechSynthesis.speak(u);
}
function lobby(){
    stopAudio();
    const ready=master.lessons.filter(l=>l.practice_ready&&l.grade===grade);
    $('app').innerHTML='<section class="hero"><div><span class="eyebrow">REALISTIC INTERVIEW PRACTICE</span><h1>Oral Quest.</h1><p>面接室へようこそ。英文を読み、イラストを見て、面接官の質問に英語で答えよう。</p><span class="count">英検形式・オリジナル問題</span></div></section>'+
    '<div class="heading"><h2>Choose your level</h2><span class="muted">級を選択</span></div><div class="grades">'+grades.map(([id,label,desc])=>{
        const count=master.lessons.filter(l=>l.practice_ready&&l.grade===id).length;
        return '<button class="grade '+(id===grade?'active':'')+'" data-grade="'+id+'"><span class="count">'+(count?count+' SETS':'準備中')+'</span><strong>'+label+'</strong><small>'+desc+'</small></button>';
    }).join('')+'</div><div class="heading"><h2>Practice sets</h2><button id="random" class="primary" '+(!ready.length?'disabled':'')+'>🎲 ランダムで開始</button></div>'+
    '<p class="muted">面接中は模範解答を表示しません。マイクを許可して、最後まで受験しましょう。</p><div class="cards">'+ready.map((l,i)=>'<button class="lesson" data-lesson="'+esc(l.id)+'"><img src="'+esc(l.practice_image)+'" alt="" loading="lazy"><div class="info"><small>SET '+String(i+1).padStart(2,'0')+'</small><strong>'+esc(l.title_en)+'</strong><small>'+esc(l.title_ja)+'</small></div></button>').join('')+'</div>'+
    (!ready.length?'<p class="note">問題データは準備済みです。画像照合が完了したセットから公開します。</p>':'');
    document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{grade=b.dataset.grade;lobby()});
    document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>start(master.lessons.find(l=>l.id===b.dataset.lesson)));
    $('random').onclick=()=>{if(ready.length)start(ready[Math.floor(Math.random()*ready.length)])};
}
function start(l){
    lesson=l;steps=buildSteps(l);index=0;answers=[];interviewer=1+Math.floor(Math.random()*10);
    render();
}
function render(){
    stopAudio();finalText='';interim='';priorText='';followupUsed=false;
    const s=steps[index], prep=s.type==='prep';
    const label=grades.find(g=>g[0]===lesson.grade)[1];
    $('app').innerHTML='<div class="examtop"><button class="secondary" id="quit">‹ 終了</button><strong>'+esc(label)+' · '+esc(lesson.title_en)+'</strong><span class="count">'+(index+1)+' / '+steps.length+'</span></div><div class="progress"><i style="width:'+((index+1)/steps.length*100)+'%"></i></div>'+
    '<div class="room"><aside class="interviewer"><img src="assets/images/oralquest/interviewer_'+interviewer+'.webp" alt="面接官"><div class="info"><span class="live">● INTERVIEW ROOM</span><strong>Virtual Examiner</strong><span class="muted">音声で質問します</span></div></aside>'+
    '<section class="card"><span class="eyebrow">'+(prep?'PREPARE':'SPEAK ENGLISH')+'</span><h2>'+esc(s.title)+'</h2><p id="prompt" class="prompt">'+esc(s.prompt)+'</p>'+
    (s.text?'<div class="passage">'+esc(s.text)+'</div>':'')+
    (s.image?'<div class="image-frame"><img class="picture" src="'+esc(s.image)+'" alt="問題イラスト">'+(s.question?.highlight_regions||[]).map(r=>{const [x,y,x2,y2]=r.bounds_pct||[];return [x,y,x2,y2].every(Number.isFinite)?'<span class="highlight" style="left:'+x+'%;top:'+y+'%;width:'+(x2-x)+'%;height:'+(y2-y)+'%"></span>':''}).join('')+'</div>':'')+
    (s.opening?'<p class="muted">Begin with: <strong>'+esc(s.opening)+'</strong></p>':'')+
    '<div class="actions"><button id="listen" class="secondary">🔊 質問を聞く</button>'+(s.seconds?'<span class="timer" id="timer">'+s.seconds+'s</span>':'')+'</div>'+
    (prep?'<div class="actions"><button id="next" class="primary">準備完了 →</button></div>':
    '<div class="actions"><button id="record" class="primary">🎙 回答開始</button><button id="stop" class="danger" disabled>■ 回答終了</button><button id="next" class="secondary" disabled>次へ →</button></div><p id="status" class="status">質問を聞いてから回答を開始してください。</p><div id="transcript" class="transcript" aria-label="音声認識結果">音声認識結果がここに表示されます。</div>')+'</section></div>';
    $('quit').onclick=()=>{if(confirm('面接を終了して級選択に戻りますか？'))lobby()};
    $('listen').onclick=()=>{if(!active)speak($('prompt').textContent)};
    $('next').onclick=()=>advance();
    if(prep){speak((index===0?'Hello. Please have a seat. ':'')+s.prompt);countdown(s.seconds,()=>advance());}
    else{
        if(index===0)speak('Hello. Please have a seat. '+s.prompt);else speak(s.prompt);
        $('record').onclick=()=>record();
        $('stop').onclick=()=>finishAnswer();
    }
}
function countdown(seconds,done){
    clearInterval(clock);let end=Date.now()+seconds*1000;
    clock=setInterval(()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));if($('timer'))$('timer').textContent=left+'s';if(!left){clearInterval(clock);clock=null;done()}},250);
}
function record(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){$('status').textContent='このブラウザは音声認識に対応していません。Chrome または Safari をお試しください。';return;}
    if(active)return;
    if(window.speechSynthesis)window.speechSynthesis.cancel();
    finalText='';interim='';const key=++run;
    let r;
    try{r=new SR();recognition=r;r.lang='en-US';r.continuous=true;r.interimResults=true;
        r.onresult=e=>{if(key!==run)return;interim='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=' '+t;else interim+=' '+t;}$('transcript').textContent=displayText()||'Listening…';};
        r.onstart=()=>{if(key!==run)return;active=true;$('status').textContent='Listening… 英語で答えてください。';$('record').disabled=true;$('stop').disabled=false;$('next').disabled=true;$('stop').classList.add('recording');const s=steps[index];if(s.seconds)countdown(s.seconds,()=>finishAnswer());};
        r.onerror=e=>{if(key!==run)return;active=false;clearInterval(clock);$('status').textContent='音声認識エラー: '+e.error+'。マイクの許可を確認して再試行してください。';$('record').disabled=false;$('stop').disabled=true;$('next').disabled=true;$('stop').classList.remove('recording');};
        r.onend=()=>{if(key===run&&active){active=false;finishAnswer(true)}};
        r.start();
    }catch(e){$('status').textContent='マイクを開始できません。許可を確認してください。';}
}
function finishAnswer(alreadyEnded=false){
    if(!recognition&&!active&&!alreadyEnded)return;
    clearInterval(clock);clock=null;active=false;
    const r=recognition, key=run;
    const finish=()=>{
        if(key!==run)return;run++;recognition=null;
        const spoken=displayText();$('transcript').textContent=spoken||'音声を認識できませんでした。';
        $('stop').disabled=true;$('stop').classList.remove('recording');
        $('record').disabled=false;
        if(!spoken){$('status').textContent='音声を認識できませんでした。もう一度回答してください。';$('next').disabled=true;return;}
        const q=steps[index].question, branch=/^\s*yes\b/i.test(spoken)?'yes':/^\s*no\b/i.test(spoken)?'no':null;
        if(!followupUsed&&branch&&q?.followups?.[branch]&&tokens(spoken).length<=4){
            followupUsed=true;priorText=spoken;finalText='';interim='';$('prompt').textContent=q.followups[branch];$('status').textContent='追加質問です。回答開始を押してください。';$('next').disabled=true;speak(q.followups[branch]);return;
        }
        $('status').textContent='回答を記録しました。次の質問へ進めます。';$('next').disabled=false;
    };
    if(r&&!alreadyEnded){r.onend=finish;try{r.stop()}catch{finish()}setTimeout(finish,1200)}else finish();
}
function advance(){
    const s=steps[index];if(s.type!=='prep'){
        const spoken=displayText();if(!spoken)return;
        answers.push({step:s,text:spoken,...scoreAnswer(s,spoken)});
    }
    if(index+1<steps.length){index++;render()}else report();
}
function report(){
    stopAudio();
    const total=Math.round(answers.reduce((a,b)=>a+b.score,0)/Math.max(answers.length,1));
    const rank=total>=80?'合格圏を目指せる':total>=65?'あと一歩': '重点練習が必要';
    $('app').innerHTML='<section class="report"><div class="reporthead"><span class="eyebrow">INTERVIEW COMPLETED</span><h2>'+esc(lesson.grade_label)+' · Practice report</h2><div class="score">'+total+'<small style="font-size:28px"> / 100</small></div><h2>'+rank+'</h2><p class="muted">PicSpeak独自の練習目安</p></div><p class="note">これは認識文の要点・目標表現・応答量を集計した独自指標です。英検の公式採点、CSEスコア、合格確率、発音・文法の判定ではありません。意味や言い換えは教員と確認してください。</p>'+
    answers.map(a=>'<div class="item"><strong>'+esc(a.step.title)+' · '+a.score+'/100</strong><div class="meter"><b style="width:'+a.score+'%"></b></div><small class="muted">'+esc(a.label)+'</small><p><b>Your answer:</b> '+esc(a.text)+'</p><details><summary>模範解答・目標表現を見る</summary>'+
        (a.step.type==='reading'?'<p>'+esc(a.step.text)+'</p>':(a.step.question.model_answers||[]).map(m=>'<p>'+esc(m.en)+'<br><small class="muted">'+esc(m.ja)+'</small></p>').join(''))+
        a.coverage.map(h=>'<p class="muted">'+(h.ratio>=.72?'✓':'△')+' '+esc(h.target)+'</p>').join('')+'</details></div>').join('')+
    '<div class="actions"><button id="retry" class="secondary">もう一度挑戦</button><button id="home" class="primary">級・問題選択へ</button></div></section>';
    $('retry').onclick=()=>start(lesson);$('home').onclick=lobby;speak('Thank you. This is the end of the interview.');
}
if(typeof document!=='undefined') {
    window.addEventListener('pagehide',stopAudio);
    fetch('data/oralquest_master.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{master=d;lobby()}).catch(()=>{$('app').textContent='問題データを読み込めませんでした。ページを再読み込みしてください。'});
}
