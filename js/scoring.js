// js/scoring.js
// ==========================================
// スコアと4要素の達成度（各25%・レベル別例文目標）
// ==========================================

window.currentScore = 0;
window.foundWordsSet = new Set();
window.foundChunksSet = new Set();
window.foundSentencesSet = new Set();

window.STOP_WORDS = new Set([
    'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 
    'in', 'on', 'at', 'to', 'of', 'and', 'it', 'he', 'she', 'they', 
    'with', 'for', 'there', 'some'
]);

window.getAggregatedData = function(theme, level) {
    const data = { words: [], chunks: [], sentences: [] };
    if (!theme || !theme.scoringData) return data;

    const levelsToInclude = [];
    if (level === 'elementary') levelsToInclude.push('elementary');
    else if (level === 'junior_high') levelsToInclude.push('junior_high', 'elementary');
    else if (level === 'high_school') levelsToInclude.push('high_school', 'junior_high', 'elementary');

    levelsToInclude.forEach(lvl => {
        if (theme.scoringData[lvl]) {
            data.words.push(...(theme.scoringData[lvl].words || []));
            data.chunks.push(...(theme.scoringData[lvl].chunks || []));
            data.sentences.push(...(theme.scoringData[lvl].sentences || []));
        }
    });
    // De-duplicate inherited targets across school levels.
    for (const kind of ['words','chunks','sentences']) {
      const seen=new Set();
      data[kind]=data[kind].filter(item=>{
        const key=String(item?.text||'').trim().toLowerCase().replace(/\s+/g,' ');
        if(!key||seen.has(key))return false;
        seen.add(key);return true;
      });
    }
    return data;
};

