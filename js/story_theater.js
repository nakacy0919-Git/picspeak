/* Story Theater: use original story data and existing speech/retelling engine. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const state=()=>window.storyState;
let scene=0,page=0,parts=[],tab='text',ja=false,auto=false,playing=false,generation=0,hints=false;
const clean=html=>{const d=document.createElement('div');d.innerHTML=html||'';return d.textContent.trim();};
const data=(index=scene)=>state().currentStory.scenes[index].levels[state().selectedLevel];
function splitText(text){
  const sentences=text.match(/[^.!?]+(?:[.!?]+|$)/g)||[text];
  const out=[];let chunk='';
  for(const raw of sentences){const s=raw.trim();if(!s)continue;if(chunk && (chunk+' '+s).length>170){out.push(chunk);chunk='';}chunk+=(chunk?' ':'')+s;}
  if(chunk)out.push(chunk);return out.length?out:[''];
}
function stop(){generation++;playing=false;if(window.speechSynthesis)speechSynthesis.cancel();$('theater-play').textContent='▶ 再生';}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function setPressed(id,value,label){const n=$(id);n.setAttribute('aria-pressed',String(value));n.textContent=label+' '+(value?'ON':'OFF')}
function strip(id,active,interactive){const root=$(id);root.replaceChildren();state().currentStory.scenes.forEach((s,i)=>{const n=el(interactive?'button':'div',undefined,'scene-thumb'+(i===active?' active':''));const image=el('img');image.src=window.picSpeakMediaUrl(s.imageSrc);image.alt='Scene '+(i+1);n.append(image,el('span','Scene '+(i+1)));if(interactive){n.type='button';n.setAttribute('aria-current',i===active?'step':'false');n.addEventListener('click',()=>{stop();load(i);if(auto)play()})}root.append(n)})}
function support(){const root=$('theater-support'),d=data();root.replaceChildren();root.scrollTop=0;document.querySelectorAll('[data-theater-tab]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.theaterTab===tab)));
 if(tab==='text'){root.append(el('p',clean(d.readingText)));if(ja&&d.readingJa)root.prepend(el('p',d.readingJa,'ja'));}
 else if(tab==='vocab'){for(const v of d.vocabulary||[]){const b=el('button',undefined,'vocab-item');b.type='button';b.append(el('b','🔊 '+v.word),el('span',v.meaning));b.addEventListener('click',()=>{stop();if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(v.word);u.lang='en-US';u.rate=Number($('theater-rate').value);if(window.bestEnglishVoice)u.voice=window.bestEnglishVoice;speechSynthesis.speak(u)});root.append(b)}if(!root.childElementCount)root.append(el('p','語彙データはありません。'));}
 else {for(const t of d.targets||[]){root.append(el('p',t.category+'：'+t.text));}if(!root.childElementCount)root.append(el('p','要点データはありません。'));}
}
function render(){
  const n=state().currentStory.scenes.length;
  $('theater-track').max=n;
  $('theater-track').value=scene+(page+1)/parts.length;
  $('theater-page').hidden=parts.length===1;
  $('theater-caption').scrollTop=0;
  $('theater-progress').textContent='Scene '+(scene+1)+' / '+n;$('theater-page').textContent=(page+1)+' / '+parts.length;$('theater-caption').textContent=parts[page];$('theater-prev').disabled=scene===0&&page===0;$('theater-next').disabled=scene===n-1&&page===parts.length-1;$('theater-status').textContent='';}
function load(i,p=0){scene=i;state().currentSceneIndex=i;parts=splitText(clean(data().readingText));page=Math.min(p,parts.length-1);$('theater-img').src=window.picSpeakMediaUrl(state().currentStory.scenes[i].imageSrc);$('theater-img').alt=state().currentStory.titleJa+' Scene '+(i+1);strip('theater-strip',scene,true);support();render()}
function move(dir){const next=page+dir;if(next>=0&&next<parts.length){page=next;render();return true}const i=scene+dir;if(i<0||i>=state().currentStory.scenes.length)return false;load(i);if(dir<0){page=parts.length-1;render()}return true}
function play(){stop();if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){$('theater-status').textContent='音声読み上げ非対応です。本文は読めます。';return}const token=generation;const u=new SpeechSynthesisUtterance(parts[page]);u.lang='en-US';u.rate=Number($('theater-rate').value);if(window.bestEnglishVoice)u.voice=window.bestEnglishVoice;playing=true;$('theater-play').textContent='■ 停止';u.onend=()=>{if(token!==generation)return;playing=false;$('theater-play').textContent='▶ 再生';if(auto&&move(1))play();else if(auto){auto=false;setPressed('theater-auto',false,'自動再生');$('theater-status').textContent='上映終了！ 音読練習へ進みましょう。';}};u.onerror=e=>{if(token!==generation)return;playing=false;$('theater-play').textContent='▶ 再生';$('theater-status').textContent='読み上げを再度お試しください。'};speechSynthesis.speak(u)}
function showPanel(show){
  $('view-theater').classList.toggle('panel-off',!show);
  setPressed('theater-panel',show,'サポート');
  if(!show && ja){ja=false;setPressed('theater-ja',false,'和訳');support()}
}
window.openStoryTheater=()=>{
  stop();tab='text';ja=false;auto=false;
  showPanel(false);
  setPressed('theater-ja',false,'和訳');
  setPressed('theater-auto',false,'自動再生');
  $('theater-title').textContent=state().currentStory.titleJa+' · '+window.levelMap[state().selectedLevel];
  showStoryView($('view-theater'));
  load(0);
};
function leave(){stop();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});window.retellAttempt=(window.retellAttempt||0)+1;window.retellAdvancing=false;clearInterval(window.retellingTimer);if(typeof resetSpeechSession==='function')resetSpeechSession();window.setMicState('idle');state().phase='select';showStoryView($('view-select'))}
$('theater-exit').onclick=leave;$('theater-play').onclick=()=>{
  if(!playing){play();return}
  stop();auto=false;setPressed('theater-auto',false,'自動再生');
};$('theater-replay').onclick=()=>{stop();load(scene);play()};$('theater-prev').onclick=()=>{stop();if(move(-1)&&auto)play()};$('theater-next').onclick=()=>{stop();if(move(1)&&auto)play()};
$('theater-auto').onclick=()=>{auto=!auto;setPressed('theater-auto',auto,'自動再生');if(auto&&!playing)play();else if(!auto)stop()};
$('theater-ja').onclick=()=>{
  ja=!ja;
  setPressed('theater-ja',ja,'和訳');
  if(ja){tab='text';showPanel(true)}
  support();
};
$('theater-panel').onclick=()=>showPanel($('view-theater').classList.contains('panel-off'));
$('theater-reading').onclick=()=>{
  stop();
  $('reading-rate').value=$('theater-rate').value;
  window.selectStoryMode('reading');
};
$('reading-exit').onclick=leave;
document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement;
  $('theater-full').setAttribute('aria-pressed',String(active));
  $('theater-full').title=active?'全画面を解除':'全画面';
});
$('theater-full').onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
    else $('theater-status').textContent='ブラウザの全画面表示をご利用ください。';
  } catch { $('theater-status').textContent='全画面表示に対応していません。' }
};
document.querySelectorAll('[data-theater-tab]').forEach(n=>n.onclick=()=>{
  tab=n.dataset.theaterTab;
  if(tab!=='text'){ja=false;setPressed('theater-ja',false,'和訳')}
  support();
});
function retellSupport(i){const root=$('retell-support');root.replaceChildren();root.hidden=!hints;if(!hints)return;const d=data(i);root.append(el('h4','Speaking Support'),el('p','First, … / Then, … / After that, … / Finally, …','cue'));for(const t of d.targets||[]){root.append(el('p',t.text));if(t.keywords?.length)root.append(el('p',t.keywords.slice(0,4).join(' · '),'cue'))}}
$('reading-back-theater').onclick=()=>window.selectStoryMode('theater');
const original=window.loadRetellingScene;
window.loadRetellingScene=function(i){original(i);strip('retell-strip',i,false);retellSupport(i);$('retelling-accuracy').textContent='—';$('retelling-word-count').textContent='0';$('retell-state').textContent='準備中 · 録音スタートで練習開始';$('retelling-timer-text').textContent=window.pssSettings.retellingTime+'s';$('retelling-timer-bar').style.transition='none';$('retelling-timer-bar').style.width='100%';const b=$('btn-next-retelling');b.textContent=i===state().currentStory.scenes.length-1?'終了して評価 ➔':'次の場面へ ➔'};
$('retell-hints').onclick=()=>{hints=!hints;setPressed('retell-hints',hints,'ヒント');retellSupport(state().currentSceneIndex)};
$('retell-retry').onclick=()=>{clearInterval(window.retellingTimer);window.setMicState('idle');$('retelling-recording-indicator').classList.add('hidden');$('retelling-finish-overlay').classList.remove('flex');hints=false;setPressed('retell-hints',false,'ヒント');window.selectStoryMode('retelling')};
$('retell-exit').onclick=()=>{if(window.micState==='listening'&&!confirm('練習を終了しますか？'))return;leave()};
const originalMode=window.selectStoryMode;
window.selectStoryMode=function(mode){if(mode==='retelling'){hints=false;setPressed('retell-hints',false,'ヒント');$('retelling-recording-indicator').classList.add('hidden');$('retelling-finish-overlay').classList.remove('flex')}if((mode==='reading'||mode==='retelling')&&!(window.SpeechRecognition||window.webkitSpeechRecognition)){alert('音声認識対応ブラウザ（Chrome等）で音読・Retellingをお試しください。');return;}originalMode(mode)};
window.handleSpeechFailure=()=>{clearInterval(window.retellingTimer);window.setMicState('idle');if(state().phase==='retelling'){const i=state().currentSceneIndex;state().retellingTranscripts[i]='';$('btn-next-retelling').classList.add('hidden');$('retelling-recording-indicator').classList.add('hidden');window.loadRetellingScene(i);$('retell-state').textContent='音声認識に失敗しました。マイクを確認して再試行してください。'}};
window.addEventListener('pagehide',()=>{stop();clearInterval(window.retellingTimer);if(typeof stopSpeech==='function')stopSpeech()});
})();
