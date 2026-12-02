// js/game.js
// ==========================================
// ゲームコアエンジン
// ==========================================

window.picSpeakEscapeHTML = function(value) {
    const chars = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };
    return String(value ?? '').replace(/[&<>"']/g, char => chars[char]);
};

window.processPracticeDiff = function(spoken, target) {
    if (!spoken.trim()) return { html: "", isPerfect: false };
    const targetWords = target.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/);
    const spokenWordsRaw = spoken.trim().split(/\s+/);
    let html = '';
    spokenWordsRaw.forEach(word => {
        const cleanWord = word.toLowerCase().replace(/[.,!?]/g, '');
        if (cleanWord && !targetWords.includes(cleanWord)) {
            html += `<span class="text-purple-600 font-black border-b-[6px] border-purple-300 bg-purple-50 px-2 mx-1 rounded-lg">${window.picSpeakEscapeHTML(word)}</span>`;
        } else { html += `${window.picSpeakEscapeHTML(word)} `; }
    });
    const isPerfect = !!target.trim() && window.picSpeakMatchPhrase(target, spoken);
    return { html: html.trim(), isPerfect };
};


// Snapshot Support: keyword -> registered model sentence. Presentation only.
// Interim ASR may suggest a card; only the game's confirmed sentence set clears it.
window.PicSpeakKeywordSupport=(function(){
    'use strict';
    const $=id=>document.getElementById(id);
    let state=null,observer=null,flightQueue=[],flight=null,flightEpoch=0,rewardTimer=null;
    const normalize=s=>window.picSpeakTokens(s).join(' ');
    const matches=(key,text)=>window.picSpeakMatchPhrase(key,text,true);
    const active=()=>Boolean(state&&window.appState?.selectedMode==='snapshot'&&$('support-toggle')?.checked);
    function buildIndex(data,pins){
        const sentences=(data?.sentences||[]).filter(x=>x?.text&&window.picSpeakTokens(x.text).length>1);
        const words=[...new Set([...(data?.words||[]).map(x=>normalize(x?.text)),...Object.keys(pins||{}).map(normalize)])]
            .filter(k=>k&&window.picSpeakTokens(k).some(t=>!window.STOP_WORDS?.has(t)));
        return words.map(key=>({key,sentences:sentences.filter(s=>matches(key,s.text))})).filter(x=>x.sentences.length);
    }
    // Compound pin keys (e.g. spilled_coffee, missing_wallet) are common.
    // Prefer an exact key, then a unique word match, then sentence context.
    function resolvePin(key,sentence,pins){
        const parts=s=>window.picSpeakTokens(String(s||'').replace(/_/g,' '));
        const equivalent=(a,b)=>a===b||window.picSpeakWordEquivalent(a,b)||window.picSpeakWordEquivalent(b,a);
        const kt=parts(key),st=parts(sentence),entries=Object.entries(pins||{}).filter(([,v])=>v&&v.x!=null&&v.y!=null&&Number.isFinite(Number(v.x))&&Number.isFinite(Number(v.y))&&Number(v.x)>=0&&Number(v.x)<=100&&Number(v.y)>=0&&Number(v.y)<=100);
        if(!kt.length)return null;
        const exact=entries.find(([name])=>parts(name).join(' ')===kt.join(' '));
        if(exact)return exact[1];
        const direct=entries.filter(([name])=>kt.every(k=>parts(name).some(t=>equivalent(k,t))));
        if(direct.length===1)return direct[0][1];
        const contextScore=name=>parts(name).filter(t=>!window.STOP_WORDS?.has(t)&&st.some(w=>equivalent(t,w))).length;
        const pool=direct.length?direct:entries;
        const ranked=pool.map(([name,pin])=>({pin,score:contextScore(name)})).sort((a,b)=>b.score-a.score);
        if(ranked[0]?.score>0&&(!ranked[1]||ranked[0].score>ranked[1].score))return ranked[0].pin;
        return null;
    }
    function hideHighlight(){const mark=$('ps-support-highlight');if(mark)mark.hidden=true;}
    function paintHighlight(){
        const mark=$('ps-support-highlight'),img=$('prompt-image'),panel=$('image-panel');
        const card=state?.cards?.find(c=>c.key===state.latestKey);
        const pin=card?resolvePin(card.key,card.sentence.text,state.pins):null;
        if(!active()||!mark||!img||!panel||!pin||!img.naturalWidth||!img.naturalHeight){hideHighlight();return;}
        const x=Number(pin.x),y=Number(pin.y);
        if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>100||y<0||y>100){hideHighlight();return;}
        const bounds=img.getBoundingClientRect(),parent=panel.getBoundingClientRect();
        const scale=Math.min(bounds.width/img.naturalWidth,bounds.height/img.naturalHeight);
        const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
        if(!w||!h){hideHighlight();return;}
        const bw=Math.min(w,Math.max(44,w*.19)),bh=Math.min(h,Math.max(44,h*.24));
        const cx=Math.max(bw/2,Math.min(w-bw/2,w*x/100)),cy=Math.max(bh/2,Math.min(h-bh/2,h*y/100));
        mark.style.left=(bounds.left-parent.left+(bounds.width-w)/2+cx)+'px';
        mark.style.top=(bounds.top-parent.top+(bounds.height-h)/2+cy)+'px';
        mark.style.width=bw+'px';mark.style.height=bh+'px';
        const label=$('ps-support-highlight-label');if(label)label.textContent=card.key;
        mark.hidden=false;
    }
    function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
    function clearFlights(){
        clearTimeout(rewardTimer);rewardTimer=null;const reward=$('ps-support-reward');if(reward){reward.hidden=true;reward.textContent='';}
        flightEpoch++;flightQueue=[];
        if(flight){const old=flight;flight=null;old.animation?.cancel();old.node.remove();}
    }
    function playNextFlight(){
        if(flight||!active()||!window.psSupportPractice||!flightQueue.length)return;
        const card=flightQueue.shift(),host=$('ps-support-cards'),view=$('view-play');
        if(!card.node?.isConnected||!host||!view||view.classList.contains('hidden'))return;
        if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!card.node.animate){flightQueue=[];return;}
        const overlay=make('div','ps-support-flight');
        overlay.setAttribute('aria-hidden','true');
        overlay.append(make('span','ps-support-flight-key',card.key),make('p','ps-support-flight-en',card.sentence.text),make('p','ps-support-flight-ja',card.sentence.ja||''));
        document.body.append(overlay);
        const epoch=flightEpoch,slot={node:overlay,animation:null};flight=slot;
        const settle=()=>{
            if(flight!==slot||epoch!==flightEpoch)return;
            overlay.remove();flight=null;card.node.classList.add('ps-support-arrived');
            if(flightQueue.length)playNextFlight();else if(host.isConnected)host.scrollTop=0;
        };
        const start=overlay.getBoundingClientRect(),target=card.node.getBoundingClientRect(),list=host.getBoundingClientRect();
        const tx=target.left+target.width/2-(start.left+start.width/2);
        const ty=Math.max(list.top+Math.min(target.height,list.height)/2,Math.min(list.bottom-Math.min(target.height,list.height)/2,target.top+target.height/2))-(start.top+start.height/2);
        const scale=Math.max(.12,Math.min(.85,target.width/Math.max(1,start.width),target.height/Math.max(1,start.height)));
        try{
            slot.animation=overlay.animate([
                {transform:'translate(-50%,-50%) scale(.68)',opacity:0,offset:0},
                {transform:'translate(-50%,-50%) scale(1.035)',opacity:1,offset:.16},
                {transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.64},
                {transform:'translate(calc(-50% + '+tx+'px),calc(-50% + '+ty+'px)) scale('+scale+')',opacity:.25,offset:1}
            ],{duration:1250,easing:'cubic-bezier(.2,.7,.25,1)',fill:'forwards'});
            slot.animation.finished.then(settle,settle);
        }catch(_){settle();}
    }
    function queueFlights(cards){
        if(!window.psSupportPractice||!cards.length)return;
        flightQueue.push(...cards);playNextFlight();
    }
    function reward(text){
        const badge=$('ps-support-reward');if(!badge||!active())return;
        clearTimeout(rewardTimer);badge.textContent=text;badge.hidden=false;
        if(badge.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){try{badge.animate([{transform:'scale(.8)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:280});}catch(_){}}
        rewardTimer=setTimeout(()=>{badge.hidden=true;},1600);
    }
    function draw(){
        const host=$('ps-support-cards'),empty=$('ps-support-empty'),count=$('ps-support-count');
        if(!host||!state)return;
        if(empty)empty.hidden=state.cards.length>0;
        if(count)count.textContent=state.cards.filter(c=>c.done).length+' / '+state.cards.length;
        for(const card of state.cards){
            if(!card.node){
                const row=make('article','ps-support-card');
                const top=make('div','ps-support-card-top');
                const key=make('span','ps-support-key',card.key);
                card.status=make('span','ps-support-status','読む');
                top.append(key,card.status);
                const en=make('p','ps-support-en',String(card.sentence.text));
                const ja=make('p','ps-support-ja',String(card.sentence.ja||''));
                row.append(top,en,ja);card.node=row;host.prepend(row);
            }
            if(card.done&&!card.wasDone&&card.node.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){try{card.node.animate([{boxShadow:'0 0 0 0 #22c55e66'},{boxShadow:'0 0 0 7px #22c55e00'}],{duration:600});}catch(_){}}
            card.wasDone=card.done;
            card.node.classList.toggle('is-done',card.done);
            card.node.classList.toggle('is-active',!card.done&&card.key===state.latestKey);
            card.status.textContent=card.done?'✓ 合格':'読む';
        }
    }
    function reset(detail){
        const view=$('view-play'),pane=$('ps-support-panel'),host=$('ps-support-cards');
        clearFlights();state=null;hideHighlight();if(host)host.replaceChildren();
        const enabled=detail?.mode==='snapshot'&&detail?.support===true;
        view?.classList.toggle('ps-keyword-support',enabled);
        const compact=enabled;view?.classList.toggle('ps-compact-snapshot',compact);
        const timer=$('ps-play-timer'),slot=compact?$('ps-live-stats'):$('ps-play-timer-home');
        if(timer&&slot){if(compact)slot.prepend(timer);else slot.append(timer);}
        if(pane)pane.hidden=!enabled;
        if(!enabled)return;
        const data=window.getAggregatedData(window.currentTheme,detail.level),pins=window.currentTheme?.pins||{};
        state={index:buildIndex(data,pins),pins,cards:[],keys:new Set(),sentences:new Set(),latestKey:''};
        draw();
    }
    function consume(speech,confirmed,found){
        if(!active())return;
        const tokens=window.picSpeakTokens(speech);
        if(!tokens.length){for(const c of state.cards)c.done=found.has(c.sentence.text);draw();return;}
        // Reading a displayed sentence should not spawn a chain of extra prompts
        // from its own words. A different standalone keyword still opens a card.
        const normalized=tokens.join(' ');
        const previousCount=state.cards.length;
        const reading=state.cards.some(c=>{
            const expected=normalize(c.sentence.text);
            return expected===normalized||(tokens.length>1&&expected.startsWith(normalized+' '));
        });
        if(!reading){
            const existing=state.cards.filter(c=>matches(c.key,speech));
            if(existing.length===1)state.latestKey=existing[0].key;
            const hits=state.index.filter(x=>!state.keys.has(x.key)&&matches(x.key,speech))
                .sort((a,b)=>tokens.findIndex(t=>matches(a.key,t))-tokens.findIndex(t=>matches(b.key,t)));
            for(const hit of hits){
                state.keys.add(hit.key);
                const available=hit.sentences.filter(s=>!state.sentences.has(normalize(s.text)));
                const sentence=available.find(s=>!found.has(s.text))||available[0];
                if(!sentence)continue;
                state.sentences.add(normalize(sentence.text));
                state.cards.push({key:hit.key,sentence,done:found.has(sentence.text),node:null});
                state.latestKey=hit.key;
            }
        }
        for(const card of state.cards)card.done=found.has(card.sentence.text);
        draw();
        if(state.cards.length>previousCount){const host=$('ps-support-cards');if(host)host.scrollTop=0;}
        paintHighlight();
        queueFlights(state.cards.slice(previousCount));
    }
    function update(finalText,interimText){
        if(!active()||!window.isRecording)return;
        const found=window.foundSentencesSet||new Set();
        // Use the current recognition segment, not the entire cumulative
        // transcript, so completed utterances do not keep opening cards.
        consume(String(finalText||'').trim()||String(interimText||''),Boolean(finalText),found);
        if(finalText&&interimText)consume(interimText,false,found);
    }
    document.addEventListener('picspeak:challenge-ready',e=>reset(e.detail));
    document.addEventListener('DOMContentLoaded',()=>{
        const img=$('prompt-image'),panel=$('image-panel');
        img?.addEventListener('load',paintHighlight);
        if(panel&&typeof ResizeObserver==='function'){observer=new ResizeObserver(paintHighlight);observer.observe(panel);}
    },{once:true});
    window.addEventListener('resize',paintHighlight);
    function getPracticeCards(){return (state?.cards||[]).map(c=>({key:c.key,text:c.sentence.text,ja:c.sentence.ja||''}));}
    return {reset,update,active,buildIndex,resolvePin,clearFlights,reward,getPracticeCards};
})();

window.triggerSupportHint = function() {
    if(window.PicSpeakKeywordSupport?.active())return;
    const supportToggle = document.getElementById('support-toggle');
    const supportTextContainer = document.getElementById('support-text-container');
    if (!supportToggle || !supportToggle.checked || !window.currentTheme || window.timeLeft <= 0 || !window.isRecording) return;
    
    const targetData = getAggregatedData(window.currentTheme, window.appState.selectedLevel);
    const availableHints = [];
    targetData.chunks.forEach(c => { if(!foundChunksSet.has(c.text)) availableHints.push(c); });
    targetData.sentences.forEach(s => { if(!foundSentencesSet.has(s.text)) availableHints.push(s); });
    
    if (availableHints.length > 0) {
        const hint = availableHints[Math.floor(Math.random() * availableHints.length)];
        const hintEl = document.createElement('div');
        hintEl.className = 'absolute top-[50%] left-[50%] flex flex-col items-center justify-center support-text-float w-[90%] pointer-events-none z-[30]';
        hintEl.innerHTML = `<div class="bg-black/70 backdrop-blur-md text-white px-6 md:px-8 py-4 md:py-6 rounded-3xl shadow-2xl border border-white/20 text-center"><div class="text-2xl md:text-5xl lg:text-6xl font-black tracking-wide drop-shadow-md mb-2">${window.picSpeakEscapeHTML(hint.text)}</div><div class="text-sm md:text-2xl font-bold text-gray-300">${window.picSpeakEscapeHTML(hint.ja)}</div></div>`;
        supportTextContainer.appendChild(hintEl);
        setTimeout(() => { if(supportTextContainer.contains(hintEl)) supportTextContainer.removeChild(hintEl); }, 5000);
    }
};

window.startTimer = function() {
    if(window.psSupportPractice){
        clearInterval(window.gameTimer);
        window.gameTimer=setInterval(()=>{
            if(!window.psSupportPractice||!window.isRecording)return;
            window.timeElapsed++;
            const words=Number(document.getElementById('wordCountDisplay')?.textContent)||0;
            const wpm=document.getElementById('liveWpmDisplay');
            if(wpm)wpm.textContent=String(Math.round(words*60/Math.max(1,window.timeElapsed)));
        },1000);
        return;
    }
    if (window.appState && window.appState.selectedMode === 'mosaic') {
        window.MosaicGame.start();
    }
    
    const timerText = document.getElementById('timer-text');
    const timerBar = document.getElementById('timer-bar');
    const wordCountDisplay = document.getElementById('wordCountDisplay');
    const liveWpmDisplay = document.getElementById('liveWpmDisplay');
    const statusText = document.getElementById('status-text');

    timerText.textContent = `${window.timeLeft}s`;
    timerBar.style.width = '100%'; timerBar.style.transition = 'none';
    setTimeout(() => {
        timerBar.style.transition = `width ${window.timeLeft}s linear, background-color 0.5s ease`;
        timerBar.style.width = '0%';
    }, 50);

    window.gameTimer = setInterval(() => {
        window.timeLeft--; window.timeElapsed++;
        timerText.textContent = `${window.timeLeft}s`;
        const currentWords = parseInt(wordCountDisplay.textContent) || 0;
        const currentWpm = Math.round(currentWords / (window.timeElapsed / 60));
        if(liveWpmDisplay) liveWpmDisplay.textContent = currentWpm;

        if (window.timeLeft <= 0) {
            clearInterval(window.gameTimer);
            window.stopRecording();
            if(statusText) statusText.textContent = "Time's Up!";
        }
    }, 1000);
};

window.dropPin = function(word, theme, isHint = false, isPreview = false) {
    const key = String(word || '').trim().toLowerCase();
    if (!theme?.pins?.[key]) return;
    const pinContainer = document.getElementById('pin-container');
    if (!pinContainer) return;
    const pinData = theme.pins[key];
    const existing = Array.from(pinContainer.querySelectorAll('[data-pin-word]'))
        .find(el => el.dataset.pinWord === key);
    if (existing && (isHint || isPreview || existing.dataset.pinState === 'confirmed')) return;
    const pin = existing || document.createElement('div');
    pin.dataset.pinWord = key;
    pin.dataset.pinState = isHint ? 'hint' : isPreview ? 'preview' : 'confirmed';
    pin.className = 'absolute flex flex-col items-center justify-center pin-drop z-20' +
        (isPreview ? ' pin-preview' : '');
    pin.style.left = pinData.x + '%';
    pin.style.top = pinData.y + '%';
    pin.style.transform = 'translate(-50%, -100%)';
    const opacityClass = isHint
        ? 'opacity-80 bg-gray-50 border-gray-200 text-gray-500'
        : isPreview
            ? 'bg-white/80 border-dashed border-blue-200 text-gray-600'
            : 'bg-white border-white text-gray-900 drop-shadow-md';
    const heart = isHint || isPreview ? '📍' : '❤️';
    pin.innerHTML = '<div class="' + opacityClass +
        ' text-[10px] md:text-sm lg:text-base font-black px-2 md:px-3 py-1 md:py-1.5 rounded-full shadow-lg border-2 mb-1 md:mb-1.5 tracking-wider uppercase">' +
        heart + ' ' + window.picSpeakEscapeHTML(word) +
        '</div><div class="w-1.5 md:w-2 h-3.5 md:h-5 bg-gray-300 shadow-sm rounded-b-full"></div>';
    if (!isHint && !isPreview) {
        const popEffect = document.createElement('div');
        popEffect.className = 'pin-pop-effect';
        pin.appendChild(popEffect);
    }
    if (!existing) pinContainer.appendChild(pin);
};

// Interim recognition gives an immediate, subdued visual preview. It never
// changes the score or the verified "said / missed" results. Revoked interim
// hypotheses automatically remove their provisional pins.
window.syncSnapshotPreviewPins = function(transcript, theme, level) {
    if (window.appState?.selectedMode !== 'snapshot' || !window.isRecording ||
        !theme?.pins || typeof window.getAggregatedData !== 'function') return;
    const pinContainer = document.getElementById('pin-container');
    if (!pinContainer) return;
    const active = new Set();
    const words = window.getAggregatedData(theme, level).words || [];
    words.forEach(item => {
        const key = String(item.text || '').trim().toLowerCase();
        if (!key || !theme.pins[key] || window.foundWordsSet.has(item.text)) return;
        if (window.flexibleMatch(item.text, transcript, 'word')) {
            active.add(key);
            window.dropPin(item.text,theme,false,true);
        }
    });
    pinContainer.querySelectorAll('[data-pin-state="preview"]').forEach(pin => {
        if (!active.has(pin.dataset.pinWord)) pin.remove();
    });
};

window.highlightGlobalText = function(text) {
    if (!text) return "";
    let html = window.picSpeakEscapeHTML(text);
    const phrases = [...Array.from(foundChunksSet), ...Array.from(foundSentencesSet)].sort((a, b) => b.length - a.length);
    phrases.forEach(phrase => {
        const regex = new RegExp(`(${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        html = html.replace(regex, `<span class="hl-phrase">$1</span>`);
    });
    const words = Array.from(foundWordsSet).sort((a, b) => b.length - a.length);
    words.forEach(word => {
        const regex = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b(?![^<]*>|[^<>]*<\/span>)`, 'gi');
        html = html.replace(regex, `<span class="hl-mandatory">$1</span>`);
    });
    return html;
};

window.handleSpeechResult = function(finalText, interimText) {
    if (window.appState.isPracticeMode) {
        if (finalText.trim().length > 0) window.appState.practiceRawTranscript += finalText + " ";
        const currentTempText = window.appState.practiceRawTranscript + interimText;
        const diffResult = window.processPracticeDiff(currentTempText, window.appState.practiceTargetText);
        
        const practiceTranscriptBox = document.getElementById('practice-transcript');
        const practiceFeedbackBox = document.getElementById('practice-feedback');
        const btnStartPractice = document.getElementById('btn-start-practice');
        
        if(practiceTranscriptBox) practiceTranscriptBox.innerHTML = diffResult.html || "Listening...";
        
        if (diffResult.isPerfect) {
            if(practiceFeedbackBox) {
                practiceFeedbackBox.innerHTML = '<span class="text-transparent bg-clip-text bg-sns-gradient text-4xl md:text-6xl font-black drop-shadow-md animate-perfect">Great Job! ✨</span>';
                practiceFeedbackBox.classList.remove('hidden');
            }
            if (typeof playSound === 'function') playSound('practice_perfect');
            if(typeof stopSpeech === 'function') stopSpeech(); 
            window.isRecording = false;
            if(btnStartPractice) {
                btnStartPractice.innerHTML = '<span class="text-3xl md:text-5xl">✅</span> NEXT';
                btnStartPractice.classList.replace('bg-gray-800', 'bg-gray-300');
            }
        }
        return;
    }

    if (window.appState && window.appState.selectedMode === 'oralquest') {
        if (typeof window.OralQuestGame !== 'undefined') {
            window.OralQuestGame.handleSpeech(finalText, interimText);
        }
        return; 
    }

    // Never score picture-game speech before START or after STOP.
    if (!window.isRecording || window.isForceStopped) return;

    if (finalText.trim().length > 0) window.rawTranscriptForCounting += finalText + " ";
    const currentTempText = window.rawTranscriptForCounting + interimText;
    const wordsArray = currentTempText.trim().split(/[\s,.?!]+/).filter(w => w.length > 0);
    
    const wordCountDisplay = document.getElementById('wordCountDisplay');
    const scoreDisplay = document.getElementById('scoreDisplay');
    const liveCompletionBar = document.getElementById('live-completion-bar');
    const liveCompletionText = document.getElementById('live-completion-text');
    const transcriptBox = document.getElementById('transcript-box');
    
    if(wordCountDisplay) wordCountDisplay.textContent = wordsArray.length;
    
    if (window.appState && window.appState.selectedMode === 'mosaic') {
        if (typeof window.MosaicGame !== 'undefined') window.MosaicGame.updateProgress(wordsArray.length);
    }
    
    if (window.appState && window.appState.selectedMode === 'detective') {
        if (typeof window.DetectiveGame !== 'undefined') {
            const foundDiffs = window.DetectiveGame.checkSpeech(currentTempText);
            if (foundDiffs && foundDiffs.length > 0) {
                if (typeof playSound === 'function') playSound('match');
            }
        }
    }

    // Snapshot must never award a target from temporary/interim ASR guesses.
    // They may disappear when the recognizer revises its hypothesis.
    const scoreTranscript = window.appState.selectedMode === 'snapshot'
        ? window.rawTranscriptForCounting : currentTempText;
    if (window.appState.selectedMode !== 'detective' && scoreTranscript.trim().length > 0 && window.currentTheme) {
        const result = calculateScore(scoreTranscript, window.currentTheme, window.appState.selectedLevel);
        if (result && result.addedPoints > 0) {
            if(scoreDisplay) scoreDisplay.textContent = result.score;
            const stats = getCompletionStats(window.currentTheme, window.appState.selectedLevel);
            if(liveCompletionBar && liveCompletionText) {
                liveCompletionBar.style.width = `${stats.completionRate}%`; 
                liveCompletionText.textContent = `${stats.completionRate}%`;
            }
            if (result.newWords && result.newWords.length > 0) result.newWords.forEach(word => { window.dropPin(word, window.currentTheme); });
            
            if (typeof playSound === 'function') {
                if (result.isPerfect) { playSound('perfect'); window.showPerfectAnimation(result.addedPoints); }
                else if (parseFloat(result.multiplier) > 1.0) { playSound('combo'); window.showComboAnimation(result.multiplier, result.addedPoints); }
                else { playSound('match'); }
            }
        }
    }
    
    if (window.appState?.selectedMode === 'snapshot' && window.currentTheme) {
        window.syncSnapshotPreviewPins(currentTempText, window.currentTheme, window.appState.selectedLevel);
    }

    // Snapshot: show the learner immediate feedback for EVERY speech hypothesis,
    // including an interim one. This is read-only: the final "said/missed"
    // evidence is still determined from final ASR text only.
    if (window.appState?.selectedMode === 'snapshot' &&
        typeof window.getSnapshotScorePreview === 'function' && window.currentTheme) {
        const preview = window.getSnapshotScorePreview(
            currentTempText,window.currentTheme,window.appState.selectedLevel);
        if (scoreDisplay) scoreDisplay.textContent = String(preview.score);
        if (liveCompletionText) liveCompletionText.textContent =
            String(preview.completionRate) + '%';
        if (liveCompletionBar) liveCompletionBar.style.width =
            String(preview.completionRate) + '%';
        const provisional = Boolean(String(interimText || '').trim());
        for (const id of ['snapshot-score-preview-badge','snapshot-coverage-preview-badge']) {
            const badge = document.getElementById(id);
            if (badge) badge.classList.toggle('hidden',!provisional);
        }
        window.snapshotHasProvisionalSpeech = provisional;
        // Normalize internal confirmed points to the same deterministic formula
        // used for the preview, so final confirmation does not create score drift.
        if (!provisional) window.currentScore = preview.score;
    }

    window.PicSpeakKeywordSupport?.update(finalText,interimText);
    let highlightedHTML = window.highlightGlobalText(currentTempText);
    if(transcriptBox) {
        if (currentTempText.trim().length > 0) {
            transcriptBox.innerHTML = `<p class="mb-2 leading-relaxed font-medium text-gray-900">${highlightedHTML}</p>`;
        } else {
            transcriptBox.innerHTML = `<p class="text-gray-400 font-bold">Press START and speak loudly.<br><span class="text-sm md:text-lg font-medium text-gray-400">（STARTを押して、大きな声で話しましょう）</span></p>`;
        }
        transcriptBox.scrollTop = transcriptBox.scrollHeight;
    }
};

window.handleSpeechEnd = function() {
    window.isRecording = false;
    const btnStartPractice = document.getElementById('btn-start-practice');
    const recordingIndicator = document.getElementById('recording-indicator');
    const btnStartTurn = document.getElementById('btn-start-turn');
    const btnFinishTurn = document.getElementById('btn-finish-turn');
    const statusText = document.getElementById('status-text');

    if (window.appState.isPracticeMode) {
        if(btnStartPractice) {
            btnStartPractice.innerHTML = '<span class="text-3xl md:text-5xl">🔄</span> RETRY';
            btnStartPractice.classList.replace('bg-gray-800', 'bg-sns-gradient');
        }
        return;
    }
    if(recordingIndicator) recordingIndicator.classList.add('hidden');
    if(window.psSupportPractice){
        clearInterval(window.gameTimer);window.gameTimer=null;
        btnStartTurn?.classList.remove('hidden');btnFinishTurn?.classList.remove('hidden');
        if(statusText)statusText.textContent='一時停止中';return;
    }
    if (window.timeLeft > 0) {
        if(btnStartTurn) { btnStartTurn.classList.remove('hidden'); btnStartTurn.classList.add('animate-attention'); }
        if(btnFinishTurn) btnFinishTurn.classList.add('hidden'); 
        if(statusText) statusText.textContent = "Paused";
    } else {
        if(btnStartTurn) btnStartTurn.classList.add('hidden');
        if(btnFinishTurn) btnFinishTurn.classList.remove('hidden');
        if(statusText) statusText.textContent = "Time's Up!";
    }
};

window.stopRecording = function() {
    // Allow a final recognition event on iPad/Safari before ending the attempt.
    // The result screen awaits the same promise if FINISH is tapped immediately.
    if (window.appState?.selectedMode === 'snapshot' && window.timeLeft <= 0 &&
        window.isRecording && typeof window.finishSnapshotSpeech === 'function') {
        window.finishSnapshotSpeech();
    } else if (typeof stopSpeech === 'function') stopSpeech();
    const recordingIndicator = document.getElementById('recording-indicator');
    const btnStartTurn = document.getElementById('btn-start-turn');
    const btnFinishTurn = document.getElementById('btn-finish-turn');
    const statusText = document.getElementById('status-text');
    const timerBar = document.getElementById('timer-bar');

    if(recordingIndicator) recordingIndicator.classList.add('hidden');
    if(window.supportInterval) clearInterval(window.supportInterval);

    if (window.timeLeft <= 0) {
        if(btnStartTurn) btnStartTurn.classList.add('hidden');
        if(btnFinishTurn) btnFinishTurn.classList.remove('hidden'); 
        if(statusText) statusText.textContent = "Time's Up!";
    } else {
        if(btnStartTurn) { btnStartTurn.classList.remove('hidden'); btnStartTurn.classList.add('animate-attention'); }
        if(btnFinishTurn) btnFinishTurn.classList.add('hidden');
        if(statusText) statusText.textContent = "Paused";
    }
    if(timerBar) timerBar.style.transition = 'none';
};

window.showComboAnimation = function(multiplier, points) {
    if(window.psSupportPractice){window.PicSpeakKeywordSupport?.reward('×'+multiplier+' COMBO!');return;}
    const comboOverlay = document.getElementById('combo-overlay');
    const comboContent = document.getElementById('combo-content');
    if(!comboOverlay || !comboContent) return;
    comboOverlay.classList.remove('hidden');
    comboContent.innerHTML = `<div class="text-6xl md:text-7xl lg:text-8xl font-black text-transparent bg-clip-text bg-sns-gradient drop-shadow-xl animate-combo tracking-tighter">x${multiplier} COMBO!</div><div class="text-2xl md:text-4xl font-bold text-gray-800 mt-2 animate-phrase">+${points} pts</div>`;
    setTimeout(() => { comboOverlay.classList.add('hidden'); }, 1500);
};

window.showPerfectAnimation = function(points) {
    if(window.psSupportPractice){window.PicSpeakKeywordSupport?.reward('Great! ✓');return;}
    const perfectOverlay = document.getElementById('perfect-overlay');
    const perfectContent = document.getElementById('perfect-content');
    if(!perfectOverlay || !perfectContent) return;
    perfectOverlay.classList.remove('hidden');
    perfectContent.innerHTML = `<div class="text-7xl md:text-8xl font-black text-white drop-shadow-[0_0_20px_rgba(252,175,69,1)] animate-perfect tracking-tighter uppercase">PERFECT!!</div><div class="text-3xl md:text-5xl font-black text-white mt-4 drop-shadow-lg animate-phrase">+${points} pts 🔥</div>`;
    setTimeout(() => { perfectOverlay.classList.add('hidden'); }, 2000);
};

window.createFeedbackSection = function(title, items, type, isCleared) {
    if(items.length === 0) return '';
    
    const isMobile = window.innerWidth < 768;
    const limit = isMobile ? 3 : 6; 
    
    let bgColor = isCleared ? 'bg-blue-50' : 'bg-gray-50';
    let borderColor = isCleared ? 'border-blue-100' : 'border-gray-200';
    let textColor = isCleared ? 'text-blue-800' : 'text-gray-700';
    let subTextColor = isCleared ? 'text-blue-500' : 'text-gray-400';
    
    const svgSpeaker = `<svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M11 5L6 9H2v6h4l5 4V5z"></path></svg>`;
    const svgMic = `<svg class="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg>`;

    let html = `<div class="feedback-section mb-6"><p class="text-sm md:text-base font-black text-gray-400 mb-3 uppercase tracking-widest border-b pb-1 flex items-center justify-between"><span>${title} <span class="text-xs md:text-sm bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full ml-2">${items.length}</span></span></p><div class="${type === 'sentence' ? 'space-y-3' : 'flex flex-wrap gap-2'}">`;
    
    items.forEach((item, index) => {
        const hiddenClass = index >= limit ? 'hidden extra-item' : '';
        const escapedText = item.text.replace(/'/g, "\\'");
        
        const btnHTML = `<div class="flex items-center gap-1 shrink-0 bg-white/60 rounded-full px-1 py-0.5 border border-black/10">
            <button class="flex items-center justify-center rounded-full hover:text-pink-500 text-gray-500 transition-colors shadow-sm bg-white w-8 h-8 md:w-10 md:h-10" onclick="speakText('${escapedText}')" title="Read Aloud">${svgSpeaker}</button>
            <button class="flex items-center justify-center rounded-full hover:text-pink-500 text-gray-500 transition-colors shadow-sm bg-white w-8 h-8 md:w-10 md:h-10" onclick="window.openPractice('${escapedText}', '${item.ja}')" title="Practice Pronunciation">${svgMic}</button>
        </div>`;

        if (type === 'sentence') {
            html += `<div class="${bgColor} p-4 md:p-5 rounded-xl border ${borderColor} shadow-sm ${hiddenClass} transition-all"><div class="flex justify-between items-start gap-4"><div class="font-bold ${textColor} text-base md:text-lg leading-snug">${item.text}</div>${btnHTML}</div><div class="text-sm md:text-base ${subTextColor} font-medium mt-2">${item.ja}</div></div>`;
        } else {
            html += `<div class="${bgColor} pl-3 pr-1 py-1 rounded-full border ${borderColor} shadow-sm flex items-center justify-between gap-3 ${hiddenClass}"><div><span class="font-bold ${textColor} text-sm md:text-base">${item.text}</span><span class="text-xs md:text-sm font-medium ${subTextColor} ml-2">${item.ja}</span></div>${btnHTML}</div>`;
        }
    });
    
    html += `</div>`;
    if(items.length > limit) {
        html += `<button class="mt-3 text-sm md:text-base font-black text-pink-500 hover:text-pink-600 transition-colors toggle-more-btn flex items-center gap-1"><span class="pointer-events-none">もっと表現を確認する</span> <span class="text-lg md:text-xl pointer-events-none">▼</span></button>`;
    }
    html += `</div>`;
    return html;
};

window.openFullTranscript = function() {
    const modal = document.getElementById('transcript-modal');
    const content = document.getElementById('full-transcript-content');
    if(modal && content) {
        content.innerHTML = window.highlightGlobalText(window.rawTranscriptForCounting) || "No words recorded.";
        modal.classList.remove('hidden');
    }
};

window.finishGameAndShowResult = function() {
    clearInterval(window.gameTimer);
    if(window.supportInterval) clearInterval(window.supportInterval);
    
    if (window.appState && window.appState.selectedMode === 'mosaic') {
        window.MosaicGame.stop();
    }
    const scoreDisplay = document.getElementById('scoreDisplay');
    const wordCountDisplay = document.getElementById('wordCountDisplay');
    const finalScore = scoreDisplay ? scoreDisplay.textContent : "0";
    const finishedTranscript = window.rawTranscriptForCounting || "";
    const finalWordCount = wordCountDisplay ? parseInt(wordCountDisplay.textContent) || 0 : 0;
    let wpm = window.timeElapsed > 0 ? Math.round(finalWordCount / (window.timeElapsed / 60)) : 0;
    const stats = getCompletionStats(window.currentTheme, window.appState.selectedLevel);
    if(window.appState?.selectedMode==='mosaic'&&!window.psSupportPractice&&!window.appState?.formId){
        window.MosaicGallery?.record(window.currentTheme?.id||window.tempSelectedThemeId,finalWordCount);
    }

    let prevScore = "-", prevComp = "-", prevWords = "-", prevWpm = "-";
    try {
        const logs = JSON.parse(localStorage.getItem('picspeak_logs')) || [];
        const pastLogs = logs.filter(l => l.imageId === (window.currentTheme.id || 'unknown') && l.level === window.appState.selectedLevel);
        if(pastLogs.length > 0) {
            prevScore = pastLogs[0].score;
            prevComp = pastLogs[0].completion + "%";
            prevWords = pastLogs[0].words || pastLogs[0].wordCount || "-"; 
            prevWpm = pastLogs[0].wpm || "-";
        }
    } catch(e) {}

    if (typeof window.saveLearningLog === 'function') {
        window.saveLearningLog({ 
            date: new Date().toISOString(), 
            ...(window.appState.selectedMode==='mosaic'?{mode:'mosaic'}:{}),
            imageId: window.currentTheme.id || 'unknown', 
            level: window.appState.selectedLevel, 
            score: finalScore, 
            completion: stats.completionRate, 
            words: finalWordCount, 
            wpm: wpm 
        });
    }

    // ★ 修正箇所：次回のゲーム開始時にUIと変数がバグらないように完全に初期化（リセット）する
    window.isRecording = false; 
    window.rawTranscriptForCounting = ""; 
    const btnStartTurn = document.getElementById('btn-start-turn');
    const btnFinishTurn = document.getElementById('btn-finish-turn');
    if (btnStartTurn) { 
        btnStartTurn.classList.remove('hidden'); 
        btnStartTurn.classList.remove('animate-attention'); 
    }
    if (btnFinishTurn) { 
        btnFinishTurn.classList.add('hidden'); 
    }

    const rankingContainer = document.getElementById('ranking-container');
    if(rankingContainer) {
        let html = `
            <div class="flex flex-col lg:flex-row gap-4 md:gap-6 h-full w-full">
                
                <div class="w-full lg:w-1/3 flex flex-col gap-3 md:gap-4 shrink-0 lg:h-full lg:overflow-hidden">
                    <div class="bg-white rounded-3xl p-2 md:p-3 shadow-md border border-gray-100 flex items-center justify-center shrink-0">
                        <img src="${window.currentTheme.imageSrc}" class="w-full aspect-video object-cover rounded-2xl">
                    </div>
                    
                    <div class="grid grid-cols-2 gap-2 md:gap-3 shrink-0">
                        <div class="bg-white rounded-2xl p-3 md:p-4 flex flex-col items-center shadow-md border border-gray-100 relative">
                            <span class="text-gray-400 font-extrabold text-[10px] md:text-xs tracking-widest mb-0.5 md:mb-1 uppercase">Score</span>
                            <span class="text-2xl md:text-4xl font-black text-gray-900">${finalScore}</span>
                            <span class="text-[9px] md:text-[11px] text-gray-400 font-bold mt-1">前回: ${prevScore}</span>
                        </div>
                        <div class="bg-sns-gradient rounded-2xl p-3 md:p-4 flex flex-col items-center shadow-md text-white relative">
                            <span class="text-white/80 font-extrabold text-[10px] md:text-xs tracking-widest mb-0.5 md:mb-1 uppercase">Target Coverage</span>
                            <span class="text-2xl md:text-4xl font-black">${stats.completionRate}<span class="text-lg md:text-xl">%</span></span>
                            <span class="text-[9px] md:text-[11px] text-white/80 font-bold mt-1">前回: ${prevComp}</span>
                        </div>
                        <div class="bg-white rounded-2xl p-3 md:p-4 flex flex-col items-center shadow-md border border-gray-100 relative">
                            <span class="text-gray-400 font-extrabold text-[10px] md:text-xs tracking-widest mb-0.5 md:mb-1 uppercase">Words</span>
                            <span class="text-2xl md:text-4xl font-black text-gray-900">${finalWordCount}</span>
                            <span class="text-[9px] md:text-[11px] text-gray-400 font-bold mt-1">前回: ${prevWords}</span>
                        </div>
                        <div class="bg-white rounded-2xl p-3 md:p-4 flex flex-col items-center shadow-md border border-gray-100 relative">
                            <span class="text-gray-400 font-extrabold text-[10px] md:text-xs tracking-widest mb-0.5 md:mb-1 uppercase">WPM</span>
                            <span class="text-2xl md:text-4xl font-black text-gray-900">${wpm}</span>
                            <span class="text-[9px] md:text-[11px] text-gray-400 font-bold mt-1">前回: ${prevWpm}</span>
                        </div>
                    </div>
                    
                    <div class="bg-gray-50 rounded-2xl md:rounded-3xl p-4 md:p-5 border border-gray-200 flex flex-col shadow-inner min-h-[120px] lg:flex-1 shrink-0 relative">
                        <span class="text-gray-400 font-extrabold text-xs tracking-widest mb-2 block uppercase">Your Transcript</span>
                        <div class="text-base md:text-lg lg:text-xl font-medium text-gray-700 leading-relaxed line-clamp-3 md:line-clamp-4 lg:line-clamp-none flex-1 lg:overflow-y-auto">${window.highlightGlobalText(finishedTranscript) || "No words recorded."}</div>
                        <button onclick="window.openFullTranscript()" class="mt-2 text-xs md:text-sm font-black text-blue-500 hover:text-blue-600 transition-colors self-end flex items-center gap-1 lg:hidden">全て表示する <span class="text-lg">▶</span></button>
                    </div>
                </div>

                <div class="w-full lg:w-2/3 flex flex-col md:flex-row gap-4 lg:h-full lg:overflow-hidden">
                    <div class="flex-1 bg-white rounded-2xl md:rounded-3xl shadow-lg border border-gray-100 flex flex-col lg:overflow-hidden lg:h-full">
                        <div class="bg-gray-100 px-4 md:px-6 py-3 md:py-4 border-b border-gray-200 flex items-center justify-between shrink-0"><h3 class="text-base md:text-xl font-black text-gray-700 tracking-wider">💡 NEXT TARGETS</h3></div>
                        <div class="p-4 md:p-6 lg:overflow-y-auto flex-1">
                            <p class="text-xs text-gray-500 mb-4">目標表現との一致を示します。文法・論理性・発音の正確さまでは採点していません。主語＋動詞で伝え、理由や説明を加えてみましょう。</p>
                            ${window.createFeedbackSection('Words', stats.missedWords, 'word', false) || '<p class="text-gray-400 font-bold text-center py-4">全てクリア！</p>'}
                            ${window.createFeedbackSection('Chunks', stats.missedChunks, 'chunk', false) || '<p class="text-gray-400 font-bold text-center py-4">全てクリア！</p>'}
                            ${window.createFeedbackSection('Sentences', stats.missedSentences, 'sentence', false) || '<p class="text-gray-400 font-bold text-center py-4">全てクリア！</p>'}
                        </div>
                    </div>
                    <div class="flex-1 bg-white rounded-2xl md:rounded-3xl shadow-lg border border-gray-100 flex flex-col lg:overflow-hidden lg:h-full">
                        <div class="bg-blue-50 px-4 md:px-6 py-3 md:py-4 border-b border-blue-100 flex items-center justify-between shrink-0"><h3 class="text-base md:text-xl font-black text-blue-800 tracking-wider">✨ CLEARED</h3></div>
                        <div class="p-4 md:p-6 lg:overflow-y-auto flex-1">
                            ${window.createFeedbackSection('Words', stats.clearedWords, 'word', true) || '<p class="text-gray-400 font-bold text-center py-4">まだありません</p>'}
                            ${window.createFeedbackSection('Chunks', stats.clearedChunks, 'chunk', true) || '<p class="text-gray-400 font-bold text-center py-4">まだありません</p>'}
                            ${window.createFeedbackSection('Sentences', stats.clearedSentences, 'sentence', true) || '<p class="text-gray-400 font-bold text-center py-4">まだありません</p>'}
                        </div>
                    </div>
                </div>
            </div>
        `;
        rankingContainer.innerHTML = html;
    }
    if (typeof showView === 'function') showView(document.getElementById('view-result'));
};