// Target expression coverage; not pronunciation or grammar accuracy.
window.picSpeakTokens = text => String(text||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[^a-z0-9'\s]/g,' ').trim().split(/\s+/).map(t=>t.replace(/^'+|'+$/g,'')).filter(Boolean);
// ASR often writes numbers as digits and percentages as a symbol. Normalize
// only for target matching; retain the actual transcript and original word count.
window.picSpeakMatchTokens = function(text) {
  const units={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
  const tens={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
  const value=String(text||'').normalize('NFKC').toLowerCase()
    .replace(/\bper\s+cent\b/g,'percent').replace(/%/g,' percent ')
    .replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1')
    .replace(/(\d+)\.(\d+)/g,'$1decimal$2');
  const tokens=window.picSpeakTokens(value), out=[];
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    if(Object.prototype.hasOwnProperty.call(tens,t)){
      let n=tens[t];if(Object.prototype.hasOwnProperty.call(units,tokens[i+1])&&units[tokens[i+1]]>0&&units[tokens[i+1]]<10)n+=units[tokens[++i]];
      out.push(String(n));
    }else if(Object.prototype.hasOwnProperty.call(units,t))out.push(String(units[t]));
    else out.push(t);
  }
  return out;
};
window.picSpeakEscapeHTML = value => String(value??'').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
window.picSpeakWordEquivalent = function(expected, actual) {
  if(expected===actual)return true;
  if(actual===expected+"'s" || expected===actual+"'s")return true;
  const groups=[
    ['be','am','is','are','was','were','been','being'],['go','goes','went','gone','going'],
    ['make','makes','made','making'],['take','takes','took','taken','taking'],
    ['show','shows','showed','shown','showing'],['rise','rises','rose','risen','rising'],
    ['fall','falls','fell','fallen','falling'],['grow','grows','grew','grown','growing'],
    ['use','uses','used','using'],['have','has','had','having'],['do','does','did','done','doing'],
    ['child','children'],['person','people'],['man','men'],['woman','women'],
    ['foot','feet'],['tooth','teeth'],['mouse','mice'],['leaf','leaves'],
    ['see','sees','saw','seen','seeing'],['run','runs','ran','running'],
    ['get','gets','got','gotten','getting'],['give','gives','gave','given','giving'],
    ['write','writes','wrote','written','writing'],['eat','eats','ate','eaten','eating'],
    ['drink','drinks','drank','drunk','drinking'],['buy','buys','bought','buying']
  ];
  if(groups.some(g=>g.includes(expected)&&g.includes(actual)))return true;
  const forms=(base,other)=>{
    if(base.length<3)return false;
    const f=new Set([base+'s',base+'es',base+'ed',base+'ing']);
    if(base.endsWith('e')){f.add(base+'d');f.add(base.slice(0,-1)+'ing');}
    if(/[^aeiou]y$/.test(base)){f.add(base.slice(0,-1)+'ies');f.add(base.slice(0,-1)+'ied');}
    if(/[^aeiou][aeiou][bcdfgklmnprstz]$/.test(base)){f.add(base+base.slice(-1)+'ing');f.add(base+base.slice(-1)+'ed');}
    return f.has(other);
  };
  return forms(expected,actual)||forms(actual,expected);
};
// Phase 9D: transient memoization only within a synchronous scoring operation.
 // Never retain a student's transcript between calls/attempts or expose cached token arrays.
 let psMatchScope=null;
 function psWithMatchScope(fn){
   return function(...args){
     if(psMatchScope)return fn.apply(this,args);
     psMatchScope={raw:new Map(),normalized:new Map()};
     try{return fn.apply(this,args);}finally{psMatchScope=null;}
   };
 }
 function psMatchMemo(kind,text,compute){
   if(!psMatchScope||typeof text!=='string'||text.length>16384)return compute();
   const map=psMatchScope[kind];
   if(map.has(text))return map.get(text);
   const result=compute();
   if(map.size<512)map.set(text,result);
   return result;
 }
 // Check literal token boundaries before ASR normalization, which can merge
// adjacent number words (e.g. twenty five). Never use substring matching.
window.picSpeakMatchPhrase = function(target,transcript,allowInflections=false) {
  const contains=(a,b,inflect)=> {
    if(!a.length||a.length>b.length)return false;
    for(let i=0;i<=b.length-a.length;i++)
      if(a.every((w,j)=>inflect?window.picSpeakWordEquivalent(w,b[i+j]):w===b[i+j]))return true;
    return false;
  };
  const raw=text=>psMatchMemo('raw',text,()=>window.picSpeakTokens(String(text||'').normalize('NFKC')));
  if(!/[0-9%]/.test(String(target)) && contains(raw(target),raw(transcript),false))return true;
  const expand=text=>String(text||'').replace(/[‘’]/g,"'").replace(/\b(can't|won't|shan't|cannot)\b/gi,
    w=>({ "can't":"can not","won't":"will not","shan't":"shall not","cannot":"can not"})[w.toLowerCase()])
    .replace(/\b([a-z]+)n't\b/gi,'$1 not')
    .replace(/\b([a-z]+)'(re|ve|ll|m)\b/gi,(_,a,b)=>a+' '+({re:'are',ve:'have',ll:'will',m:'am'})[b.toLowerCase()]);
  const normalized=text=>psMatchMemo('normalized',text,()=>window.picSpeakMatchTokens(expand(text)));
  return contains(normalized(target),normalized(transcript),allowInflections);
};
window.picSpeakKeywordHits = function(transcript, keywords) {
  const unique=[...new Set((Array.isArray(keywords)?keywords:[]).map(k=>String(k).trim().toLowerCase()).filter(Boolean))];
  return unique.filter(k=>window.picSpeakMatchPhrase(k,transcript,true));
};
window.picSpeakAnswerRating = function(transcript,keywords,modelAnswers) {
  const said=window.picSpeakTokens(transcript);
  if(said.length<3)return 0;
  const hits=window.picSpeakKeywordHits(transcript,keywords);
  const exactModel=(Array.isArray(modelAnswers)?modelAnswers:[]).some(m=>window.picSpeakTokens(m).join(' ')===said.join(' '));
  if(said.length>=4&&(exactModel||hits.length>=2))return 2;
  return hits.length>=1?1:0;
};
window.picSpeakOrderedWordAccuracy = function(expected,transcript) {
  const a=window.picSpeakTokens(expected),b=window.picSpeakTokens(transcript);
  if(!a.length)return 0;
  const prev=new Uint16Array(b.length+1);
  for(let i=1;i<=a.length;i++){let diag=0;for(let j=1;j<=b.length;j++){const old=prev[j];prev[j]=a[i-1]===b[j-1]?diag+1:Math.max(prev[j],prev[j-1]);diag=old;}}
  return Math.round(prev[b.length]*100/a.length);
};
// Feedback practice: ordered recall and precision prevent unrelated extra
// speech from inflating the match. This is word-level ASR agreement,
// not phoneme-level pronunciation scoring.
window.picSpeakPracticeMatchRate = function(target, transcript) {
  const expected=window.picSpeakTokens(target);
  const spoken=window.picSpeakTokens(transcript);
  if (!expected.length || !spoken.length) return 0;
  const recall=window.picSpeakOrderedWordAccuracy(target,transcript);
  const matched=Math.round(recall*expected.length/100);
  const precision=Math.round(matched*100/spoken.length);
  return Math.max(0,Math.min(100,recall,precision));
};

window.flexibleMatch = function(target,spokenWordsArray,itemType) {
  const transcript=Array.isArray(spokenWordsArray)?spokenWordsArray.join(' '):spokenWordsArray;
  return window.picSpeakMatchPhrase(target,transcript,itemType==='word' ||
      (itemType==='chunk' && window.picSpeakTokens(target).length===1));
};

window.calculateScore = function(transcript, theme, selectedLevel) {
    if (!transcript || !theme || !theme.scoringData) return null;

    if (window.appState && window.appState.selectedMode === 'ngword' && typeof window.ngWordGame !== 'undefined') {
        if (window.ngWordGame.checkNgWord(transcript)) {
            return null; 
        }
    }

    // Use identical token normalization for the target and confirmed speech.
    // Stripping apostrophes only on the speech side caused false negatives.
    const spokenWordsArray = transcript;
    const targetData = window.getAggregatedData(theme, selectedLevel);

    let newWords = [];
    let newChunks = [];
    let newSentences = [];
    let pointsToAdd = 0;

    targetData.words.forEach(wordObj => {
        if (!window.foundWordsSet.has(wordObj.text) && window.flexibleMatch(wordObj.text, spokenWordsArray, 'word')) {
            window.foundWordsSet.add(wordObj.text);
            newWords.push(wordObj.text);
            pointsToAdd += (wordObj.points || 10);
        }
    });

    targetData.chunks.forEach(chunkObj => {
        if (!window.foundChunksSet.has(chunkObj.text) && window.flexibleMatch(chunkObj.text, spokenWordsArray, 'chunk')) {
            window.foundChunksSet.add(chunkObj.text);
            newChunks.push(chunkObj.text);
            pointsToAdd += (chunkObj.points || 50);
        }
    });

    targetData.sentences.forEach(sentenceObj => {
        if (!window.foundSentencesSet.has(sentenceObj.text) && window.flexibleMatch(sentenceObj.text, spokenWordsArray, 'sentence')) {
            window.foundSentencesSet.add(sentenceObj.text);
            newSentences.push(sentenceObj);
            pointsToAdd += (sentenceObj.points || 200);
        }
    });

    const newHitsCount = newWords.length + newChunks.length + newSentences.length;
    if (newHitsCount > 0) {
        const chunkCombo = window.foundChunksSet.size * 0.2;
        const sentenceCombo = window.foundSentencesSet.size * 0.5;
        const totalMultiplier = 1.0 + chunkCombo + sentenceCombo;
        const finalPoints = Math.floor(pointsToAdd * totalMultiplier);
        window.currentScore += finalPoints;

        return {
            score: window.currentScore, addedPoints: finalPoints, multiplier: totalMultiplier.toFixed(1),
            newWords, allFoundWords: Array.from(window.foundWordsSet), allFoundChunks: Array.from(window.foundChunksSet),
            allFoundSentences: Array.from(window.foundSentencesSet), isPerfect: newSentences.length > 0 
        };
    }
    return null; 
};

window.resetScore = function() {
    window.currentScore = 0; 
    window.foundWordsSet.clear(); 
    window.foundChunksSet.clear(); 
    window.foundSentencesSet.clear();
};

window.getCompletionStats = function(theme, selectedLevel, overrideFoundSets = null) {
    const targetData = window.getAggregatedData(theme, selectedLevel);
    const scoredWords = overrideFoundSets?.words || window.foundWordsSet;
    const scoredChunks = overrideFoundSets?.chunks || window.foundChunksSet;
    const scoredSentences = overrideFoundSets?.sentences || window.foundSentencesSet;
    
    const CATEGORY_ALIASES={
      object:'object',person:'object',animal:'object',food:'object',clothing:'object',material:'object',
      attribute:'attribute',description:'attribute',emotion:'attribute',state:'attribute',color:'attribute',weather:'attribute',
      detail:'detail',location:'detail',place:'detail',background:'detail',event:'detail',time:'detail',number:'detail',
      gist:'gist',inference:'gist',action:'gist',concept:'gist',reason:'gist',purpose:'gist'
    };
    const normalizedCategory=(item,kind)=>CATEGORY_ALIASES[String(item.category||item.type||'').trim().toLowerCase()]
      || ({words:'object',chunks:'detail',sentences:'gist'}[kind]||'gist');

    const categoryStats = {
        "object": { label: "Object (物体・人物)", earned: 0, max: 0, cleared: [], missed: [] },
        "attribute": { label: "Attribute (属性・状態)", earned: 0, max: 0, cleared: [], missed: [] },
        "detail": { label: "Detail (詳細・背景)", earned: 0, max: 0, cleared: [], missed: [] },
        "gist": { label: "Gist (要点・推測)", earned: 0, max: 0, cleared: [], missed: [] },
        "other": { label: "Others (その他)", earned: 0, max: 0, cleared: [], missed: [] }
    };

    const processItems = (items, foundSet, fallbackPoints, kind) => {
        items.forEach(item => {
            const pts = item.points || fallbackPoints;
            const rawCategory=normalizedCategory(item,kind);

            const categories = new Set([rawCategory,...(item.coverageCategories || [])]);
            for (const category of categories) {
                if (!categoryStats[category]) continue;
                categoryStats[category].max += pts;
                if (foundSet.has(item.text)) {
                    categoryStats[category].earned += pts;
                    categoryStats[category].cleared.push({...item,targetKind:kind});
                } else {
                    categoryStats[category].missed.push({...item,targetKind:kind});
                }
            }
        });
    };

    // 理論上のポイントは 単語10pt、チャンク20pt、文章40pt をベースとする
    processItems(targetData.words, scoredWords, 10, 'words');
    processItems(targetData.chunks, scoredChunks, 20, 'chunks');
    processItems(targetData.sentences, scoredSentences, 40, 'sentences');

    // Sentence goals use the chosen level; familiar vocabulary from earlier
    // levels can still communicate an object, attribute, or background.
    const levelData = theme?.scoringData?.[selectedLevel] || {};
    const evidence = {object:0,attribute:0,detail:0,gist:0};
    const models = levelData.sentences || [];
    const matchedModels = models.filter(s => scoredSentences.has(s.text));
    for (const sentence of matchedModels) {
        for (const category of sentence.coverageCategories || []) {
            if (category in evidence) evidence[category] = 1;
        }
    }
    for (const kind of ['words','chunks','sentences']) {
        const found = {words:scoredWords,chunks:scoredChunks,sentences:scoredSentences}[kind];
        for (const item of targetData[kind] || []) {
            const category = normalizedCategory(item,kind);
            // A complete model sentence also demonstrates the target concepts
            // it contains. The sentence goal below keeps isolated vocabulary
            // from earning full achievement.
            const inSentence = matchedModels.some(s =>
                window.flexibleMatch(item.text,s.text,kind === 'words' ? 'word' : 'chunk'));
            const strength = inSentence || found.has(item.text) ? 1 : 0;
            evidence[category] = Math.min(1,evidence[category] + strength);
        }
    }
    // Three distinct level-appropriate sentences are enough; repeating a
    // sentence cannot fill the goal. Shorter datasets use all available models.
    const requiredSentences = Math.min(3,new Set(models.map(s => s.text)).size);
    const sentenceProgress = requiredSentences > 0
        ? Math.min(1,new Set(matchedModels.map(s => s.text)).size / requiredSentences) : 0;
    let completionRate = 0;
    for (const key of Object.keys(evidence)) {
        const rate = Math.min(evidence[key],0.7 + 0.3 * sentenceProgress);
        categoryStats[key].matchRate = Math.round(rate * 100);
        categoryStats[key].goalEvidence = evidence[key];
        completionRate += rate * 25;
    }
    // Keep all four elements mandatory, even if the source lacks one.
    completionRate = Math.min(100,Math.floor(completionRate + 1e-8));

    return {
        completionRate,
        missedWords: targetData.words.filter(w => !scoredWords.has(w.text)),
        missedChunks: targetData.chunks.filter(c => !scoredChunks.has(c.text)),
        missedSentences: targetData.sentences.filter(s => !scoredSentences.has(s.text)),
        clearedWords: targetData.words.filter(w => scoredWords.has(w.text)),
        clearedChunks: targetData.chunks.filter(c => scoredChunks.has(c.text)),
        clearedSentences: targetData.sentences.filter(s => scoredSentences.has(s.text)),
        categories: categoryStats 
    };
};

// Pure, non-mutating Snapshot preview. The 4-category coverage and points use
// precisely the same source targets and matching logic as the final scoring.
// Interim ASR text may be previewed, but it must NOT enter found* sets.
window.getSnapshotScorePreview = function(transcript, theme, level) {
    const spoken = String(transcript || '');
    const data = window.getAggregatedData(theme, level);
    const sets = {words:new Set(),chunks:new Set(),sentences:new Set()};
    const pointDefaults = {words:10,chunks:50,sentences:200};
    let points = 0;
    for (const kind of ['words','chunks','sentences']) {
        const itemType = kind === 'words' ? 'word' : kind === 'chunks' ? 'chunk' : 'sentence';
        for (const item of data[kind]) {
            if (!item?.text || !window.flexibleMatch(item.text,spoken,itemType)) continue;
            sets[kind].add(item.text);
            points += item.points || pointDefaults[kind];
        }
    }
    const multiplier = 1 + sets.chunks.size * 0.2 + sets.sentences.size * 0.5;
    const score = Math.floor(points * multiplier);
    const stats = window.getCompletionStats(theme,level,sets);
    const rubric=window.snapshotRubric(spoken,theme,level,stats,sets);
    stats.completionRate=rubric.completionRate; stats.rubric=rubric;
    return {score,completionRate:stats.completionRate,stats,sets,rubric};
};

// Final result is independent of mutable live scoring and DOM state.
window.getSnapshotFinalResult = function(transcript, theme, level, seconds) {
    const verified = String(transcript ?? '').trim();
    const result = window.getSnapshotScorePreview(verified, theme, level);
    const words = window.picSpeakTokens(verified).length;
    const duration = Math.max(1, Number(seconds) || 30);
    return { ...result, transcript: verified, words, seconds: duration,
        wpm: Math.round(words * 60 / duration), level, themeId: String(theme?.id || '') };
};

// Snapshot rubric v2: separate content coverage from language evidence.
// It is a transparent transcript-based rubric, not an AI grammar/factuality judge.
window.snapshotRubric = function(transcript,theme,level,stats,sets) {
 const data=window.getAggregatedData(theme,level);
 const models=(theme?.scoringData?.[level]?.sentences||[]).slice(0,4);
 const reference=models.map(x=>x.text).join(' ');
 const targetCount=(kind,text)=>data[kind].filter(x=>window.flexibleMatch(x.text,text,kind==='words'?'word':'chunk')).length;
 const quota=(kind)=>Math.max(1,targetCount(kind,reference));
 const ratio=(n,d)=>Math.min(1,n/Math.max(1,d));
 const content={};
 for(const key of ['object','attribute','detail','gist']){
  const c=stats.categories[key];
  const unique=items=>new Set(items.map(x=>window.picSpeakMatchTokens(x.text).join(' '))).size;
  const baseline=unique([...c.cleared,...c.missed].filter(x=>window.flexibleMatch(x.text,reference,x.targetKind==='words'?'word':x.targetKind==='chunks'?'chunk':'sentence')));
  content[key]=Math.round(10*ratio(unique(c.cleared),Math.min(3,Math.max(1,baseline))));
  c.matchRate=content[key]*10;
 }
 const relevant=new Set();
 for(const k of ['words','chunks','sentences'])for(const text of sets[k])for(const token of window.picSpeakMatchTokens(text))if(!window.STOP_WORDS.has(token))relevant.add(token);
 const refRelevant=new Set();
 for(const k of ['words','chunks','sentences'])for(const x of data[k])if(window.flexibleMatch(x.text,reference,k==='words'?'word':k==='chunks'?'chunk':'sentence'))for(const token of window.picSpeakMatchTokens(x.text))if(!window.STOP_WORDS.has(token))refRelevant.add(token);
 // Alternate utterances earn construction credit only with sentence-like,
 // distinct, target-anchored clauses; never claim grammatical correctness.
 const exact=models.filter(x=>sets.sentences.has(x.text)).length;
 const matchedAll=data.sentences.filter(x=>sets.sentences.has(x.text));
 const clauses=String(transcript||'').split(/[.!?;\n]+/).filter(Boolean);
 const novel=new Set();
 const verbs=/\b(?:am|is|are|was|were|has|have|had|can|could|will|would|shows?|illustrates?|depicts?|represents?|accounts?|travel(?:s|ed)?|go(?:es)?|walk(?:s|ed)?|runs?|stands?|sits?|looks?|contains?|includes?|uses?|makes?|takes?|produces?|increases?|decreases?|rises?|falls?|flows?|moves?|works?|plays?|holds?|wears?|eats?|drinks?)\b/i;
 for(const clause of clauses){
  const tokens=window.picSpeakTokens(clause);
  if(tokens.length<(level==='elementary'?4:level==='junior_high'?5:7)||!verbs.test(clause))continue;
  if(matchedAll.some(x=>window.flexibleMatch(x.text,clause,'sentence')))continue;
  const hits=data.words.filter(x=>window.flexibleMatch(x.text,clause,'word'));
  if(hits.length<2||!data.chunks.some(x=>window.picSpeakTokens(x.text).length>1&&window.flexibleMatch(x.text,clause,'chunk')))continue;
  if(/\b(?:not|never|no)\b/i.test(clause))continue;
  novel.add(hits.map(x=>x.text.toLowerCase()).sort().join('|'));
 }
 const sentenceQuota=Math.max(1,Math.min(3,models.length));
 const language={
  vocabulary:Math.round(15*ratio(sets.words.size,quota('words'))),
  chunks:Math.round(15*ratio(sets.chunks.size,quota('chunks'))),
  sentences:Math.round(20*ratio(Math.min(sentenceQuota,exact+Math.max(0,matchedAll.length-exact)*0.5+novel.size*0.75),sentenceQuota)),
  diversity:Math.round(10*ratio(relevant.size,Math.max(1,refRelevant.size)))
 };
 // Fully matched level reference always demonstrates the registered learning goals.
 if(models.length&&models.every(x=>sets.sentences.has(x.text))){
  for(const key of Object.keys(content)){content[key]=10;stats.categories[key].matchRate=100;}
  Object.assign(language,{vocabulary:15,chunks:15,sentences:20,diversity:10});
 }
 const completionRate=Object.values(content).reduce((a,b)=>a+b,0)+Object.values(language).reduce((a,b)=>a+b,0);
 return {version:'snapshot-v2',content,language,completionRate};
};
window.getSnapshotModels=function(theme,level){
 const items=theme?.scoringData?.[level]?.sentences||[];
 const base=items.slice(0,4);
 if(!base.length)return [];
 const variants=[base, [...base.slice(1),base[0]], [...base].reverse()];
 // Prefer genuinely different sets if more registered sentences are available.
 if(items.length>base.length)variants.unshift([...base.slice(0,-1),items[base.length]]);
 return [...new Map(variants.map(list=>{const text=list.map(x=>x.text).join(' ');return [text,{text,ja:list.map(x=>x.ja||'').join(' '),score:window.getSnapshotScorePreview(text,theme,level).completionRate}];})).values()].filter(x=>x.score===100).slice(0,3);
};

// Wrap only synchronous scoring entry points; nested calls share the same temporary scope.
for(const name of ['calculateScore','getCompletionStats','getSnapshotScorePreview','snapshotRubric','getSnapshotModels','picSpeakKeywordHits']){
 window[name]=psWithMatchScope(window[name]);
}
