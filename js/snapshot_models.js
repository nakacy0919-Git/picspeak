(function(){
 'use strict';
 const levels={elementary:'小学生',junior_high:'中高生',high_school:'上級編'};
 let panel,level,index=0,models=[],theme,rec=null,phase='ready',prefix='',confirmed='',hypothesis='',timer=null,focusBefore;
 const esc=v=>window.picSpeakEscapeHTML(v);
 const active=()=>phase==='live'||phase==='stopping';
 const q=s=>panel?.querySelector(s);
 function release(){clearTimeout(timer);timer=null;const old=rec;rec=null;if(old){old.onresult=old.onend=old.onerror=null;try{old.abort();}catch{}}}
 function reset(){release();window.speechSynthesis?.cancel();phase='ready';prefix=confirmed=hypothesis='';}
 function close(){reset();panel?.remove();panel=null;focusBefore?.focus?.();focusBefore=null;}
 // Ordered word alignment mirrors reading accuracy while preserving ASR text.
 function highlightTranscript(target,spoken){
  const norm=s=>String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/^'+|'+$/g,'');
  const parts=String(spoken).split(/([a-z0-9]+(?:['’‘][a-z0-9]+)*)/gi), tokens=[], positions=[];
  for(let i=0;i<parts.length;i++){const t=norm(parts[i]);if(i%2&&t){tokens.push(t);positions.push(i);}}
  const refs=(String(target).match(/[a-z0-9]+(?:['’‘][a-z0-9]+)*/gi)||[]).map(norm).filter(Boolean);
  const n=refs.length,m=tokens.length,dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=refs[i-1]===tokens[j-1]?dp[i-1][j-1]+1:Math.max(dp[i-1][j],dp[i][j-1]);
  const hits=new Set();let i=n,j=m;
  while(i&&j){if(refs[i-1]===tokens[j-1]){hits.add(positions[j-1]);i--;j--;}else if(dp[i-1][j]>=dp[i][j-1])i--;else j--;}
  return parts.map((p,k)=>k%2&&norm(p)?'<span class="ps-model-word '+(hits.has(k)?'is-match':'is-unmatched')+'">'+esc(p)+'</span>':esc(p)).join('');
 }
 window.picSpeakModelHighlight=highlightTranscript;
 function renderReading(message){
  if(!panel)return;
  const transcript=phase==='final'?confirmed:hypothesis||confirmed;
  const rate=transcript?window.picSpeakPracticeMatchRate(models[index]?.text||'',transcript):null;
  const gauge=q('.ps-model-gauge');gauge.style.setProperty('--rate',String(rate??0));gauge.dataset.band=rate===null?'none':rate>=80?'good':rate>=50?'mid':'low';
  gauge.setAttribute('aria-valuenow',String(rate??0));q('.ps-model-rate').textContent=rate===null?'—':rate+'%';
  const transcriptEl=q('.ps-model-transcript');
  if(transcript)transcriptEl.innerHTML=highlightTranscript(models[index]?.text||'',transcript);else transcriptEl.textContent='STARTを押して英文を音読しましょう。';
  q('.ps-model-status').textContent=message||(phase==='live'?'Listening… 認識中（暫定）':phase==='stopping'?'音声を確定しています…':phase==='final'?(rate>=80?'Excellent! 合格':'もう一度挑戦しましょう'):'音読すると一致率を表示');
  const button=q('[data-model-read]');button.disabled=phase==='stopping'||!models[index];button.textContent=phase==='live'?'■ STOP':phase==='stopping'?'確認中…':phase==='final'||phase==='error'?'↻ RETRY':'🎙 START';
  q('[data-model-listen]').disabled=active();
 }
 function finish(message){release();phase=confirmed?'final':'error';hypothesis=confirmed;renderReading(message||(!confirmed?'確定した音声がありません。再試行してください。':undefined));}
 function start(){
  reset();const C=window.isIOS?(window.webkitSpeechRecognition||window.SpeechRecognition):(window.SpeechRecognition||window.webkitSpeechRecognition);
  if(!C){phase='error';renderReading('このブラウザは音声認識に対応していません。');return;}
  phase='live';renderReading();
  function connect(){
   if(phase!=='live')return;
   const r=new C();rec=r;r.lang='en-US';r.interimResults=true;r.continuous=!window.isIOS;r.maxAlternatives=1;
   r.onresult=e=>{
    if(rec!==r||!active())return;
    const parts=Array.from(e.results||[]);
    confirmed=[prefix,...parts.filter(x=>x.isFinal).map(x=>String(x[0]?.transcript||'').trim())].filter(Boolean).join(' ');
    hypothesis=[prefix,...parts.map(x=>String(x[0]?.transcript||'').trim())].filter(Boolean).join(' ');
    renderReading();
    if(phase==='live'&&window.picSpeakPracticeMatchRate(models[index].text,confirmed)===100)stop();
   };
   r.onerror=e=>{if(rec!==r)return;finish('音声認識エラー：'+String(e.error||'unknown')+'。再試行してください。');};
   r.onend=()=>{if(rec!==r)return;rec=null;if(phase==='stopping')return finish();if(phase!=='live')return;
    if(confirmed===prefix)return finish('音声が確定しませんでした。再試行してください。');
    prefix=confirmed;hypothesis=confirmed;connect();
   };
   try{r.start();}catch{finish('マイクを開始できませんでした。');}
  }
  connect();
 }
 function stop(){if(phase!=='live')return;phase='stopping';renderReading();if(!rec)return finish();timer=setTimeout(()=>finish(),2500);try{rec.stop();}catch{finish();}}
 function draw(){
  models=window.getSnapshotModels(theme,level);index=Math.min(index,Math.max(0,models.length-1));
  const m=models[index];
  panel.innerHTML='<section class="ps-model-sheet" role="dialog" aria-modal="true" aria-label="満点モデル音読練習"><header><div><small>MODEL DESCRIPTION · READING PRACTICE</small><h2>100%を目指すモデル英文</h2></div><nav aria-label="レベル">'+Object.entries(levels).map(([k,v])=>'<button data-model-level="'+k+'" aria-pressed="'+(k===level)+'">'+v+'</button>').join('')+'</nav><button data-model-close aria-label="閉じる">×</button></header><div class="ps-model-tabs" aria-label="モデル">'+models.map((x,i)=>'<button data-model-index="'+i+'" aria-pressed="'+(i===index)+'">Model '+(i+1)+' · 100%</button>').join('')+'</div><div class="ps-model-body"><figure><img alt="描写する教材画像" src="'+esc(theme.imageSrcA||theme.imageSrc||'')+'"><figcaption>'+esc(theme.titleJa||theme.titleEn||'')+'</figcaption></figure><article class="ps-model-text">'+(m?'<p class="ps-model-en">'+esc(m.text)+'</p><p class="ps-model-ja">'+esc(m.ja)+'</p>':'<p>このレベルにモデルがありません。</p>')+'</article></div><section class="ps-model-reading-panel"><div class="ps-model-recognized"><h3>TRANSCRIPT <span>文字起こし</span><small class="ps-model-key">緑：一致　赤：未一致</small></h3><p class="ps-model-transcript" aria-live="polite"></p></div><div class="ps-model-score"><div class="ps-model-gauge" role="meter" aria-label="英文一致率" aria-valuemin="0" aria-valuemax="100"><div><strong class="ps-model-rate">—</strong><small>ACCURACY</small></div></div><p class="ps-model-status" role="status"></p><div class="ps-model-actions"><button data-model-listen>🔊 お手本</button><button data-model-read>🎙 START</button></div></div></section><footer>音声認識による英文一致率です。音読練習の結果は本番の成績を変更しません。</footer></section>';
  renderReading();
 }
 window.openSnapshotModels=function(){
  if(window.appState?.selectedMode!=='snapshot'||!window.currentTheme)return;
  if(window.isRecording||window.isPracticeRecording){alert('録音を終了してからモデルを開いてください。');return;}
  close();focusBefore=document.activeElement;theme=window.currentTheme;level=window.appState.selectedLevel;index=0;
  panel=document.createElement('div');panel.className='ps-model-overlay';document.body.append(panel);draw();q('[data-model-close]')?.focus();
  panel.addEventListener('click',e=>{
   if(e.target===panel||e.target.closest('[data-model-close]'))return close();
   const l=e.target.closest('[data-model-level]');if(l){reset();level=l.dataset.modelLevel;index=0;draw();q('[data-model-level="'+level+'"]')?.focus();return;}
   const i=e.target.closest('[data-model-index]');if(i){reset();index=Number(i.dataset.modelIndex);draw();q('[data-model-index="'+index+'"]')?.focus();return;}
   const m=models[index];if(!m)return;
   if(e.target.closest('[data-model-listen]')&&!active())window.playResultTTS(m.text);
   if(e.target.closest('[data-model-read]')){if(phase==='live')stop();else if(phase!=='stopping')start();}
  });
 };
 document.addEventListener('click',e=>{if(e.target.closest('[data-open-snapshot-models]'))window.openSnapshotModels();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel){e.preventDefault();close();}});
 window.addEventListener('pagehide',close);
})();
