(() => {
  const dialog=document.getElementById('tool-gallery-dialog');
  const image=document.getElementById('tg-dialog-image');
  const title=document.getElementById('tg-dialog-title');
  const description=document.getElementById('tg-dialog-description');
  const appName=document.getElementById('tg-dialog-app');
  const close=document.getElementById('tg-close');
  const prev=document.getElementById('tg-prev'), next=document.getElementById('tg-next');
  const launch=document.getElementById('tg-dialog-launch'), count=document.getElementById('tg-count');
  let group=[], index=0, opener=null, previousOverflow='';
  function cloneLanguageContent(from,to){
    to.replaceChildren(...Array.from(from.childNodes,node=>node.cloneNode(true)));
    const english=document.documentElement.lang==='en';
    to.querySelectorAll('.lang-ja').forEach(el=>el.classList.toggle('hidden',english));
    to.querySelectorAll('.lang-en').forEach(el=>el.classList.toggle('hidden',!english));
  }
  function render(){
    const card=group[index], section=card.closest('.tg-app');
    const img=card.querySelector('img');
    image.src=img.getAttribute('src');image.alt=img.alt;
    cloneLanguageContent(card.querySelector('.tg-title'),title);
    cloneLanguageContent(card.querySelector('.tg-description'),description);
    appName.textContent=section.dataset.app;
    dialog.style.setProperty('--tg-accent',getComputedStyle(section).getPropertyValue('--tg-accent').trim() || '#183a5c');
    launch.href=section.dataset.launch;
    if(section.dataset.launch.startsWith('https:')){launch.target='_blank';launch.rel='noopener noreferrer'}else{launch.removeAttribute('target');launch.removeAttribute('rel')}
    prev.disabled=index===0;next.disabled=index===group.length-1;
    count.textContent=(index+1)+' / '+group.length; if(dialog.open) dialog.scrollTop=0;
  }
  document.querySelectorAll('.tg-feature-trigger').forEach(button=>button.addEventListener('click',()=>{
    const card=button.closest('.tg-feature');
    group=Array.from(card.closest('.tg-app').querySelectorAll('.tg-feature'));
    index=group.indexOf(card);opener=button;render();
    dialog.showModal();previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';close.focus();
  }));
  close.addEventListener('click',()=>dialog.close());
  prev.addEventListener('click',()=>{if(index>0){index--;render()}});
  next.addEventListener('click',()=>{if(index<group.length-1){index++;render()}});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;opener?.focus()});
})();