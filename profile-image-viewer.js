(() => {
  const main = document.querySelector('.pf-main');
  if (!main) return;
  const images = [...main.querySelectorAll('.pf-history-figure img,.pf-card img,.pf-hero-photo img,.pf-feature>img')];
  const dialog = document.createElement('dialog');
  dialog.className = 'pf-image-dialog';
  dialog.setAttribute('aria-label','写真・資料の拡大表示 / Image viewer');
  dialog.innerHTML = '<div class="pf-viewer-bar"><span class="pf-viewer-caption"></span><div class="pf-viewer-controls"><button type="button" class="pf-viewer-zoom" aria-pressed="false">拡大 / Zoom</button><button type="button" class="pf-viewer-close">閉じる / Close</button></div></div><div class="pf-viewer-stage" tabindex="0"><img alt=""></div>';
  document.body.append(dialog);
  const full = dialog.querySelector('img'), stage=dialog.querySelector('.pf-viewer-stage'), zoom=dialog.querySelector('.pf-viewer-zoom'), close=dialog.querySelector('.pf-viewer-close');
  let trigger;
  function reset(){stage.classList.remove('pf-viewer-enlarged');zoom.setAttribute('aria-pressed','false');zoom.textContent='拡大 / Zoom';stage.scrollTop=0;stage.scrollLeft=0;}
  function show(image,link){
    if (!dialog.showModal) return false;
    trigger=link; reset();
    full.src=image.currentSrc||image.src;full.alt=image.alt;
    dialog.querySelector('.pf-viewer-caption').textContent=image.alt;
    dialog.showModal();document.documentElement.classList.add('pf-viewer-open');close.focus();
    return true;
  }
  for (const image of images) {
    if(image.closest('a')) continue;
    const a=document.createElement('a');
    a.className='pf-photo-open';a.href=image.src;
    a.setAttribute('aria-label',image.alt+' — 写真を拡大 / View image');
    image.before(a);a.append(image);
    a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(show(image,a))e.preventDefault();});
  }
  close.addEventListener('click',()=>dialog.close());
  zoom.addEventListener('click',()=>{const enlarged=stage.classList.toggle('pf-viewer-enlarged');zoom.setAttribute('aria-pressed',String(enlarged));zoom.textContent=enlarged?'全体表示 / Fit':'拡大 / Zoom';if(!enlarged){stage.scrollTop=0;stage.scrollLeft=0;}});
  full.addEventListener('click',()=>zoom.click());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{document.documentElement.classList.remove('pf-viewer-open');reset();full.removeAttribute('src');trigger?.focus({preventScroll:true});});
})();
