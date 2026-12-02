/* PicSpeak World. All decoration is scoped to the mode-selection view. */
(function(){
'use strict';
const home=document.getElementById('view-start');
if(!home)return;
const globe=home.querySelector('.ps-world-globe'),stars=home.querySelector('.ps-world-stars');
if(!globe||!stars)return;
let loaded=false,loading=false,hdStarted=false,hdUrl=null;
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
function shuffle(list){for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;}
function safeImage(src){return typeof src==='string'&&/^assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g)$/i.test(src)&&!src.includes('..');}
async function makeGlobe(){
 if(loaded||loading||saveData)return;loading=true;
 try{
  const rows=typeof window.fetchJsonCached==='function'?await window.fetchJsonCached('data/theme_catalog.json','theme_catalog'):await fetch('data/theme_catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();});
  const images=shuffle([...new Set((Array.isArray(rows)?rows:[]).filter(x=>x&&safeImage(x.imageSrc)).map(x=>x.imageSrc))]);
  const bands=compact?[[-60,8],[-40,13],[-20,18],[0,20],[20,18],[40,13],[60,8]]:[[-64,8],[-48,12],[-32,16],[-16,19],[0,20],[16,19],[32,16],[48,12],[64,8]];
  // Cap the number of simultaneous image decodes; choose actual PicSpeak catalog images only.
  const positions=[];for(const [band,[lat,n]] of bands.entries())for(let i=0;i<n;i++){
   const lon=i*360/n+(band%2?180/n:0);
   const width=Math.min(.17,2*Math.PI*.39*Math.cos(lat*Math.PI/180)/n*.91);
   positions.push({lat,lon,width,depth:Math.cos(lon*Math.PI/180)*Math.cos(lat*Math.PI/180)});
  }
  // Populate the initially visible hemisphere first; the rest loads progressively.
  positions.sort((a,b)=>b.depth-a.depth);
  const selected=positions.slice(0,Math.min(images.length,positions.length));
  const frag=document.createDocumentFragment(),queue=[];
  selected.forEach((pos,i)=>{
   const tile=document.createElement('div');tile.className='ps-world-tile';tile.style.setProperty('--lat',pos.lat+'deg');tile.style.setProperty('--lon',pos.lon+'deg');tile.style.setProperty('--tw',pos.width.toFixed(4));
   const img=document.createElement('img');img.alt='';img.decoding='async';img.draggable=false;
   tile.append(img);frag.append(tile);queue.push({tile,img,src:images[i]});
  });
  globe.append(frag);
  let cursor=0;async function worker(){while(cursor<queue.length){const {tile,img,src}=queue[cursor++];await new Promise(resolve=>{const done=()=>{img.onload=null;img.onerror=null;resolve();};img.onload=()=>{tile.classList.add('is-loaded');done();};img.onerror=()=>{tile.remove();done();};img.src=src;});}}
  await Promise.all(Array.from({length:compact?4:6},worker));loaded=true;
 }catch(e){console.warn('[PicSpeak World] Catalog decoration unavailable',e);globe.replaceChildren();}
 finally{loading=false;}
}
async function highDefinition(){
 if(hdStarted||saveData||compact)return;hdStarted=true;
 try{
  const parts=await Promise.all(Array.from({length:6},(_,i)=>fetch('assets/home/main-hd.'+String(i).padStart(2,'0')+'.bin').then(r=>{if(!r.ok)throw Error('HD background');return r.arrayBuffer();})));
  const file=new Blob(parts,{type:'image/png'});if(file.size!==3165206)throw Error('HD size');
  const candidate=URL.createObjectURL(file),probe=new Image();
  try{await new Promise((resolve,reject)=>{probe.onload=resolve;probe.onerror=reject;probe.src=candidate;});home.style.setProperty('--ps-home-bg','url("'+candidate+'")');hdUrl=candidate;}catch(e){URL.revokeObjectURL(candidate);throw e;}
 }catch(e){console.warn('[PicSpeak World] Using lightweight background',e);}
}
function sync(){
 const active=homeActive();
 home.classList.toggle('ps-world-paused',!active||reduced);
 if(active){
  if(!starsReady){starField();starsReady=true;}
  if(!loaded&&!loading)makeGlobe();
  if(!hdStarted&&!compact&&!saveData){if('requestIdleCallback'in window)window.requestIdleCallback(()=>{if(homeActive())highDefinition();},{timeout:2200});else setTimeout(()=>{if(homeActive())highDefinition();},900);}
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
