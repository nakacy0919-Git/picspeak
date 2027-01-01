import {passageTranslations} from './oralquest_translations.mjs';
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
const part=(label,points,max,detail='')=>({label,points:Math.round(Math.min(max,Math.max(0,points))),max,detail});
const scored=(label,components,extra={})=>({score:components.reduce((n,c)=>n+c.points,0),coverage:[],label,components,...extra});
function matchedWords(reference,spoken){const supplied=new Set(meaningful(spoken));return [...new Set(tokens(reference).filter(w=>!stop.has(w)&&supplied.has(stem(w))))]}
function sentenceSignal(text){return /\b(?:am|is|are|was|were|can|cannot|can't|could|should|would|will|has|have|had|do|does|did|went|made|said|bought|found|wants?|wanted|likes?|liked|need|needs|think|thinks|believe|because|enjoy|enjoys|plays?|reads?|writes?)\b/i.test(text)||/\b\w+(?:ed|ing)\b/i.test(text)}
export function scoreAnswer(step, spoken) {
    if(step.type==='reading'){const score=readingScore(step.text,spoken);return scored('Accuracy · 音読認識一致率',[part('原文との語句一致',score,100,`${tokens(spoken).length} / 原文 ${tokens(step.text).length} 語`)],{note:'音声認識された語句の順序・一致度。発音そのものの採点ではありません。'});}
    const words=tokens(spoken), q=step.question;
    if(!words.length)return {score:0,coverage:[],label:'未回答',components:[],note:'認識結果がないため採点できません。'};
    if(q.coverage_targets?.length){
        const hits=q.coverage_targets.map(target=>({target,ratio:coverage(target,spoken)}));
        const raw=hits.reduce((sum,h)=>sum+h.ratio,0)/hits.length;
        const complete=hits.filter(h=>h.ratio>=.72).length;
        return scored('画像描写・ナレーション',[part('描写のキーワード',75*raw,75),part('描写項目の充足',15*complete/hits.length,15,`${complete} / ${hits.length} 項目`),part('文の形の手がかり',raw>0&&sentenceSignal(spoken)?10*raw:0,10)],{coverage:hits,keywords:matchedWords(q.coverage_targets.join(' '),spoken),note:'目標描写との語句一致と情報量を採点。意味・文法・発音の正確さは人による確認が必要です。'});
    }
    if(q.type==='passage_comprehension'){
        const models=q.model_answers||[];const best=[...models].sort((a,b)=>coverage(b.en,spoken)-coverage(a.en,spoken))[0]?.en||'';
        return scored('本文の要点一致',[part('模範解答の重要語',100*coverage(best,spoken),100)],{keywords:matchedWords(best,spoken),note:'模範解答との重要語の一致が目安です。異なる正しい言い換えは低く出る場合があります。'});
    }
    // Open questions allow different ideas. Keywords are reference evidence,
    // not a required answer key or a semantic / grammar judgement.
    const unique=meaningful(spoken).length, model=(q.model_answers||[]).map(a=>a.en).join(' '),reference=(q.prompt_en||step.prompt||'')+' '+model;
    const keywords=matchedWords(reference,spoken), personal=/personal/.test(q.type), needsReason=/opinion|yes_no|perspective/.test(q.type);
    const keywordPoints=Math.min(1,keywords.length/(personal?2:3))*30;
    const amount=Math.min(1,unique/(personal?3:q.type==='social_opinion'?10:5));
    const reason=/\b(because|since|so|for example|such as|as a result)\b/i.test(spoken)||/^\s*(yes|no)\b[\s,.!?]+\w/i.test(spoken)&&unique>=3;
    const form=sentenceSignal(spoken)&&words.length>=3;
    return scored('General Questions · 応答指標',[part('関連キーワード',keywordPoints,30,`${keywords.length} 語`),part('回答の情報量',amount*(needsReason?30:50),needsReason?30:50,`${unique} 種類の内容語`),part('文の形の手がかり',form?20:0,20),...(needsReason?[part('理由・補足の手がかり',reason&&unique>=3?20:0,20)]:[])],{keywords,note:'質問・模範例に関連する語、情報量、文・理由の手がかりによる参考点。異なる意見も正解になり得ます。意味・発音・文法は未判定です。'});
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
// iPadOS also reports Macintosh when desktop sites are requested.
export function isAppleMobile(nav){return /iPad|iPhone|iPod/.test(nav.userAgent||'')||(/Mac/.test(nav.platform||nav.userAgent||'')&&nav.maxTouchPoints>1)}
export function speechErrorMessage(code){return ({'not-allowed':'マイク・音声認識が許可されていません。SafariのWebサイト設定でマイクを許可してください。','service-not-allowed':'音声認識サービスが許可されていません。端末の音声認識設定を確認してください。','audio-capture':'マイクを使用できません。他のアプリやタブの録音を停止してください。','network':'音声認識サービスに接続できません。通信状況を確認してください。','no-speech':'音声を認識できませんでした。マイクに向かって話して、もう一度お試しください。','no-audio':'認識サービスは開始しましたが、音声入力を確認できません。マイクを開き直して再試行してください。','no-transcript':'音声入力は開始しましたが、文字起こしが返ってきません。認識サービスを開き直してください。','aborted':'音声認識が中断されました。もう一度お試しください。','unsupported':'このブラウザは音声認識に対応していません。SafariまたはChromeでお試しください。'})[code]||'音声認識を開始できませんでした。もう一度お試しください。'}
export function selectRecognition(win,nav){return isAppleMobile(nav)?win.webkitSpeechRecognition||win.SpeechRecognition:win.SpeechRecognition||win.webkitSpeechRecognition}
// One logical answer can span several short Web Speech sessions on iOS.
export function createSpeechSession({SR,apple=false,mode=apple?'natural':'normal',host=null,onStart=()=>{},onSignal=()=>{},onText=()=>{},onReconnect=()=>{},onDone=()=>{},onError=()=>{},restartDelay=500,startTimeout=10000,resultTimeout=12000,stopTimeout=900}){
    const natural=mode==='natural';
    let current=null,closed=false,stopping=false,started=false,segments=[],snapshot='',emptyEnds=0,recoveries=0,restartTimer,startTimer,finishTimer,resultTimer,readyTimer,cueTimer,cue;
    const text=()=>[...segments,snapshot].filter(Boolean).join(' ').trim();
    const clear=()=>{clearTimeout(restartTimer);clearTimeout(startTimer);clearTimeout(finishTimer);clearTimeout(resultTimer);clearTimeout(readyTimer);clearTimeout(cueTimer);if(cue){cue.onend=cue.onerror=null;cue=null;try{host?.speechSynthesis?.cancel()}catch{}}};
    function release(r,ended=false){if(!r)return;r.onstart=r.onaudiostart=r.onsoundstart=r.onspeechstart=r.onresult=r.onerror=r.onend=null;if(!ended)try{r.abort()}catch{}}
    function settle(error){if(closed)return;closed=true;clear();const r=current;current=null;release(r);if(error)onError(error,text());else if(text())onDone(text());else onError('no-speech','')}
    function launch(){
        if(closed||stopping)return;
        if(!SR){settle('unsupported');return;}
        let r;try{r=new SR();current=r;r.lang='en-US';r.continuous=!natural;r.interimResults=true;r.maxAlternatives=1;}catch{settle('start');return;}
        const valid=()=>!closed&&current===r;
        let audioSeen=false,ready=false,lastError='';
        const markReady=()=>{if(!valid()||ready||stopping)return;ready=true;clearTimeout(readyTimer);if(!started){started=true;onStart()}else onReconnect(false)};
        const prepareReady=()=>{if(!ready){clearTimeout(readyTimer);readyTimer=setTimeout(markReady,300)}};
        const watchdog=()=>{clearTimeout(resultTimer);resultTimer=setTimeout(()=>{if(!valid()||stopping||snapshot)return;if(!natural&&recoveries++<1){current=null;clearTimeout(startTimer);clearTimeout(readyTimer);release(r);onReconnect(true);restartTimer=setTimeout(launch,restartDelay);return;}settle(audioSeen?'no-transcript':'no-audio')},resultTimeout)};
        r.onstart=()=>{if(!valid())return;clearTimeout(startTimer);watchdog();onSignal('service')};
        r.onaudiostart=()=>{if(valid()&&!stopping){audioSeen=true;onSignal('audio');prepareReady()}};
        r.onsoundstart=()=>{if(valid()&&!stopping){audioSeen=true;onSignal('sound');prepareReady()}};
        r.onspeechstart=()=>{if(valid()&&!stopping){audioSeen=true;onSignal('speech');prepareReady()}};
        r.onresult=e=>{if(!valid())return;const results=Array.from(e.results||[]);const finals=results.filter(item=>item.isFinal!==false),interims=results.filter(item=>item.isFinal===false);const next=[...finals,...interims].map(item=>String(item[0]?.transcript||'').trim()).filter(Boolean).join(' ');if(next){clearTimeout(resultTimer);markReady();snapshot=next;recoveries=0;onText(text())}};
        r.onerror=e=>{if(!valid())return;lastError=e.error||'start';if(['not-allowed','service-not-allowed','audio-capture','language-not-supported'].includes(lastError)){settle(lastError);return;}if(stopping)return;if(natural||lastError==='no-speech'||lastError==='aborted'){clearTimeout(startTimer);startTimer=setTimeout(()=>{if(valid())settle(lastError)},3000);return;}settle(lastError)};
        r.onend=()=>{if(!valid())return;clearTimeout(startTimer);clearTimeout(resultTimer);clearTimeout(readyTimer);current=null;release(r,true);
            if(snapshot){segments.push(snapshot);snapshot='';emptyEnds=0;onText(text())}else emptyEnds++;
            if(stopping||natural){settle(!text()&&lastError?lastError:undefined);return;}
            if(emptyEnds>=2){settle('no-speech');return;}
            onReconnect(true);restartTimer=setTimeout(launch,restartDelay);
        };
        startTimer=setTimeout(()=>{if(valid())settle('start')},startTimeout);
        try{r.start()}catch{settle('start')}
    }
    function start(){
        if(!natural||!host?.speechSynthesis||!host?.SpeechSynthesisUtterance){launch();return;}
        // PowerSlide compatibility: wait for the short spoken cue to finish naturally.
        try{const u=new host.SpeechSynthesisUtterance('Please wait.');cue=u;u.lang='en-US';u.rate=1;u.volume=.65;const next=()=>{if(closed||cue!==u)return;clearTimeout(cueTimer);cue=null;u.onend=u.onerror=null;launch()};u.onend=u.onerror=next;cueTimer=setTimeout(()=>{if(closed||cue!==u)return;u.onend=u.onerror=null;cue=null;host.speechSynthesis.cancel();launch()},5000);if(host.speechSynthesis.speaking||host.speechSynthesis.pending)host.speechSynthesis.cancel();host.speechSynthesis.speak(u)}catch{cue=null;launch()}
    }
    // Natural mode may end by itself, but an explicit FINISH must stop capture
    // immediately in either mode. Allow only a short grace for the final result.
    return {start,stop(){if(closed||stopping)return;stopping=true;clear();if(!current){settle();return;}onSignal('stopping');finishTimer=setTimeout(()=>settle(),stopTimeout);try{current.stop()}catch{settle()}},abort(){if(closed)return;closed=true;clear();const r=current;current=null;release(r)}};
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const $=id=>document.getElementById(id);
let master, grade='3', lesson, steps=[], index=0, answers=[], recognition=null, active=false, finalText='', interim='', clock=null, run=0, interviewer=1, followupUsed=false, priorText='';
let screen='lobby', galleryPage=0, search='', phase='ready', nextBranch=null, reportPage=0, reportTab='answer';
let micModeOverride=null;
let stopReviewAudio=null, cardObserver=null;
export function preferredMicMode(nav,override){return isAppleMobile(nav)?'natural':override||'normal'}
function micMode(){return preferredMicMode(navigator,micModeOverride)}
// iOS 27 WebKit bug 321436: cutting recognition can poison subsequent sessions.
// Never switch an Apple touch device to continuous mode after an empty result.
function retryMicMode(){micModeOverride=isAppleMobile(navigator)?'natural':micMode()==='natural'?'normal':'natural'}
function retryGuidance(code){return speechErrorMessage(code)+(isAppleMobile(navigator)&&!['not-allowed','service-not-allowed','unsupported'].includes(code)?'\n文字起こしが繰り返し止まる場合は、Chrome/Safariをアプリ切替画面から完全終了し、開き直してください。再読み込みだけでは復旧しないことがあります。':'')}
function modeRecognition(){return micMode()==='natural'?window.webkitSpeechRecognition||window.SpeechRecognition:window.SpeechRecognition||window.webkitSpeechRecognition}
const displayText=()=>[priorText,finalText,interim].filter(Boolean).join(' ').trim();
function stopAudio(){
    run++;active=false;clearInterval(clock);clock=null;
    if(recognition){try{recognition.abort()}catch{}recognition=null;}
    if(stopReviewAudio){const stop=stopReviewAudio;stopReviewAudio=null;stop();}
    if(window.speechSynthesis?.speaking||window.speechSynthesis?.pending)window.speechSynthesis.cancel();
}
function interruptMicrophone(){
    const interrupted=screen==='exam'&&recognition&&['starting','recording','finishing'].includes(phase);
    if(interrupted||stopReviewAudio)stopAudio();
    if(interrupted){setPhase('ready');$('status').textContent='マイクを停止しました';showTranscript('録音を中断しました。再試行してください。');}
}
function speak(text){
    if(!window.speechSynthesis)return;
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.88;window.speechSynthesis.speak(u);
}
function lobby(){
    cardObserver?.disconnect();cardObserver=null;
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
// One photographic card is shared by every grade and stage. All content remains
// live DOM text / existing lesson imagery rather than being baked into the photo.
const heldCardAsset='assets/images/oralquest/held-exam-card.webp';
export function materialMarkup(step,title){
    if(!step.text&&!step.image)return '';
    const content=step.text
        ? '<div class="held-copy"><h3 class="held-title">'+esc(title)+'</h3><p class="passage">'+esc(step.text)+'</p></div>'
        : '<div class="held-visual"><div class="image-frame"><img class="picture" src="'+esc(step.image)+'" alt="問題イラスト">'+(step.question?.highlight_regions||[]).map(r=>{const [x,y,x2,y2]=r.bounds_pct||[];return [x,y,x2,y2].every(Number.isFinite)?'<span class="highlight" hidden data-bounds="'+[x,y,x2,y2].join(',')+'"></span>':''}).join('')+'</div></div>';
    const zoom=step.image?'＋ イラスト拡大':'＋ カード拡大';
    return '<div class="held-card-slot"><div class="held-card"><img class="held-card-photo" src="'+heldCardAsset+'" alt="" aria-hidden="true" draggable="false">'+content+'</div><button class="secondary image-zoom held-zoom" id="zoom-image"'+(step.image?'':' hidden')+'>'+zoom+'</button></div>'+
        (step.opening?'<p class="muted card-opening">Begin with: <strong>'+esc(step.opening)+'</strong></p>':'');
}
function formatTimer(seconds){
    const n=Math.max(0,Math.ceil(seconds));
    return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
function fitQuestionPrompt(){
    const p=$('prompt');if(!p||!p.closest('.question-room'))return;
    p.style.fontSize='';
    const max=Math.floor(parseFloat(getComputedStyle(p).fontSize));
    if(!max)return;
    const narrow=p.clientWidth<540, short=window.innerHeight<500;
    const lines=narrow?3:2, minimum=short?14:narrow?16:22;
    for(let size=max;size>=Math.min(max,minimum);size--){
        p.style.fontSize=size+'px';
        if(p.scrollHeight<=Math.ceil(parseFloat(getComputedStyle(p).lineHeight)*lines)+2)break;
    }
}
function fitHeldCard(){
    const slot=document.querySelector('.held-card-slot'), frame=slot?.querySelector('.held-card');
    if(!slot||!frame)return;
    // Preserve the exact same 1600:667 photograph: the frame grows in preparation
    // and naturally becomes smaller when the transcript or longer question needs room.
    const width=Math.min(slot.clientWidth,slot.clientHeight*1600/667);
    frame.style.width=Math.max(0,Math.floor(width))+'px';
    const copy=frame.querySelector('.held-copy');
    if(copy&&copy.clientHeight>0){
        const max=Math.min(40,Math.max(14,Math.floor(copy.clientWidth/22)));
        const min=14;
        let size=max;
        for(;size>=min;size--){
            copy.style.setProperty('--card-font',size+'px');
            if(copy.scrollHeight<=copy.clientHeight+1)break;
        }
        const zoom=$('zoom-image');
        if(zoom)zoom.hidden=size>=17&&copy.scrollHeight<=copy.clientHeight+1;
    }
    fitHighlights();
}
function fitExamLayout(){fitQuestionPrompt();fitHeldCard()}
function bindCardLayout(){
    cardObserver?.disconnect();cardObserver=null;
    fitExamLayout();
    const slot=document.querySelector('.held-card-slot');
    if(slot&&typeof ResizeObserver!=='undefined'){
        cardObserver=new ResizeObserver(()=>fitHeldCard());
        cardObserver.observe(slot);
    }
}
function bindMaterialZoom(step){
    const zoom=$('zoom-image');
    if(!zoom)return;
    const strip=step.image&&lesson.panel_count>=3;
    const heading=step.image?(strip?'左右にスクロールして各コマを確認':'問題イラスト'):'カードの英文';
    const body=step.image?'<div class="picture-scroll '+(strip?'strip-scroll':'single-picture')+'"><img src="'+esc(step.image)+'" alt="問題イラスト（拡大）"></div>':
        '<div class="paper-expanded"><h3>'+esc(lesson.title_en)+'</h3><p>'+esc(step.text)+'</p></div>';
    $('app').insertAdjacentHTML('beforeend','<dialog id="picture-dialog" aria-label="'+heading+'"><div class="picture-dialog-bar"><small>'+heading+'</small><button class="secondary" id="close-picture">閉じる</button></div>'+body+'</dialog>');
    zoom.onclick=()=>$('picture-dialog').showModal();
    $('close-picture').onclick=()=>$('picture-dialog').close();
}
function render(){
    stopAudio();finalText='';interim='';priorText='';followupUsed=false;
    screen='exam';phase='ready';nextBranch=null;$('app').className='exam';
    const s=steps[index], prep=s.type==='prep';
    const label=grades.find(g=>g[0]===lesson.grade)[1];
    $('app').innerHTML='<div class="examtop"><button class="secondary" id="quit">‹ 終了</button><strong>'+esc(label)+' · '+esc(lesson.title_en)+'</strong><span class="count">'+(index+1)+' / '+steps.length+'</span></div><div class="progress"><i style="width:'+((index+1)/steps.length*100)+'%"></i></div>'+
    '<div class="room"><aside class="interviewer"><img src="assets/images/oralquest/interviewer_'+interviewer+'.webp" alt="面接官"><div class="info"><span class="live">● INTERVIEW ROOM</span><strong>Virtual Examiner</strong><span class="muted">音声で質問します</span></div></aside>'+
    '<section class="card"><div class="question-head"><div><span class="eyebrow">'+(prep?'PREPARE':'SPEAK ENGLISH')+'</span><h2>'+esc(s.title)+'</h2></div>'+(s.seconds?'<span class="timer" id="timer">'+formatTimer(s.seconds)+'</span>':'')+'</div><p id="prompt" class="prompt">'+esc(s.prompt)+'</p><div class="question-material">'+
    materialMarkup(s,lesson.title_en)+
    '</div>'+
    (prep?'':'<div class="recognition"><div class="recognition-head"><span>LIVE TRANSCRIPT / 文字起こし</span><span id="status" class="status">回答開始を押してください</span></div><div id="transcript" class="transcript" aria-label="音声認識結果" role="status">音声認識結果がここに表示されます。</div></div>')+
    '<div class="actions exam-actions"><button id="listen" class="secondary" aria-label="質問を聞く">🔊 <span>質問</span></button>'+(prep?'':'<button id="reset-mic" class="secondary" hidden>マイク再接続</button><button id="skip-answer" class="secondary" hidden>未回答で進む</button><button id="continue-answer" class="secondary" hidden>続けて回答</button>')+'<button id="control" class="primary">'+(prep?'準備完了 →':'🎙 回答する')+'</button></div></section></div>';
    const room=document.querySelector('.room');
    room.classList.add(s.image?'picture-room':s.text?'reading-room':'conversation-room',prep?'prep-room':s.type==='question'?'question-room':'answer-room');
    if(s.image){
        const material=room.querySelector('.question-material');
        room.prepend(material);
        if(lesson.panel_count>=3)room.classList.add('story-strip-room');
    }
    bindMaterialZoom(s);
    bindCardLayout();
    if(s.text&&(s.type==='reading'||prep)&&window.speechSynthesis){
        $('listen').textContent='本文を聞く';
        $('listen').setAttribute('aria-label','ヒントとして本文を聞く');
    }
    $('quit').onclick=()=>{interruptMicrophone();if(confirm('面接を終了して級選択に戻りますか？'))lobby()};
    $('listen').onclick=()=>{if(phase==='ready'){if(prep&&s.text&&window.speechSynthesis){clearInterval(clock);$('timer').textContent='ヒント練習';}speak((s.type==='reading'||prep)&&s.text?s.text:$('prompt').textContent)}};
    $('control').onclick=()=>{if(prep)advance();else if(phase==='ready')record();else if(phase==='recording')finishAnswer();else if(phase==='finished'){if(nextBranch)openFollowup();else advance()}};
    if($('continue-answer'))$('continue-answer').onclick=()=>{if(phase!=='finished')return;priorText=displayText();finalText='';interim='';nextBranch=null;setPhase('ready');record()};
    if($('skip-answer'))$('skip-answer').onclick=()=>{if(phase==='ready'&&confirm('この回答を未回答として進みますか？')){finalText='';interim='';setPhase('finished');advance()}};
    if($('reset-mic')){$('reset-mic').textContent=micMode()==='natural'?'録音中止':'マイク再接続';$('reset-mic').onclick=()=>{if(phase==='recording'||phase==='starting'){stopAudio();retryMicMode();setPhase('ready');$('control').textContent='🎙 再接続';$('status').textContent='マイク停止済み';showTranscript(retryGuidance('aborted'));}};}
    const picture=document.querySelector('.picture');if(picture){picture.onload=fitHighlights;fitHighlights();}
    if(prep){speak((index===0?'Hello. Please have a seat. ':'')+s.prompt);countdown(s.seconds,()=>advance());}
    // Like scene reading, model/question playback is user initiated. Do not
    // automatically claim the audio session just before the next mic tap.
}
function fitHighlights(){
    const img=document.querySelector('.picture');if(!img?.naturalWidth||!img.clientWidth||!img.clientHeight)return;
    const scale=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
    const w=img.naturalWidth*scale,h=img.naturalHeight*scale,x=(img.clientWidth-w)/2,y=(img.clientHeight-h)/2;
    document.querySelectorAll('.highlight').forEach(el=>{const [a,b,c,d]=el.dataset.bounds.split(',').map(Number);Object.assign(el.style,{left:(x+a*w/100)+'px',top:(y+b*h/100)+'px',width:((c-a)*w/100)+'px',height:((d-b)*h/100)+'px'});el.hidden=false});
}
function setPhase(value){
    phase=value;const b=$('control');if(!b)return;
    b.disabled=value==='starting'||value==='finishing'||(value==='recording'&&micMode()==='natural');
    b.className=value==='recording'?'danger recording':'primary';
    b.textContent={ready:'🎙 回答する',starting:'接続中…',recording:'■ FINISH',finishing:'認識結果を確定中…',finished:'NEXT →'}[value];
    if(value==='recording'&&micMode()==='natural')b.textContent='● 自動判定待ち';
    $('listen').disabled=value!=='ready';
    if($('continue-answer'))$('continue-answer').hidden=value!=='finished'||!displayText();
    if($('reset-mic'))$('reset-mic').hidden=!['recording','starting'].includes(value);
    if($('skip-answer')&&value!=='ready')$('skip-answer').hidden=true;
}
function showTranscript(text){
    const el=$('transcript');el.textContent=text;el.scrollTop=el.scrollHeight;
}
function openFollowup(){
    const prompt=nextBranch;nextBranch=null;followupUsed=true;priorText=displayText();finalText='';interim='';
    $('prompt').textContent=prompt;$('status').textContent='追加質問 / 回答開始を押してください';
    fitExamLayout();
    setPhase('ready');
}
function countdown(seconds,done){
    clearInterval(clock);let end=Date.now()+seconds*1000;
    clock=setInterval(()=>{const left=Math.max(0,Math.ceil((end-Date.now())/1000));if($('timer'))$('timer').textContent=formatTimer(left);if(!left){clearInterval(clock);clock=null;done()}},250);
}
function record(){
    if(phase!=='ready')return;
    // Avoid Safari's audio-output / microphone handoff race. A fresh user tap
    // after cancellation keeps recognition.start() inside a user gesture.
    if(window.speechSynthesis?.speaking||window.speechSynthesis?.pending)window.speechSynthesis.cancel();
    finalText='';interim='';const key=++run;setPhase('starting');$('skip-answer').hidden=true;showTranscript('マイクに接続しています…');$('status').textContent='接続中';
    const valid=()=>key===run;
    const mode=micMode();
    const session=createSpeechSession({SR:modeRecognition(),mode,host:window,resultTimeout:mode==='natural'?Math.max(35000,(steps[index].seconds||0)*1000+5000):12000,
        onStart(){if(!valid())return;active=true;setPhase('recording');$('status').textContent='● Speak now!';showTranscript(displayText()||(mode==='natural'?'英語で話してください。話し終えたら静かにして自動判定を待ちます。':'英語で話してください。話し終えたら FINISH を押します。'));const s=steps[index];if(s.seconds)countdown(s.seconds,()=>finishAnswer());},
        onSignal(signal){if(!valid())return;if(signal==='stopping'){$('status').textContent='マイク停止処理中 · 最終結果を取得';return;}if(phase==='starting')$('status').textContent='マイク準備中 · Speak now! を待つ';else if(phase==='recording')$('status').textContent=signal==='speech'?'● 発話を検知 · 認識中':signal==='sound'?'● 音を検知':'マイク入力開始';},
        onText(text){if(!valid())return;finalText=text;if(phase!=='finishing')$('status').textContent='● 文字起こし中';showTranscript(displayText());},
        onReconnect(waiting){if(valid()&&phase!=='finishing')$('status').textContent=waiting?'マイク再接続中 · 話さないでください':'● Speak now!';},
        onDone(text){if(!valid())return;finalText=text;completeAnswer();},
        onError(code,text){if(!valid())return;run++;recognition=null;active=false;clearInterval(clock);clock=null;finalText='';interim='';if(!['not-allowed','service-not-allowed','audio-capture','unsupported'].includes(code))retryMicMode();setPhase('ready');$('control').textContent='🎙 再試行';$('skip-answer').hidden=false;$('status').textContent='認識を再試行してください';showTranscript(retryGuidance(code)+(text?'\n今回の認識途中: '+text:''));}
    });recognition=session;session.start();
}
function finishAnswer(){
    if(phase!=='recording')return;
    if(micMode()==='natural'){$('status').textContent='時間終了 · 話すのを止めて自動判定を待ってください';return;}
    clearInterval(clock);clock=null;active=false;
    setPhase('finishing');
    recognition?.stop();
}
function completeAnswer(){
        run++;recognition=null;active=false;clearInterval(clock);clock=null;
        const spoken=displayText();showTranscript(spoken);
        const q=steps[index].question, branch=/^\s*yes\b/i.test(spoken)?'yes':/^\s*no\b/i.test(spoken)?'no':null;
        if(!followupUsed&&branch&&q?.followups?.[branch]&&tokens(spoken).length<=4){
            nextBranch=q.followups[branch];
        }
        $('status').textContent=nextBranch?'✓ マイク終了 · 追加質問へ':'✓ マイク終了 · 判定完了';setPhase('finished');
        if(!nextBranch)showMissionScore(steps[index],spoken);
}
function scoreComponents(result){return (result.components||[]).map(c=>`<div class="score-component"><div><strong>${esc(c.label)}</strong><small>${esc(c.detail)}</small></div><b>${c.points}<small> / ${c.max}</small></b><div class="result-meter"><i style="width:${c.max?c.points/c.max*100:0}%"></i></div></div>`).join('')}
function scoreKeywords(result){return result.keywords?.length?`<div class="keyword-evidence"><span>認識できた関連語</span><div>${result.keywords.slice(0,14).map(w=>`<em>${esc(w)}</em>`).join('')}</div></div>`:''}
function showMissionScore(step,spoken){
    const result=scoreAnswer(step,spoken),reading=step.type==='reading',gradedSteps=steps.filter(s=>s.type!=='prep'),number=gradedSteps.indexOf(step)+1;
    const dialog=document.createElement('dialog');dialog.id='mission-result';dialog.setAttribute('aria-labelledby','mission-result-title');dialog.dataset.tone=result.score>=80?'gold':result.score>=60?'teal':'blue';
    dialog.innerHTML=`<header class="mission-top"><div><span>MISSION ${String(number).padStart(2,'0')} / ${String(gradedSteps.length).padStart(2,'0')}</span><h2 id="mission-result-title">${esc(step.title)} · 判定完了</h2></div><button id="mission-close" class="secondary" aria-label="結果を閉じる">×</button></header><div class="mission-score-box"><span>${reading?'ACCURACY':'MISSION SCORE'}</span><strong>${result.score}<small>${reading?'%':' / 100'}</small></strong><p>${result.score>=80?'EXCELLENT':result.score>=60?'GOOD PROGRESS':'KEEP PRACTICING'}</p><div class="mission-score-track"><i style="width:${result.score}%"></i></div></div><div class="mission-analysis"><h3>${esc(result.label)}</h3>${scoreComponents(result)}${scoreKeywords(result)}<p class="score-disclaimer">${esc(result.note)} 英検公式の配点・合否判定ではありません。</p></div><footer class="mission-actions"><button id="mission-more" class="secondary">続けて回答</button><button id="mission-next" class="primary">${number===gradedSteps.length?'総合結果を見る':'次のミッション'} →</button></footer>`;
    $('app').append(dialog);dialog.onclose=()=>dialog.remove();$('mission-close').onclick=()=>dialog.close();$('mission-more').onclick=()=>{dialog.close();$('continue-answer').click()};$('mission-next').onclick=()=>{dialog.close();advance()};dialog.showModal();
}
function advance(){
    const s=steps[index];if(s.type!=='prep'){
        if(phase!=='finished')return;
        const spoken=displayText();
        const assessment=scoreAnswer(s,spoken);answers.push({step:s,text:spoken,...assessment});
    }
    if(index+1<steps.length){index++;render()}else report();
}
function report(){
    cardObserver?.disconnect();cardObserver=null;
    stopAudio();
    screen='report';reportPage=0;reportTab='answer';$('app').className='result';
    paintReport();speak('Thank you. This is the end of the interview.');
}
export function summarizeAnswers(answers){
    const total=Math.round(answers.reduce((a,b)=>a+b.score,0)/Math.max(answers.length,1));
    const answered=answers.filter(a=>String(a.text||'').trim()).length;
    const weakest=answers.reduce((low,a,i)=>low<0||a.score<answers[low].score?i:low,-1);
    return {total,answered,weakest};
}
function paintReport(){
    const {total,answered,weakest}=summarizeAnswers(answers);
    const rank=answered===0?'回答が認識されませんでした':total>=80?'よくできました':total>=65?'さらに表現を磨こう':'重点練習が必要';
    $('app').innerHTML=`<section class="report studio-report"><header class="report-toolbar"><div><span class="eyebrow">PERFORMANCE REPORT</span><h2>${esc(lesson.grade_label)} · 面接結果</h2></div><button id="home" class="secondary">‹ 教材へ戻る</button></header>
    <div class="summary"><div class="result-ring" style="--score:${total}%"><strong>${total}<small>%</small></strong></div><div class="summary-copy"><small>総合練習スコア</small><h2>${rank}</h2><span>${esc(lesson.title_en)} · 公式の合否判定ではありません</span></div><div class="summary-stat"><small>回答認識</small><strong>${answered}<span> / ${answers.length}問</span></strong><small>${answers.length-answered}問 未認識・未回答</small></div></div>
    <div class="report-section-title"><div><span class="eyebrow">QUESTION BREAKDOWN</span><h3 class="review-heading">問題別フィードバック</h3></div><small>詳細を開いて、回答と模範解答を確認</small></div>
    <div class="score-list" style="--question-count:${answers.length}" aria-label="問題別スコアと回答概要">${answers.map((a,i)=>`<article class="score-row" data-tone="${a.score>=80?'gold':a.score>=60?'teal':'blue'}"><div class="result-row-heading"><strong>${esc(a.step.title)}</strong><b>${a.score}<small>${a.step.type==='reading'?'%':' / 100'}</small></b></div><div class="result-meter" role="meter" aria-label="${esc(a.step.title)} の練習スコア" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.score}"><i style="width:${a.score}%"></i></div><small class="metric-label">${esc(a.label)}</small><p class="answer-preview"><b>回答</b> ${esc(a.text||'音声認識なし・未回答')}</p><button type="button" class="detail-button" data-result="${i}">詳細・復習 <span aria-hidden="true">→</span></button></article>`).join('')}</div>
    <footer class="report-nav"><button id="retry" class="secondary">↻ 面接に再挑戦</button>${weakest>=0?`<button id="focus-review" class="primary" data-result="${weakest}">重点復習を始める →</button>`:''}</footer></section>
    <dialog id="review" aria-labelledby="review-title"><header class="report-toolbar"><div><span class="eyebrow">QUESTION REVIEW</span><h2 id="review-title"></h2></div><button id="close-review" class="secondary">× 閉じる</button></header><div class="report-tabs"><button data-tab="answer" class="secondary">回答・フィードバック</button><button data-tab="model" class="secondary">模範解答・音読練習</button></div><section id="review-content" class="report-detail"></section></dialog>`;
    $('retry').onclick=()=>start(lesson);$('home').onclick=lobby;
    const dialog=$('review');
    let current, reader, modelIndex=0;
    const history=new Map();
    function silence(){
        const old=reader; reader=null;
        if(old){try{old.abort()}catch{}}
        stopReviewAudio=null;
        if(window.speechSynthesis?.speaking||window.speechSynthesis?.pending)window.speechSynthesis.cancel();
    }
    dialog.onclose=silence;
    dialog.oncancel=silence;
    $('close-review').onclick=()=>{silence();dialog.close()};
    document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{
        current=answers[Number(b.dataset.result)];modelIndex=0;
        $('review-title').textContent=current.step.title+' · '+current.score+(current.step.type==='reading'?'%':'点');
        dialog.showModal();tab('answer');
    });
    dialog.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
    function tab(key){
        silence();
        dialog.querySelectorAll('[data-tab]').forEach(b=>{const selected=b.dataset.tab===key;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});
        const panel=$('review-content'), step=current.step;
        if(key==='answer'){
            panel.innerHTML=`<div class="review-score"><div><small>${esc(current.label)}</small><strong>${current.score}<small>${step.type==='reading'?'%':' / 100'}</small></strong></div><div class="result-meter" role="meter" aria-label="練習スコア" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${current.score}"><i style="width:${current.score}%"></i></div></div><h3>採点の内訳</h3>${scoreComponents(current)}${scoreKeywords(current)}<p class="score-disclaimer">${esc(current.note)} 英検公式の配点・合否判定ではありません。</p><h3>質問</h3><p>${esc(step.prompt)}</p><h3>あなたの回答</h3><p class="review-answer">${esc(current.text||'音声認識なし・未回答')}</p>${current.coverage.length?'<h3>目標表現のカバー率</h3>':''}${current.coverage.map(h=>`<div class="coverage-row"><p>${h.ratio>=.72?'✓':'△'} ${esc(h.target)}</p><small>${Math.round(h.ratio*100)}%</small><div class="result-meter"><i style="width:${Math.round(h.ratio*100)}%"></i></div></div>`).join('')}<button id="go-model" class="primary">模範解答を音読する →</button>`;
            $('go-model').onclick=()=>tab('model');return;
        }
        const models=step.type==='reading'?[{en:step.text,ja:passageTranslations[lesson.id]}]:step.question.model_answers;
        const model=models?.[modelIndex];
        if(!model){panel.textContent='模範解答は準備中です。';return;}
        const previous=history.get(model.en);
        panel.innerHTML=`${models.length>1?'<label>模範解答 <select id="model-choice">'+models.map((m,i)=>'<option value="'+i+'" '+(i===modelIndex?'selected':'')+'>'+esc(m.branch||('解答 '+(i+1)))+'</option>').join('')+'</select></label>':''}
        <p class="model-en">${esc(model.en)}</p><p class="model-ja">${esc(model.ja||'')}</p><div class="practice-actions"><button id="sample" class="secondary">お手本を聞く</button><button id="practice" class="primary">音読開始</button></div><h3>音読の文字起こし</h3><p id="practice-text" role="status"></p><strong id="accuracy"></strong>`;
        if($('model-choice'))$('model-choice').onchange=e=>{modelIndex=Number(e.target.value);tab('model')};
        $('sample').onclick=()=>speak(model.en);
        if(previous){$('practice-text').textContent=previous.text;$('accuracy').textContent=previous.label;}
        $('practice').onclick=()=>{
            if(reader){if(micMode()==='natural')return;$('practice').disabled=true;reader.stop();return;}
            silence();
            $('sample').disabled=true;$('practice').disabled=micMode()==='natural';$('practice').textContent=micMode()==='natural'?'自動判定待ち':'音読終了';$('accuracy').textContent='';
            $('practice-text').textContent='マイクを接続中…';
            const reset=()=>{reader=null;stopReviewAudio=null;$('sample').disabled=false;$('practice').disabled=false;$('practice').textContent='もう一度音読'};
            const r=createSpeechSession({SR:modeRecognition(),mode:micMode(),host:window,resultTimeout:micMode()==='natural'?45000:12000,
                onStart(){if(reader===r)$('practice-text').textContent='● Speak now! 英語で音読してください。読み終えたら静かにして自動判定を待ちます。';},
                onSignal(signal){if(reader===r&&signal==='stopping')$('practice-text').textContent='マイク停止処理中 · 最終結果を取得しています…';},
                onText(spoken){if(reader===r)$('practice-text').textContent=spoken;},
                onDone(spoken){if(reader!==r)return;reset();$('practice-text').textContent=spoken;
                    const accuracy=readingScore(model.en,spoken),prev=history.get(model.en),best=Math.max(prev?.best||0,accuracy),count=(prev?.count||0)+1;
                    const label='Accuracy '+accuracy+'% · 最高 '+best+'% · '+count+'回目';$('accuracy').textContent=label;history.set(model.en,{label,best,count,text:spoken});}
                ,onError(code,spoken){if(reader!==r)return;reset();if(!['not-allowed','service-not-allowed','audio-capture','unsupported'].includes(code))retryMicMode();$('practice-text').textContent=retryGuidance(code)+(spoken?'\n今回の認識途中: '+spoken:'');}
            });reader=r;stopReviewAudio=()=>{silence();reset();$('practice-text').textContent='録音を中断しました。もう一度音読してください。'};r.start();
        };
    }
}
if(typeof document!=='undefined') {
    window.addEventListener('pagehide',stopAudio);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptMicrophone()});
    window.addEventListener('resize',()=>{if(screen==='lobby'&&$('cards'))paintGallery();else if(screen==='exam')fitExamLayout()});
    fetch('data/oralquest_master.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{master=d;lobby()}).catch(()=>{$('app').textContent='問題データを読み込めませんでした。ページを再読み込みしてください。'});
}
