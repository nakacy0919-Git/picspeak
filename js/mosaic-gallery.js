/* MOSAIC Mystery Gallery — persistent personal collection, independent of Classroom. */
(function(){
'use strict';
const KEY='picspeak_mosaic_collection_v1',LOG='picspeak_logs';
const idOK=id=>typeof id==='string'&&/^mosaic_\d{1,8}$/.test(id);
const levels={elementary:'小学生',junior_high:'中学生',high_school:'高校生'};
const $=id=>document.getElementById(id);
const target=()=>Math.max(1,Number(window.MosaicGame?.targetWords)||50);
let memory=Object.create(null),storageOK=true,filter='all',lastUnlock=null,rendered=false;
function validWords(value){
 if(typeof value!=='number'&&typeof value!=='string')return null;
 if(typeof value==='string'&&!/^\d+$/.test(value))return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=10000?Math.floor(n):null;
}
function merge(map,id,words){
 if(!idOK(id)||validWords(words)===null)return;
 map[id]=Math.max(map[id]||0,validWords(words));
}
function read(){
 const map=Object.create(null);
 for(const [id,n] of Object.entries(memory))merge(map,id,n);
 try{
  const saved=JSON.parse(localStorage.getItem(KEY)||'{}');
  if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [id,n] of Object.entries(saved))merge(map,id,n);
 }catch(_){storageOK=false;}
 try{
  const logs=JSON.parse(localStorage.getItem(LOG)||'[]');
  if(Array.isArray(logs))for(const row of logs){
   if(!row||!idOK(row.imageId)||(row.mode&&row.mode!=='mosaic'))continue;
   merge(map,row.imageId,row.words??row.wordCount);
  }
 }catch(_){storageOK=false;}
 memory=map;
 return map;
}
function persist(map){
 try{localStorage.setItem(KEY,JSON.stringify(map));return true;}catch(_){storageOK=false;return false;}
}
function percent(words,t=target()){return Math.min(100,Math.max(0,Math.floor(100*(validWords(words)||0)/Math.max(1,t))));}
function record(id,words){
 if(!idOK(id)||validWords(words)===null)return null;
 const map=read(),before=percent(map[id]);
 merge(map,id,words);
 const after=percent(map[id]);persist(map);
 if(before<100&&after===100)lastUnlock=id;
 return {before,after,best:map[id]};
}
function el(tag,cls,txt){
 const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;
}
function setMode(on){
 const view=$('view-select');if(!view)return;
 const was=view.classList.contains('ps-mosaic-gallery');
 view.classList.toggle('ps-mosaic-gallery',!!on);
 if(!on){filter='all';rendered=false;}
 else if(!was){filter='all';rendered=false;}
}
function makeHeader(){
 const layout=$('ps-selection-layout');if(!layout)return null;
 let header=$('ps-mosaic-header');if(header)return header;
 header=el('section','mg-hero');header.id='ps-mosaic-header';header.setAttribute('aria-label','MOSAIC コレクション');
 header.innerHTML='<div class="mg-hero-art" aria-hidden="true"><img src="assets/home/mosaic.png" alt=""></div>'+
 '<div class="mg-hero-copy"><div class="mg-eyebrow">✦ &nbsp; PIC SPEAK · DISCOVERY WORLD</div><h1>MOSAIC <span>GALLERY</span></h1><p class="mg-tagline">Speak. Discover. Collect.</p><p class="mg-intro">英語を話すほど、秘密の世界が鮮明に。クリアした画像をコレクションしよう！</p></div>'+
 '<div class="mg-collection"><div class="mg-collection-top"><span>✧ &nbsp; MY COLLECTION</span><strong id="mg-total">0 / 0</strong></div><div id="mg-collection-bar" class="mg-track" role="progressbar" aria-label="全教材のクリア率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="mg-collection-meta"><span id="mg-collection-label">解放した画像</span><span id="mg-collection-percent">0%</span></div><div class="mg-note">この端末の全レベル共通・最高記録</div></div>'+
 '<div id="mg-new-unlock" class="mg-unlock-message" role="status" hidden>✦ NEW IMAGE UNLOCKED! &nbsp; 新しい画像がコレクションに加わりました！</div>';
 layout.prepend(header);return header;
}
function makeToolbar(){
 const gallery=$('ps-selection-gallery'),grid=$('theme-grid');if(!gallery||!grid)return;
 let bar=$('ps-mosaic-toolbar');if(bar)return;
 bar=el('div','mg-toolbar');bar.id='ps-mosaic-toolbar';
 bar.innerHTML='<div class="mg-toolbar-title"><strong>SECRET MISSIONS</strong><span id="mg-result-count" aria-live="polite"></span></div>'+
 '<div class="mg-filters" role="group" aria-label="画像の解放状況"><button type="button" data-mg-filter="all" aria-pressed="true">すべて</button><button type="button" data-mg-filter="progress" aria-pressed="false">未クリア</button><button type="button" data-mg-filter="clear" aria-pressed="false">クリア済み</button></div>'+
 '<button type="button" id="mg-random" class="mg-random">⤨ &nbsp; RANDOM MISSION <span>→</span></button>';
 gallery.insertBefore(bar,grid);
 bar.addEventListener('click',e=>{
  const f=e.target.closest('[data-mg-filter]');
  if(f){filter=f.dataset.mgFilter;applyFilter();return;}
  if(!e.target.closest('#mg-random'))return;
  const cards=getCards(),uncleared=cards.filter(c=>c.dataset.mgClear!=='true');
  const pool=uncleared.length?uncleared:cards;
  if(pool.length)pool[Math.floor(Math.random()*pool.length)].click();
 });
}
function getCards(){return Array.from(document.querySelectorAll('#theme-grid .theme-card[data-id]')).filter(c=>idOK(c.dataset.id));}
function applyFilter(){
 const cards=getCards();let n=0;
 for(const card of cards){const clear=card.dataset.mgClear==='true',show=filter==='all'||(filter==='clear'?clear:!clear);card.hidden=!show;if(show)n++;}
 document.querySelectorAll('#ps-mosaic-toolbar [data-mg-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mgFilter===filter)));
 const count=$('mg-result-count');if(count)count.textContent=n+' / '+cards.length+' MISSIONS';
 let empty=$('mg-empty');if(!empty){empty=el('div','mg-empty');empty.id='mg-empty';$('theme-grid')?.append(empty);}
 empty.hidden=n>0;empty.textContent=filter==='clear'?'まだクリアした画像はありません。最初の画像を解放しよう！':'表示するミッションはありません。';
}
function paintCard(card,index,best,goal){
 const p=percent(best,goal),clear=p===100;
 card.dataset.mgClear=String(clear);card.classList.toggle('mg-cleared',clear);card.classList.toggle('mg-started',p>0&&!clear);
 card.classList.toggle('mg-new',clear&&lastUnlock===card.dataset.id);
 card.style.setProperty('--mg-blur',clear?'0px':Math.max(3,30*(1-p/100)).toFixed(1)+'px');
 card.setAttribute('role','button');card.tabIndex=0;
 card.setAttribute('aria-label','ミッション '+(index+1)+'、'+(clear?'クリア済み':p+'パーセント解放')+'、最高 '+best+' 語。挑戦する');
 const imageBox=card.querySelector('.aspect-video'),image=imageBox?.querySelector('img');
 if(!imageBox||!image)return;
 image.classList.remove('blur-2xl','scale-110');image.classList.add('mg-photo');image.alt='';
 imageBox.classList.add('mg-photo-box');
 imageBox.querySelectorAll('.mg-image-deco').forEach(n=>n.remove());
 const deco=el('div','mg-image-deco');deco.setAttribute('aria-hidden','true');
 const number=el('span','mg-no','MISSION '+String(index+1).padStart(2,'0'));
 const badge=el('span','mg-status',clear?'✓ CLEARED':p>0?'✧ EXPLORING':'◇ SECRET');
 const seal=el('span','mg-seal',clear?'✦':'?');
 const flare=el('span','mg-flare');
 deco.append(number,badge,seal,flare);imageBox.append(deco);
 const footer=card.querySelector(':scope > div:last-child');if(!footer)return;
 footer.className='mg-card-foot pointer-events-none';
 const top=el('div','mg-card-line');
 const name=el('strong','mg-card-name',clear?'IMAGE UNLOCKED':p>0?'REVEAL IN PROGRESS':'SECRET IMAGE');
 const stars=el('span','mg-stars',(p>=25?'★':'☆')+(p>=60?'★':'☆')+(clear?'★':'☆'));
 stars.setAttribute('aria-hidden','true');top.append(name,stars);
 const bar=el('div','mg-track');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','画像の解放率');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(p));
 const fill=el('i','');fill.style.width=p+'%';bar.append(fill);
 const bottom=el('div','mg-card-line mg-card-meta');bottom.append(el('span','',best?('BEST '+best+' / '+goal+' WORDS'):'まだ挑戦していません'),el('strong','',p+'%'));
 footer.replaceChildren(top,bar,bottom);
}
function render(){
 if(window.appState?.selectedMode!=='mosaic')return;
 setMode(true);makeHeader();makeToolbar();
 const cards=getCards(),map=read(),goal=target();
 // Keep historic best scores after the rolling 200-entry learning log is pruned.
 if(cards.length)persist(map);
 cards.forEach((card,i)=>paintCard(card,i,map[card.dataset.id]||0,goal));
 const cleared=cards.filter(c=>c.dataset.mgClear==='true').length,total=cards.length,p=total?Math.round(cleared/total*100):0;
 const totalEl=$('mg-total'),bar=$('mg-collection-bar'),label=$('mg-collection-label'),pct=$('mg-collection-percent');
 if(totalEl)totalEl.textContent=cleared+' / '+total;
 if(bar){bar.setAttribute('aria-valuenow',String(p));bar.firstElementChild.style.width=p+'%';}
 if(label)label.textContent=cleared===total&&total?'COMPLETE COLLECTION!':'解放した画像 '+cleared+'枚';
 if(pct)pct.textContent=p+'%';
 const note=document.querySelector('#ps-mosaic-header .mg-note');if(note)note.textContent=storageOK?'この端末の全レベル共通・最高記録':'保存できません。現在のページ内のみ記録されます。';
 const msg=$('mg-new-unlock');if(msg)msg.hidden=!lastUnlock||!cards.some(c=>c.dataset.id===lastUnlock&&c.dataset.mgClear==='true');
 if(!rendered){filter='all';rendered=true;}
 if(lastUnlock){filter='all';lastUnlock=null;}
 applyFilter();
}
document.addEventListener('keydown',e=>{
 if(window.appState?.selectedMode!=='mosaic'||!['Enter',' '].includes(e.key))return;
 const card=e.target.closest('#theme-grid .theme-card');if(!card||!idOK(card.dataset.id))return;e.preventDefault();card.click();
});
window.addEventListener('storage',e=>{if((e.key===KEY||e.key===LOG)&&window.appState?.selectedMode==='mosaic'&&!$('view-select')?.classList.contains('hidden'))render();});
window.MosaicGallery={setMode,render,record,percent,read};
})();
