(()=>{'use strict';const root=document.documentElement;let lang='ja';try{if(localStorage.getItem('picspeak-portal-language')==='en')lang='en'}catch{}function setLang(v){lang=v;root.lang=v;document.querySelectorAll('[data-sk-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skLang===v)));try{localStorage.setItem('picspeak-portal-language',v)}catch{}}setLang(lang);document.querySelectorAll('[data-sk-lang]').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.skLang)));const motion=document.getElementById('sk-motion');if(motion){let paused=false;try{paused=localStorage.getItem('picspeak-portal-motion')==='off'}catch{}function update(){root.classList.toggle('sk-motion-paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.querySelector('.sk-ja').textContent=paused?'動きを再開':'動きを停止';motion.querySelector('.sk-en').textContent=paused?'Resume motion':'Pause motion';}update();motion.addEventListener('click',()=>{paused=!paused;update();try{localStorage.setItem('picspeak-portal-motion',paused?'off':'on')}catch{}})}const d=document.getElementById('sk-search'),open=document.getElementById('sk-search-open'),q=document.getElementById('sk-query');if(d&&open&&q){open.addEventListener('click',()=>{d.showModal();q.focus()});q.addEventListener('input',()=>{const value=q.value.trim().toLowerCase();let n=0;d.querySelectorAll('li').forEach(li=>{li.hidden=!li.textContent.toLowerCase().includes(value);if(!li.hidden)n++});document.getElementById('sk-empty').hidden=n>0});d.addEventListener('click',e=>{if(e.target===d)d.close()})}document.addEventListener('visibilitychange',()=>{if(document.hidden)root.classList.add('sk-motion-paused');else if(motion?.getAttribute('aria-pressed')!=='true')root.classList.remove('sk-motion-paused')})})();
/* Decode the atlas once, then reveal every logo on the same paint. */
(function(){
 const root=document.documentElement;
 const logos=Array.from(document.querySelectorAll('.sk-home [data-sk-logo]'));
 if(!logos.length){root.classList.remove('sk-logo-loading');return}
 const atlas=new Image();
 const originals=["assets/picspeaklogo.png","assets/images/copeaklogo.png","assets/images/japeaklog.png","assets/images/classpinlogo.png","assets/images/talkgachalogo.png","assets/images/shufflelogo.png","assets/images/pacemarklogo.png","assets/images/timelogo.png","assets/images/scannectlogo.png","assets/images/levelerlogo.png","assets/images/mosaiclogo.png","assets/images/talkturnlogo.png","assets/images/picscribe.png","assets/images/vocadash.png","assets/portal/tracegramlogo.png"];
 const reveal=()=>requestAnimationFrame(()=>root.classList.remove('sk-logo-loading'));
 function load(img,src){return new Promise((resolve,reject)=>{img.onload=()=>resolve();img.onerror=reject;img.src=src;if(img.complete&&img.naturalWidth)resolve()}).then(()=>typeof img.decode==='function'?img.decode().catch(()=>{if(!img.naturalWidth)throw Error('image unavailable')}):undefined)}
 function fallback(){return Promise.all(originals.map(src=>load(new Image(),new URL(src,document.baseURI).href).then(()=>true,()=>false))).then(results=>{logos.forEach(el=>{const i=Number(el.dataset.skLogo);if(results[i]){el.style.backgroundImage='url("'+new URL(originals[i],document.baseURI).href+'")';el.style.backgroundSize='contain';el.style.backgroundPosition='center'}});reveal()})}
 load(atlas,new URL('assets/portal/app-logo-atlas-v2.webp',document.baseURI).href).then(reveal,()=>load(atlas,new URL('assets/portal/app-logo-atlas-v1.svg',document.baseURI).href).then(()=>{logos.forEach(el=>{el.style.backgroundImage='url(assets/portal/app-logo-atlas-v1.svg)'});reveal()},fallback)).catch(reveal);
})();


/* Equal-distance projected orbit, real DOM links. No animation library or network calls. */
(()=>{
 const stage=document.querySelector('.sk-home .sk-stage');
 if(!stage)return;
 const cards=Array.from(stage.querySelectorAll('.sk-orb:not(.sk-orb-main)'));
 if(!cards.length)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let width=0,height=0,table=[],length=0,phase=.017,previous=0,raf=0,paused=false;
 const point=t=>({x:(.51+.410*Math.cos(t))*width,y:(.43+.25*Math.sin(t)-.1394*Math.cos(t))*height,depth:Math.sin(t)});
 function rebuild(){
   const r=stage.getBoundingClientRect();width=r.width;height=r.height;
   if(!width||!height)return;
   const n=240;table=[0];length=0;let last=point(0);
   for(let i=1;i<=n;i++){const p=point(i/n*2*Math.PI);length+=Math.hypot(p.x-last.x,p.y-last.y);table.push(length);last=p}
   render();
 }
 function at(f){
   const target=((f%1+1)%1)*length;let lo=0,hi=table.length-1;
   while(hi-lo>1){const mid=(lo+hi)>>1;if(table[mid]<target)lo=mid;else hi=mid}
   const t=(lo+(target-table[lo])/Math.max(.001,table[hi]-table[lo]))/(table.length-1)*Math.PI*2;
   return point(t)
 }
 function render(){
   if(!length)return;
   cards.forEach((card,i)=>{
     const p=at(phase+i/cards.length);
     const depth=.90+(p.depth+1)*.105;
     card.style.left='0';card.style.top='0';
     card.style.transform='translate3d('+p.x.toFixed(2)+'px,'+p.y.toFixed(2)+'px,0) translate(-50%,-50%) scale('+depth.toFixed(3)+')';
     card.style.zIndex=String(Math.round(4+6*(p.depth+1)));
   })
 }
 function canMove(){return !document.hidden&&!reduced.matches&&!paused&&!document.documentElement.classList.contains('sk-motion-paused')&&!document.documentElement.classList.contains('sk-logo-loading')}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;previous=0}
 function start(){if(!raf&&canMove())raf=requestAnimationFrame(tick)}
 function tick(t){raf=0;if(!canMove()){previous=0;return}
   if(previous)phase=(phase+Math.min(64,t-previous)/76000)%1;
   previous=t;render();start();
 }
 stage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){paused=true;stop()}});
 stage.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){paused=false;start()}});
 stage.addEventListener('focusin',()=>{paused=true;stop()});
 stage.addEventListener('focusout',e=>{if(!stage.contains(e.relatedTarget)){paused=false;start()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start()});
 const onMotion=()=>{if(reduced.matches)stop();else start()};
 if(reduced.addEventListener)reduced.addEventListener('change',onMotion);else reduced.addListener(onMotion);
 if('ResizeObserver'in window)new ResizeObserver(rebuild).observe(stage);else addEventListener('resize',rebuild,{passive:true});
 new MutationObserver(()=>{if(canMove())start();else stop()}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 rebuild();start();
})();
