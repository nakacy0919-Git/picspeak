// js/story_scoring.js
// ==========================================
// PSS専用 採点・判定・リザルト生成エンジン (アカデミック 5W1H/Story Grammar 評価版)
// ==========================================

// Keyword/phrase coverage, not an automated grammar or logical-coherence assessment.
window.picSpeakStoryMatchTarget = function(target, transcript) {
    if (!target || !window.picSpeakTokens) return false;
    const spoken = window.picSpeakTokens(transcript);
    if (!spoken.length) return false;
    const phraseFound = phrase => window.picSpeakMatchPhrase(phrase,transcript,true);
    if (Array.isArray(target.keywords) && target.keywords.length) {
        return target.keywords.some(phraseFound);
    }
    const words = window.picSpeakTokens(target.text||'').filter(w=>w.length>2 && !window.STOP_WORDS.has(w));
    return words.length>0 && words.filter(w=>spoken.includes(w)).length>=Math.min(words.length,2);
};

function handleStorySpeechResult(finalText, interimText) {
    const idx = window.storyState.currentSceneIndex;
    const level = window.storyState.selectedLevel;
    if(!window.storyState.currentStory) return;
    const levelData = window.storyState.currentStory.scenes[idx].levels[level];

    // --- Retelling処理 (リアルタイム色付け & Accuracy/Score計算) ---
    if (window.storyState.phase === 'retelling') {
        if (finalText.trim().length > 0) window.storyState.retellingTranscripts[idx] += finalText + " ";
        const currentTempText = window.storyState.retellingTranscripts[idx] + interimText;
        
        let allText = "";
        for(let i=0; i<=idx; i++){ 
            if(window.storyState.retellingTranscripts[i]) allText += window.storyState.retellingTranscripts[i] + " "; 
        }
        allText += interimText;

        let targetWords = [];
        let sceneTargets = 0;
        let sceneCleared = 0;
        const spokenSetRaw = new Set(window.picSpeakTokens(currentTempText));

        if(levelData.targets) {
            levelData.targets.forEach(t => {
                sceneTargets++;
                let isMatch = false;
                
                if(t.keywords && t.keywords.length > 0) {
                    t.keywords.forEach(kw => {
                        const words = kw.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/);
                        targetWords = targetWords.concat(words);
                    });
                    isMatch = window.picSpeakStoryMatchTarget(t, currentTempText);
                } else if (t.text) {
                    // ★フォールバック: keywordsが設定されていなくても判定できるようにする
                    const textWords = t.text.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/).filter(w=> w.length > 2);
                    targetWords = targetWords.concat(textWords);
                    isMatch = window.picSpeakStoryMatchTarget(t, currentTempText);
                }
                
                if (isMatch) sceneCleared++;
            });
        }

        // ★ 追加：リアルタイムの Accuracy と Score のUI更新
        let acc = sceneTargets === 0 ? 0 : Math.floor((sceneCleared / sceneTargets) * 100);
        
        const accEl = document.getElementById('retelling-accuracy');
        if(accEl) accEl.textContent = `${acc}%`;
        const countEl=document.getElementById('retelling-word-count');if(countEl)countEl.textContent=String(window.picSpeakTokens(currentTempText).length);
        
        const scoreEl = document.getElementById('retelling-score');
        if(scoreEl) scoreEl.textContent = Math.floor(acc * 2.0); // スコアの計算例

        const targetSet = new Set(targetWords);
        
        const htmlText = allText.split(/\s+/).map(w => {
            const cleanW = w.toLowerCase().replace(/[.,!?]/g, '');
            if(cleanW && targetSet.has(cleanW)) {
                if(!window.perfectedSentences.has(cleanW)) { 
                    if(typeof playSyntheticSound === 'function') playSyntheticSound('match'); 
                    window.perfectedSentences.add(cleanW);
                }
                return `<span class="text-green-500 font-black">${w.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}</span>`;
            }
            return w.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        }).join(" ");

        const box = document.getElementById('retelling-transcript-box');
        if(box) { box.innerHTML = htmlText; box.scrollTop = box.scrollHeight; }
        return;
    }

    // --- Reading処理 (Perfect判定とAccuracy計算) ---
    if (window.storyState.phase === 'reading') {
        if (finalText.trim().length > 0) window.storyState.readingTranscripts[idx] += finalText + " ";
        const currentTempText = window.storyState.readingTranscripts[idx] + interimText;
        
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = levelData.readingText;
        const targetText = tempDiv.textContent || tempDiv.innerText || "";
        
        const targetSentences = targetText.match(/[^.!?]+[.!?]+/g) || [targetText];
        const spokenRaw = currentTempText.toLowerCase().replace(/[.,!?]/g, '');
        
        targetSentences.forEach((sentence, sIdx) => {
            if (window.perfectedSentences.has(sIdx)) return;
            const sClean = sentence.toLowerCase().replace(/[.,!?]/g, '').trim();
            if (sClean.length > 5 && spokenRaw.includes(sClean)) {
                window.perfectedSentences.add(sIdx);
                if(typeof playSyntheticSound === 'function') playSyntheticSound('perfect');
                const anim = document.getElementById('perfect-animation');
                if (anim && window.pssSettings && window.pssSettings.effectsOn) {
                    anim.classList.remove('hidden'); anim.classList.add('flex', 'animate-pop');
                    setTimeout(() => { anim.classList.remove('flex', 'animate-pop'); anim.classList.add('hidden'); }, 1500);
                }
            }
        });

        const sWords=currentTempText.split(/\s+/);
        const acc=window.picSpeakOrderedWordAccuracy(targetText,currentTempText);

        const accEl = document.getElementById('reading-accuracy');
        if(accEl) accEl.textContent = `${acc}%`;

        // ★ 追加：ReadingのリアルタイムScoreのUI更新
        const scoreEl = document.getElementById('reading-score');
        if(scoreEl) scoreEl.textContent = Math.floor(acc * 1.5);

        const tSetForMatch = new Set(window.picSpeakTokens(targetText));
        const htmlTranscript = sWords.map(w => {
            const cleanW = w.replace(/[.,!?]/g, '').toLowerCase();
            const safe = window.picSpeakEscapeHTML(w);
            return (cleanW && !tSetForMatch.has(cleanW)) ? `<span class="text-purple-600 font-black underline decoration-purple-300" title="本文にない単語">${safe}</span>` : safe;
        }).join(" ");
        
        const transBox = document.getElementById('reading-transcript');
        if(transBox) transBox.innerHTML = htmlTranscript || "聞き取っています...";
    }
}

