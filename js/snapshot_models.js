(function(){
 'use strict';
 const levels={elementary:'小学生',junior_high:'中学生',high_school:'高校生'};
 let panel,level,index=0,models=[],theme;
 const esc=v=>window.picSpeakEscapeHTML(v);
 function close(){panel?.remove();panel=null;window.speechSynthesis?.cancel();}
 function draw(){
  models=window.getSnapshotModels(theme,level);index=Math.min(index,Math.max(0,models.length-1));
  const m=models[index];
  panel.innerHTML='<section class="ps-model-sheet" role="dialog" aria-modal="true" aria-label="満点モデル"><header><div><small>MODEL DESCRIPTION</small><h2>100%を目指すモデル英文</h2></div><button data-model-close aria-label="閉じる">×</button></header><nav>'+Object.entries(levels).map(([k,v])=>'<button data-model-level="'+k+'" aria-pressed="'+(k===level)+'">'+v+'</button>').join('')+'</nav><div class="ps-model-body"><figure><img alt="描写する教材画像" src="'+esc(theme.imageSrcA||theme.imageSrc||'')+'"><figcaption>'+esc(theme.titleJa||theme.titleEn||'')+'</figcaption></figure><article><div class="ps-model-tabs">'+models.map((x,i)=>'<button data-model-index="'+i+'" aria-pressed="'+(i===index)+'">Model '+(i+1)+' · 100%</button>').join('')+'</div>'+(m?'<p class="ps-model-en">'+esc(m.text)+'</p><p class="ps-model-ja">'+esc(m.ja)+'</p><div class="ps-model-actions"><button data-model-listen>🔊 お手本を聞く</button><button data-model-read>🎙 音読してAccuracyを測る</button></div>':'<p>このレベルの満点モデルは現在利用できません。</p>')+'<small>登録例文を組み合わせたモデルです。音読練習の結果は本番の成績を変更しません。</small></article></div></section>';
 }
 window.openSnapshotModels=function(){
  if(window.appState?.selectedMode!=='snapshot'||!window.currentTheme)return;
  if(window.isRecording||window.isPracticeRecording){alert('録音を終了してからモデルを開いてください。');return;}
  close();theme=window.currentTheme;level=window.appState.selectedLevel;index=0;
  panel=document.createElement('div');panel.className='ps-model-overlay';document.body.append(panel);draw();
  panel.addEventListener('click',e=>{
   if(e.target===panel||e.target.closest('[data-model-close]'))return close();
   const l=e.target.closest('[data-model-level]');if(l){level=l.dataset.modelLevel;index=0;draw();return;}
   const i=e.target.closest('[data-model-index]');if(i){index=Number(i.dataset.modelIndex);draw();return;}
   const m=models[index];if(!m)return;
   if(e.target.closest('[data-model-listen]'))window.playResultTTS(m.text);
   if(e.target.closest('[data-model-read]')){
    window.speechSynthesis?.cancel();window.openPractice(m.text,m.ja);
    const modal=document.getElementById('practice-modal');if(!modal)return;
    modal.classList.add('ps-model-reading');
    const img=document.createElement('img');img.className='ps-model-reading-image';img.src=theme.imageSrcA||theme.imageSrc||'';img.alt='描写する教材画像';
    modal.querySelector('.ps-model-reading-image')?.remove();
    document.getElementById('practice-target')?.before(img);
   }
  });
 };
 document.addEventListener('click',e=>{if(e.target.closest('[data-open-snapshot-models]'))window.openSnapshotModels();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!window.appState?.isPracticeMode)close();});
 const cleanup=()=>{const m=document.getElementById('practice-modal');m?.classList.remove('ps-model-reading');m?.querySelector('.ps-model-reading-image')?.remove();};
 const original=window.closePracticeModal;
 if(typeof original==='function')window.closePracticeModal=function(){try{return original.apply(this,arguments);}finally{cleanup();}};
})();
