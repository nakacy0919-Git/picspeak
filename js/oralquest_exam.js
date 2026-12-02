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
let screen='lobby', galleryPage=0, search='', phase='ready', nextBranch=null, reportPage=0, reportTab='answer';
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
    screen='lobby';$('app').className='lobby';
    $('app').innerHTML='<aside class="lobby-sidebar"><section class="hero"><div><span class="eyebrow">SPEAKING PRACTICE</span><h1>Oral Quest.</h1><span class="count">検定対策・オリジナル問題</span></div></section>'+
    '<div class="side-label">LEVEL / 級を選択</div><div class="grades">'+grades.map(([id,label,desc])=>{
        const count=master.lessons.filter(l=>l.practice_ready&&l.grade===id).length;
        return '<button class="grade '+(id===grade?'active':'')+'" data-grade="'+id+'" aria-pressed="'+(id===grade)+'"><strong>'+label+'</strong><span class="count">'+(count?count+' SETS':'準備中')+'</span><small>'+desc+'</small></button>';
    }).join('')+'</div><label class="search-label" for="search">SEARCH / 教材検索</label><input id="search" type="search" placeholder="タイトル・番号" value="'+esc(search)+'"><p class="muted sidebar-note">面接中は模範解答を表示しません。マイクを許可して練習しましょう。</p></aside>'+
    '<section class="gallery"><div class="gallery-heading"><div><span class="eyebrow">ORAL QUEST LIBRARY</span><h2 id="gallery-title"></h2></div><button id="random" class="primary">🎲 ランダム</button></div><div class="cards" id="cards"></div><nav class="pagination" aria-label="教材ページ"><button id="prev-page" class="secondary">‹ 前へ</button><span id="page-label"></span><button id="next-page" class="secondary">次へ ›</button></nav></section>';
    document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{grade=b.dataset.grade;galleryPage=0;search='';lobby()});
    $('search').oninput=e=>{search=e.target.value;galleryPage=0;paintGallery()};
    $('prev-page').onclick=()=>{galleryPage--;paintGallery()};
    $('next-page').onclick=()=>{galleryPage++;paintGallery()};
    $('random').onclick=()=>{const list=filteredLessons();if(list.length)start(list[Math.floor(Math.random()*list.length)])};
    paintGallery();
}
function filteredLessons(){
    const query=search.trim().toLowerCase();
    return master.lessons.filter(l=>l.practice_ready&&l.grade===grade).map((l,i)=>({l,i})).filter(({l,i})=>!query||[l.title_en,l.title_ja,l.id,String(i+1),String(i+1).padStart(2,'0')].some(v=>String(v).toLowerCase().includes(query))).map(({l,i})=>({...l,setNumber:i+1}));
}
export function galleryLayout(width,height){
    const cols=width>=850?4:width>=520?3:2;
    const rows=height>=570?3:height>=290?2:1;
    return {cols,rows,size:cols*rows};
}
function paintGallery(){
    if(screen!=='lobby')return;
    const box=$('cards'), list=filteredLessons(), {cols,rows,size}=galleryLayout(box.clientWidth,box.clientHeight);
    const pages=Math.max(1,Math.ceil(list.length/size));galleryPage=Math.max(0,Math.min(pages-1,galleryPage));
    box.style.setProperty('--cols',cols);box.style.setProperty('--rows',rows);
    $('gallery-title').textContent=grades.find(g=>g[0]===grade)[1]+' · '+list.length+' セット';
    $('random').disabled=!list.length;
    box.innerHTML=list.length?list.slice(galleryPage*size,(galleryPage+1)*size).map(l=>'<button class="lesson" data-lesson="'+esc(l.id)+'"><img src="'+esc(l.practice_image)+'" alt="" loading="lazy"><div class="info"><small>SET '+String(l.setNumber).padStart(2,'0')+'</small><strong>'+esc(l.title_en)+'</strong><small>'+esc(l.title_ja)+'</small></div></button>').join(''):'<p class="empty">該当する教材がありません。級や検索条件を変更してください。</p>';
    $('page-label').textContent=(galleryPage+1)+' / '+pages+' ページ';
    $('prev-page').disabled=galleryPage===0;$('next-page').disabled=galleryPage>=pages-1;
    document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>start(master.lessons.find(l=>l.id===b.dataset.lesson)));
}
function start(l){
    lesson=l;steps=buildSteps(l);index=0;answers=[];interviewer=1+Math.floor(Math.random()*10);
    render();
}
function render(){
    stopAudio();finalText='';interim='';priorText='';followupUsed=false;
    screen='exam';phase='ready';nextBranch=null;$('app').className='exam';
    const s=steps[index], prep=s.type==='prep';
    const label=grades.find(g=>g[0]===lesson.grade)[1];
    $('app').innerHTML='<div class="examtop"><button class="secondary" id="quit">‹ 終了</button><strong>'+esc(label)+' · '+esc(lesson.title_en)+'</strong><span class="count">'+(index+1)+' / '+steps.length+'</span></div><div class="progress"><i style="width:'+((index+1)/steps.length*100)+'%"></i></div>'+
    '<div class="room"><aside class="interviewer"><img src="assets/images/oralquest/interviewer_'+interviewer+'.webp" alt="面接官"><div class="info"><span class="live">● INTERVIEW ROOM</span><strong>Virtual Examiner</strong><span class="muted">音声で質問します</span></div></aside>'+
    '<section class="card"><div class="question-head"><div><span class="eyebrow">'+(prep?'PREPARE':'SPEAK ENGLISH')+'</span><h2>'+esc(s.title)+'</h2></div>'+(s.seconds?'<span class="timer" id="timer">'+s.seconds+'s</span>':'')+'</div><p id="prompt" class="prompt">'+esc(s.prompt)+'</p><div class="question-material">'+
    (s.text?'<div class="passage">'+esc(s.text)+'</div>':'')+
    (s.image?'<div class="image-frame"><img class="picture" src="'+esc(s.image)+'" alt="問題イラスト">'+(s.question?.highlight_regions||[]).map(r=>{const [x,y,x2,y2]=r.bounds_pct||[];return [x,y,x2,y2].every(Number.isFinite)?'<span class="highlight" hidden data-bounds="'+[x,y,x2,y2].join(',')+'"></span>':''}).join('')+'</div>':'')+
    (s.opening?'<p class="muted">Begin with: <strong>'+esc(s.opening)+'</strong></p>':'')+
    '</div>'+
    (prep?'':'<div class="recognition"><div class="recognition-head"><span>LIVE TRANSCRIPT / 文字起こし</span><span id="status" class="status">回答開始を押してください</span></div><div id="transcript" class="transcript" aria-label="音声認識結果" role="status">音声認識結果がここに表示されます。</div></div>')+
    '<div class="actions exam-actions"><button id="listen" class="secondary" aria-label="質問を聞く">🔊 <span>質問</span></button><button id="control" class="primary">'+(prep?'準備完了 →':'🎙 START')+'</button></div></section></div>';
    $('quit').onclick=()=>{if(confirm('面接を終了して級選択に戻りますか？'))lobby()};
    $('listen').onclick=()=>{if(phase==='ready')speak($('prompt').textContent)};
    $('control').onclick=()=>{if(prep)advance();else if(phase==='ready')record();else if(phase==='recording')finishAnswer();else if(phase==='finished'){if(nextBranch)openFollowup();else advance()}};
    const picture=document.querySelector('.picture');if(picture){picture.onload=fitHighlights;fitHighlights();}
    if(prep){speak((index===0?'Hello. Please have a seat. ':'')+s.prompt);countdown(s.seconds,()=>advance());}
    else{
        if(index===0)speak('Hello. Please have a seat. '+s.prompt);else speak(s.prompt);
    }
}
function fitHighlights(){
    const img=document.querySelector('.picture');if(!img?.naturalWidth||!img.clientWidth||!img.clientHeight)return;
    const scale=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
    const w=img.naturalWidth*scale,h=img.naturalHeight*scale,x=(img.clientWidth-w)/2,y=(img.clientHeight-h)/2;
    document.querySelectorAll('.highlight').forEach(el=>{const [a,b,c,d]=el.dataset.bounds.split(',').map(Number);Object.assign(el.style,{left:(x+a*w/100)+'px',top:(y+b*h/100)+'px',width:((c-a)*w/100)+'px',height:((d-b)*h/100)+'px'});el.hidden=false});
}
function setPhase(value){
    phase=value;const b=$('control');if(!b)return;
    b.disabled=value==='starting'||value==='finishing';
    b.className=value==='recording'?'danger recording':'primary';
    b.textContent={ready:'🎙 START',starting:'接続中…',recording:'■ FINISH',finishing:'認識結果を確定中…',finished:'NEXT →'}[value];
    $('listen').disabled=value!=='ready';
}
function showTranscript(text){
    const el=$('transcript');el.textContent=text;el.scrollTop=el.scrollHeight;
}
function openFollowup(){
    const prompt=nextBranch;nextBranch=null;followupUsed=true;priorText=displayText();finalText='';interim='';
    $('prompt').textContent=prompt;$('status').textContent='追加質問 / 回答開始を押してください';
    setPhase('ready');speak(prompt);
}
function countdown(seconds,done){
    clearInterval(clock);let end=Date.now()+seconds*1000;
    clock=setInterval(()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));if($('timer'))$('timer').textContent=left+'s';if(!left){clearInterval(clock);clock=null;done()}},250);
}
function record(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){$('status').textContent='このブラウザは音声認識に対応していません。Chrome または Safari をお試しください。';return;}
    if(phase!=='ready')return;
    if(window.speechSynthesis)window.speechSynthesis.cancel();
    finalText='';interim='';const key=++run;setPhase('starting');
    let r;
    try{r=new SR();recognition=r;r.lang='en-US';r.continuous=true;r.interimResults=true;
        r.onresult=e=>{if(key!==run)return;interim='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=' '+t;else interim+=' '+t;}showTranscript(displayText()||'Listening…');};
        r.onstart=()=>{if(key!==run)return;active=true;setPhase('recording');$('status').textContent='● Listening…';const s=steps[index];if(s.seconds)countdown(s.seconds,()=>finishAnswer());};
        r.onerror=e=>{if(key!==run)return;if(phase==='finishing')return;active=false;clearInterval(clock);if(phase==='recording'){finishAnswer(true);return;}run++;recognition=null;$('status').textContent='マイクの許可を確認して再試行してください。';setPhase('ready');};
        r.onend=()=>{if(key===run&&phase==='recording'){active=false;finishAnswer(true)}else if(key===run&&phase==='starting'){run++;recognition=null;setPhase('ready');$('status').textContent='マイクを開始できませんでした。再試行してください。'}};
        r.start();
    }catch(e){run++;recognition=null;setPhase('ready');$('status').textContent='マイクを開始できません。許可を確認してください。';}
}
function finishAnswer(alreadyEnded=false){
    if(phase!=='recording')return;
    clearInterval(clock);clock=null;active=false;
    setPhase('finishing');
    const r=recognition, key=run;
    const finish=()=>{
        if(key!==run)return;run++;recognition=null;
        const spoken=displayText();showTranscript(spoken||'音声を認識できませんでした。未回答として進みます。');
        const q=steps[index].question, branch=/^\s*yes\b/i.test(spoken)?'yes':/^\s*no\b/i.test(spoken)?'no':null;
        if(!followupUsed&&branch&&q?.followups?.[branch]&&tokens(spoken).length<=4){
            nextBranch=q.followups[branch];
        }
        $('status').textContent=spoken?'✓ 回答確定':'未回答';setPhase('finished');
    };
    if(r&&!alreadyEnded){r.onend=finish;try{r.stop()}catch{finish()}setTimeout(finish,1200)}else finish();
}
function advance(){
    const s=steps[index];if(s.type!=='prep'){
        if(phase!=='finished')return;
        const spoken=displayText();
        answers.push({step:s,text:spoken,...scoreAnswer(s,spoken)});
    }
    if(index+1<steps.length){index++;render()}else report();
}
function report(){
    stopAudio();
    screen='report';reportPage=0;reportTab='answer';$('app').className='result';
    paintReport();speak('Thank you. This is the end of the interview.');
}
function paintReport(){
    const total=Math.round(answers.reduce((a,b)=>a+b.score,0)/Math.max(answers.length,1));
    const rank=total>=80?'合格圏を目指せる':total>=65?'あと一歩': '重点練習が必要';
    const a=answers[reportPage-1];
    const models=a&&(a.step.type==='reading'?'<p>'+esc(a.step.text)+'</p>':(a.step.question.model_answers||[]).map(m=>'<p>'+esc(m.en)+'<br><small class="muted">'+esc(m.ja)+'</small></p>').join(''));
    const detail=!a?'':reportTab==='answer'?'<p>'+esc(a.text||'未回答')+'</p>':reportTab==='model'?models:a.coverage.length?a.coverage.map(h=>'<p>'+(h.ratio>=.72?'✓':'△')+' '+esc(h.target)+'</p>').join(''):'<p class="muted">この問題は目標表現の一覧がありません。</p>';
    $('app').innerHTML='<section class="report"><div class="report-toolbar"><div><span class="eyebrow">INTERVIEW COMPLETED</span><h2>'+esc(lesson.grade_label)+' · Practice report</h2></div><button id="home" class="secondary">教材へ戻る</button></div>'+
    '<div class="report-body">'+(!a?'<div class="reporthead"><div class="score">'+total+'<small> / 100</small></div><h2>'+rank+'</h2><p class="muted">PicSpeak独自の練習目安</p></div><div class="score-list">'+answers.map((x,i)=>'<button class="score-row" data-result="'+(i+1)+'"><strong>'+esc(x.step.title)+'</strong><span>'+x.score+' / 100</span><div class="meter"><b style="width:'+x.score+'%"></b></div></button>').join('')+'</div><p class="note">認識文の要点・目標表現・応答量による独自指標です。検定の公式採点・合格確率、発音や文法の判定ではありません。</p>':
    '<div class="detail-head"><h2>'+esc(a.step.title)+'</h2><strong>'+a.score+' / 100</strong></div><div class="meter"><b style="width:'+a.score+'%"></b></div><p class="muted">'+esc(a.label)+'</p><div class="report-tabs">'+[['answer','回答'],['model','模範解答'],['coverage','目標表現']].map(([key,label])=>'<button class="secondary '+(key===reportTab?'selected':'')+'" data-tab="'+key+'">'+label+'</button>').join('')+'</div><div class="report-detail">'+detail+'</div>')+'</div>'+
    '<nav class="pagination report-nav"><button id="prev-result" class="secondary" '+(!reportPage?'disabled':'')+'>‹ 前へ</button><span>'+(reportPage===0?'総合結果':reportPage+' / '+answers.length+' 問')+'</span><button id="next-result" class="primary" '+(reportPage===answers.length?'disabled':'')+'>次へ ›</button><button id="retry" class="secondary">再挑戦</button></nav></section>';
    $('retry').onclick=()=>start(lesson);$('home').onclick=lobby;
    $('prev-result').onclick=()=>{reportPage--;reportTab='answer';paintReport()};
    $('next-result').onclick=()=>{reportPage++;reportTab='answer';paintReport()};
    document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{reportPage=Number(b.dataset.result);reportTab='answer';paintReport()});
    document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{reportTab=b.dataset.tab;paintReport()});
}
if(typeof document!=='undefined') {
    window.addEventListener('pagehide',stopAudio);
    window.addEventListener('resize',()=>{if(screen==='lobby'&&$('cards'))paintGallery();else if(screen==='exam')fitHighlights()});
    fetch('data/oralquest_master.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{master=d;lobby()}).catch(()=>{$('app').textContent='問題データを読み込めませんでした。ページを再読み込みしてください。'});
}