// ==========================================
// ★ Retelling完了時の アカデミック・シーン別リザルト生成
// ==========================================
function finishStoryRetelling() {
    window.isRecording = false; window.micState = 'idle'; if (typeof stopSpeech === 'function') stopSpeech();
    
    const level = window.storyState.selectedLevel;
    let totalTargetCount = 0;
    let totalClearedCount = 0;
    let totalWordsSpoken = 0;
    
    let scenesHtml = "";

    // シーンごとのループ処理
    window.storyState.currentStory.scenes.forEach((scene, i) => {
        const levelData = scene.levels ? scene.levels[level] : scene;
        const transcript = window.storyState.retellingTranscripts[i] ? window.storyState.retellingTranscripts[i].trim() : "";
        const spokenWordsRaw = transcript.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/);
        const spokenSet = new Set(spokenWordsRaw); // ユーザーが喋った単語セット
        
        totalWordsSpoken += spokenWordsRaw.filter(w=>w).length;
        
        let sceneTargets = 0;
        let sceneCleared = 0;
        let targetHtmlList = "";

        if(levelData.targets) {
            levelData.targets.forEach(t => {
                sceneTargets++;
                totalTargetCount++;
                
                let isMatch = false;
                if(t.keywords && t.keywords.length > 0) {
                    isMatch = window.picSpeakStoryMatchTarget(t, transcript);
                } else if (t.text) {
                    // ★フォールバック処理
                    const textWords = t.text.toLowerCase().replace(/[.,!?]/g, '').split(/\s+/).filter(w=> w.length > 2);
                    isMatch = window.picSpeakStoryMatchTarget(t, transcript);
                }
                
                // カテゴリーラベルの装飾
                let catColor = "bg-gray-100 text-gray-600";
                if(t.category) {
                    if(t.category.includes("Who") || t.category.includes("Subject")) catColor = "bg-blue-100 text-blue-700";
                    if(t.category.includes("What") || t.category.includes("Action")) catColor = "bg-orange-100 text-orange-700";
                    if(t.category.includes("Where") || t.category.includes("Context")) catColor = "bg-purple-100 text-purple-700";
                    if(t.category.includes("Result")) catColor = "bg-pink-100 text-pink-700";
                }

                if (isMatch) {
                    sceneCleared++;
                    totalClearedCount++;
                    targetHtmlList += `
                        <div class="flex items-start gap-2 mb-2 bg-green-50 p-2 rounded-lg border border-green-100">
                            <span class="text-[10px] font-black ${catColor} px-2 py-0.5 rounded shadow-sm shrink-0 mt-0.5">${t.category || 'Target'}</span>
                            <span class="text-sm font-bold text-gray-800 flex-1">${t.text}</span>
                            <span class="text-green-500 font-black text-lg shrink-0">✅</span>
                        </div>
                    `;
                } else {
                    targetHtmlList += `
                        <div class="flex items-start gap-2 mb-2 bg-red-50 p-2 rounded-lg border border-red-100 opacity-80">
                            <span class="text-[10px] font-black ${catColor} px-2 py-0.5 rounded shadow-sm shrink-0 mt-0.5">${t.category || 'Target'}</span>
                            <span class="text-sm font-bold text-gray-500 flex-1 line-through decoration-gray-400">${t.text}</span>
                            <span class="text-red-400 font-black text-lg shrink-0">❌</span>
                        </div>
                    `;
                }
            });
        }
        
        const sceneMatchRate = sceneTargets === 0 ? 0 : Math.floor((sceneCleared / sceneTargets) * 100);

        // シーンごとの結果カード
        scenesHtml += `
            <div class="bg-white rounded-3xl p-5 shadow-sm border border-gray-200 mb-5 relative overflow-hidden">
                <div class="absolute top-0 left-0 w-1.5 h-full ${sceneMatchRate >= 80 ? 'bg-green-400' : sceneMatchRate >= 50 ? 'bg-yellow-400' : 'bg-pink-400'}"></div>
                
                <div class="flex justify-between items-center mb-3 pb-3 border-b border-gray-100">
                    <h4 class="font-black text-gray-800 text-xl pl-2">Scene ${i + 1}</h4>
                    <div class="flex flex-col items-end">
                        <span class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Story Key Points</span>
                        <span class="font-black ${sceneMatchRate >= 80 ? 'text-green-500' : sceneMatchRate >= 50 ? 'text-yellow-500' : 'text-pink-500'} text-2xl leading-none">${sceneMatchRate}%</span>
                    </div>
                </div>
                
                <div class="mb-4">
                    <span class="text-xs font-black text-gray-400 uppercase tracking-widest mb-1 block">Your Speech</span>
                    <div class="text-base text-gray-600 font-medium leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-100 italic">"${window.picSpeakEscapeHTML(transcript || 'No speech recorded.')}"</div>
                </div>
                
                <div>
                    <span class="text-xs font-black text-gray-400 uppercase tracking-widest mb-2 block">Information Transfer (情報伝達)</span>
                    <div class="flex flex-col">${targetHtmlList || '<span class="text-sm text-gray-400 font-bold">No structural targets defined.</span>'}</div>
                </div>
            </div>
        `;
    });

    const completionRate = totalTargetCount === 0 ? 0 : Math.floor((totalClearedCount / totalTargetCount) * 100);
    
    // pssSettings が存在しない場合のエラー回避
    const retryTime = (window.pssSettings && window.pssSettings.retellingTime) ? window.pssSettings.retellingTime : 30;
    const estimatedWordsPerMinute = Math.round(totalWordsSpoken / ((retryTime * window.storyState.currentStory.scenes.length) / 60)); 

    const container = document.getElementById('story-ranking-container');
    if (container) {
        let html = `
            <div class="flex flex-col lg:flex-row gap-4 md:gap-6 h-full w-full max-w-6xl mx-auto">
                <div class="w-full lg:w-1/3 flex flex-col gap-4 shrink-0 pb-4 lg:pb-0">
                    <div class="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-6 flex flex-col items-center shadow-lg text-white relative overflow-hidden">
                        <div class="absolute -right-4 -top-4 opacity-10 text-9xl">📊</div>
                        <span class="text-white/80 font-extrabold text-xs tracking-widest mb-2 uppercase">Story Key-Point Coverage</span>
                        <span class="text-7xl font-black">${completionRate}<span class="text-3xl">%</span></span>
                        <p class="text-sm font-medium text-white/90 mt-4 text-center">キーワード・目標表現のカバー率です。文法・内容の正しさ・論理的なつながりは先生と確認しましょう。</p>
                    </div>
                    <div class="flex gap-4">
                        <div class="bg-white rounded-3xl p-5 flex flex-col items-center shadow-sm border border-gray-200 flex-1">
                            <span class="text-gray-400 font-extrabold text-[10px] tracking-widest mb-1 uppercase">Total Words</span>
                            <span class="text-4xl font-black text-gray-800">${totalWordsSpoken}</span>
                        </div>
                        <div class="bg-white rounded-3xl p-5 flex flex-col items-center shadow-sm border border-gray-200 flex-1">
                            <span class="text-gray-400 font-extrabold text-[10px] tracking-widest mb-1 uppercase">Words/min (Time Limit)</span>
                            <span class="text-4xl font-black text-gray-800">${estimatedWordsPerMinute}</span>
                        </div>
                    </div>
                </div>

                <div class="w-full lg:w-2/3 flex flex-col lg:h-full lg:overflow-y-auto pb-20">
                    <h3 class="text-sm font-black text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full bg-blue-500 inline-block"></span>
                        Scene-by-Scene Analysis
                    </h3>
                    ${scenesHtml}
                </div>
            </div>
        `;
        container.innerHTML = html;
    }

    if(typeof showStoryView === 'function') {
        showStoryView(document.getElementById('view-result-story'));
    }
}