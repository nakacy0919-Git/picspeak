/* PicSpeak World. All decoration is scoped to the mode-selection view. */
(function(){
'use strict';
const home=document.getElementById('view-start');
if(!home)return;
const globe=home.querySelector('.ps-world-globe'),stars=home.querySelector('.ps-world-stars');
if(!globe||!stars)return;
let loaded=false,loading=false,hdStarted=false,hdUrl=null,hdTimer=null;
// The deferred home script runs before DOMContentLoaded creates the splash.
let splashPending=true,starsReady=false;
function homeActive(){return !splashPending&&!document.getElementById('dynamicSplashScreen')&&!home.classList.contains('hidden')&&getComputedStyle(home).display!=='none'&&!document.hidden;}
const rand=(a,b)=>a+Math.random()*(b-a);
const compact=window.matchMedia('(max-width:767px)').matches;
const reduced=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
const saveData=Boolean(connection?.saveData);
function starField(){
 const frag=document.createDocumentFragment();
 for(let i=0;i<(compact?30:56);i++){
  const star=document.createElement('i');star.className='ps-world-star';
  star.style.setProperty('--x',rand(0,100).toFixed(2)+'%');
  star.style.setProperty('--y',rand(0,100).toFixed(2)+'%');
  star.style.setProperty('--s',rand(1.4,4.2).toFixed(1)+'px');
  star.style.setProperty('--t',rand(3,7).toFixed(2)+'s');
  star.style.setProperty('--d',(-rand(0,7)).toFixed(2)+'s');frag.append(star);
 }
 stars.append(frag);
}
// Stable small image palette: repeated visits reuse the same browser/CDN cache.
function imagePalette(list){const cap=compact?12:20;if(list.length<=cap)return list;return Array.from({length:cap},(_,i)=>list[Math.floor(i*list.length/cap)]);}
function safeImage(src){return typeof src==='string'&&/^assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g)$/i.test(src)&&!src.includes('..');}
async function makeGlobe(){
 if(loaded||loading||saveData)return;loading=true;
 try{
  const rows=typeof window.fetchJsonCached==='function'?await window.fetchJsonCached('data/theme_catalog.json','theme_catalog'):await fetch('data/theme_catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();});
  const images=imagePalette([...new Set((Array.isArray(rows)?rows:[]).filter(x=>x&&safeImage(x.imageSrc)).map(x=>x.imageSrc))].sort());
  if(!images.length)return;
  const bands=compact?[[-60,8],[-40,13],[-20,18],[0,20],[20,18],[40,13],[60,8]]:[[-64,8],[-48,12],[-32,16],[-16,19],[0,20],[16,19],[32,16],[48,12],[64,8]];
  // Cap the number of simultaneous image decodes; choose actual PicSpeak catalog images only.
  const positions=[];for(const [band,[lat,n]] of bands.entries())for(let i=0;i<n;i++){
   const lon=i*360/n+(band%2?180/n:0);
   const width=Math.min(.17,2*Math.PI*.39*Math.cos(lat*Math.PI/180)/n*.91);
   positions.push({lat,lon,width,depth:Math.cos(lon*Math.PI/180)*Math.cos(lat*Math.PI/180)});
  }
  // Populate the initially visible hemisphere first; the rest loads progressively.
  positions.sort((a,b)=>b.depth-a.depth);
  const selected=positions; // preserve the original globe geometry with a small repeated palette
  const frag=document.createDocumentFragment(),queue=[];
  selected.forEach((pos,i)=>{
   const tile=document.createElement('div');tile.className='ps-world-tile';tile.style.setProperty('--lat',pos.lat+'deg');tile.style.setProperty('--lon',pos.lon+'deg');tile.style.setProperty('--tw',pos.width.toFixed(4));
   const img=document.createElement('img');img.alt='';img.decoding='async';img.draggable=false;
   tile.append(img);frag.append(tile);queue.push({tile,img,src:images[i%images.length]});
  });
  globe.append(frag);
  // Resolve each distinct image once, then reuse its loaded URL for every tile.
  const groups=new Map();for(const item of queue){if(!groups.has(item.src))groups.set(item.src,[]);groups.get(item.src).push(item);}
  const work=[...groups];let cursor=0;
  async function worker(){while(cursor<work.length){if(!homeActive())break;const [src,tiles]=work[cursor++];const probe=new Image();const url=window.picSpeakMediaUrl?window.picSpeakMediaUrl(src):src;
    await new Promise(resolve=>{probe.onload=()=>{for(const {tile,img} of tiles){img.src=url;tile.classList.add('is-loaded');}resolve();};probe.onerror=()=>{for(const {tile} of tiles)tile.remove();resolve();};probe.src=url;});
  }}
  await Promise.all(Array.from({length:compact?3:4},worker));
  loaded=cursor>=work.length;
  if(!loaded)globe.replaceChildren();
 }catch(e){console.warn('[PicSpeak World] Catalog decoration unavailable',e);globe.replaceChildren();}
 finally{loading=false;}
}
async function highDefinition(){
 if(hdStarted||saveData||compact||reduced||!homeActive())return;hdStarted=true;
 try{
  const parts=await Promise.all(Array.from({length:6},(_,i)=>fetch(window.picSpeakMediaUrl?window.picSpeakMediaUrl('assets/home/main-hd.'+String(i).padStart(2,'0')+'.bin'):'assets/home/main-hd.'+String(i).padStart(2,'0')+'.bin').then(r=>{if(!r.ok)throw Error('HD background');return r.arrayBuffer();})));
  const file=new Blob(parts,{type:'image/png'});if(file.size!==3165206)throw Error('HD size');
  const candidate=URL.createObjectURL(file),probe=new Image();
  try{await new Promise((resolve,reject)=>{probe.onload=resolve;probe.onerror=reject;probe.src=candidate;});home.style.setProperty('--ps-home-bg','url("'+candidate+'")');hdUrl=candidate;}catch(e){URL.revokeObjectURL(candidate);throw e;}
 }catch(e){console.warn('[PicSpeak World] Using lightweight background',e);}
}
function sync(){
 const active=homeActive();
 home.classList.toggle('ps-world-paused',!active||reduced);
 if(!active&&hdTimer){clearTimeout(hdTimer);hdTimer=null;}
 if(active){
  if(!starsReady){starField();starsReady=true;}
  if(!loaded&&!loading)makeGlobe();
  // HD is decorative, never part of a lesson. Upgrade only after sustained home-screen use.
  if(!hdStarted&&!compact&&!saveData&&!reduced&&!hdTimer){hdTimer=setTimeout(()=>{hdTimer=null;if(homeActive())highDefinition();},15000);}
 }
}
document.addEventListener('picspeak:splash-dismissed',()=>{splashPending=false;sync();});
function checkSplash(){splashPending=Boolean(document.getElementById('dynamicSplashScreen'));sync();}
if(document.readyState==='complete')checkSplash();else document.addEventListener('DOMContentLoaded',checkSplash,{once:true});
new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class','style']});
document.addEventListener('visibilitychange',sync);
window.addEventListener('pagehide',e=>{if(!e.persisted&&hdUrl){URL.revokeObjectURL(hdUrl);hdUrl=null;}});
sync();
})();
