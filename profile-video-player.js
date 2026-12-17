(() => {
  const main = document.querySelector('.pf-main');
  if (!main) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'pf-video-dialog';
  dialog.setAttribute('aria-label', '動画再生 / Video player');
  dialog.innerHTML = '<div class="pf-play-bar"><strong class="pf-play-title"></strong><button type="button" class="pf-play-close" aria-label="閉じる / Close">×</button></div><div class="pf-play-stage"></div><div class="pf-play-footer"><span class="sk-ja">再生できない場合は、YouTubeでご覧ください。</span><span class="sk-en" lang="en">If playback is unavailable, watch on YouTube.</span><a class="pf-play-external" target="_blank" rel="noopener noreferrer">YouTube ↗</a></div>';
  document.body.append(dialog);
  const stage=dialog.querySelector('.pf-play-stage'), title=dialog.querySelector('.pf-play-title'), close=dialog.querySelector('.pf-play-close'), external=dialog.querySelector('.pf-play-external');
  let trigger=null;
  const getId=link => { try { const u=new URL(link.href); if (!['www.youtube.com','youtube.com','youtu.be'].includes(u.hostname))return null; const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v');return /^[\w-]{11}$/.test(id||'')?id:null; } catch{return null;} };
  main.addEventListener('click', e => {
    const link=e.target.closest('a[href]');if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    const id=getId(link);if(!id || typeof dialog.showModal!=='function')return;
    e.preventDefault(); trigger=link;
    const visible=Array.from(link.querySelectorAll('.sk-ja,.sk-en')).filter(el=>getComputedStyle(el).display!=='none').map(el=>el.textContent.trim()).join(' ');
    title.textContent=visible || link.textContent.trim().replace(/^▶\s*/,'') || 'YouTube';
    external.href='https://www.youtube.com/watch?v='+id;
    const frame=document.createElement('iframe');
    frame.title=title.textContent;
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0&playsinline=1';
    stage.replaceChildren(frame);dialog.showModal();document.documentElement.classList.add('pf-viewer-open');close.focus();
  });
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{stage.replaceChildren();document.documentElement.classList.remove('pf-viewer-open');trigger?.focus({preventScroll:true});trigger=null;});
  // Image failures must not leave empty publication tiles or broken photo marks.
  main.querySelectorAll('.pf-publication-art img').forEach(img=>{
    const fallback=()=>{img.hidden=true;const label=img.nextElementSibling;if(label)label.hidden=false};
    img.addEventListener('error',fallback);if(img.complete&&!img.naturalWidth)fallback();
  });
  main.querySelectorAll('.pf-video-art img').forEach(img=>{
    img.addEventListener('error',()=>{if(img.src.includes('/mqdefault.jpg'))img.src=img.src.replace('/mqdefault.jpg','/hqdefault.jpg');else img.hidden=true;});
  });
})();
