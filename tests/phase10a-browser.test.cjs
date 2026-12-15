const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {servePages}=require('../scripts/pages-local-server.cjs');
const root=path.resolve('dist-pages');
const json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
let server,browser;
test.before(async()=>{server=await servePages(root);browser=await chromium.launch({headless:true,args:['--no-sandbox']});});
test.after(async()=>{await browser?.close();await server?.close();});
async function fixture(){
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const page=await context.newPage(),errors=[],alerts=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',async d=>{alerts.push(d.message());await d.dismiss();});
 // Prevent real analytics, ads, speech-provider and DB requests. Tailwind is
 // stubbed because these are JS/data smoke tests, not visual layout tests.
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin===server.base)return route.continue();
  external.push({host:u.hostname,method:route.request().method()});
  if(u.hostname==='cdn.tailwindcss.com')return route.fulfill({contentType:'text/javascript',body:'window.tailwind={config:{}};'});
  return route.abort();
 });
 return {context,page,errors,alerts,external,close:async()=>context.close(),verify(){
  assert.deepEqual(errors,[],'uncaught browser errors');
  assert.deepEqual(alerts,[],'unexpected dialogs');
  assert.equal(external.some(x=>x.host.endsWith('.supabase.co')),false,'ordinary use must not attempt DB traffic');
 }};
}
async function open(page,route){const response=await page.goto(server.base+route,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);}
async function ready(page){await page.waitForFunction(()=>typeof window.startGameWithTheme==='function'&&window.appState);}
// Pages extensionless routes and legacy redirects are tested against the local emulator.
test('legacy and clean routes; missing files return 404',async()=>{
 const f=await fixture();try{
  for(const route of ['/play','/story','/picflash']){
   const response=await f.context.request.get(server.base+route+'.html');
   assert.equal(response.status(),200);assert.equal(new URL(response.url()).pathname,route);
  }
  assert.equal((await f.context.request.get(server.base+'/not-a-real-lesson.json')).status(),404);
 }finally{await f.close();}
});
for(const [mode,id,view] of [
 ['snapshot','theme_l2_024','view-play'],
 ['mosaic',json('data/mosaic_list.json')[0].id,'view-play'],
 ['detective',json('data/detective_list.json')[0].id,'view-play'],
 ['oralquest',json('data/oralquest_list.json')[0].id,'view-oralquest']
]){
 test(mode+' loads real lesson data and enters its game view',async()=>{
  const f=await fixture();try{
   await open(f.page,'/play');await ready(f.page);
   await f.page.evaluate(async({mode,id})=>{
    window.appState.selectedMode=mode;window.appState.selectedLevel='elementary';window.appState.customTimeLimit=30;
    window.tempSelectedThemeId=id;await window.startGameWithTheme(id);
   },{mode,id});
   await f.page.waitForFunction(({view})=>window.currentTheme&&!document.getElementById(view).classList.contains('hidden'),{view});
   assert.ok(await f.page.evaluate(()=>Boolean(window.currentTheme)));
   if(mode==='snapshot'){
    const actual=await f.page.evaluate(()=>{
     const t=window.currentTheme,l='elementary',text=t.scoringData[l].sentences.slice(0,4).map(s=>s.text).join(' ');
     const r=window.getSnapshotFinalResult(text,t,l,30);return {completion:r.completionRate,words:r.words};
    });
    assert.equal(actual.completion,100);assert.ok(actual.words>0);
   }
   f.verify();
  }finally{await f.close();}
 });
}
test('story catalog and selected retelling lesson load',async()=>{
 const f=await fixture();try{
  await open(f.page,'/story');
  await f.page.waitForFunction(()=>window.storyList?.length>0&&document.querySelector('#story-grid img'));
  assert.equal(await f.page.evaluate(()=>window.storyList.length),json('data/story_list.json').length);
  await f.page.evaluate(()=>{window.storyState.currentStoryId=window.storyList[0].id;window.selectStoryMode('retelling');});
  await f.page.waitForFunction(()=>window.storyState.currentStory?.scenes?.length>0);
  f.verify();
 }finally{await f.close();}
});
test('picflash catalog and actual practice cards load',async()=>{
 const f=await fixture();try{
  await open(f.page,'/picflash');await f.page.waitForFunction(()=>window.CATEGORIES_DATA?.length>0&&document.querySelector('#pf-category-grid button'));
  await f.page.evaluate(()=>{const en=document.querySelector('.pf-lang-cb[value="en-US"]');en.checked=true;en.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.pf-mode-btn[data-mode="practice"]').click();document.querySelector('#pf-category-grid button').click();});
  await f.page.waitForFunction(()=>document.querySelector('#pf-practice-grid img')&&!document.getElementById('view-picflash-practice').classList.contains('hidden'));
  f.verify();
 }finally{await f.close();}
});
test('real Chromium IndexedDB and service worker reuse on isolated same-origin page',async()=>{
 const context=await browser.newContext();try{
  const page=await context.newPage();
  // No network interception here: routing can disable the Chromium HTTP cache.
  // A blank local 404 page has no analytics, CDN or competing image preloads.
  await page.goto(server.base+'/phase10-cache-probe');
  await page.addScriptTag({url:server.base+'/js/public-lesson-cache.js'});
  await page.addScriptTag({url:server.base+'/js/public-media-config.js'});
  await page.addScriptTag({url:server.base+'/js/public-media.js'});
  await page.evaluate(()=>navigator.serviceWorker.register('/picspeak-media-sw.js',{scope:'/'}));
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const lesson='/data/themes/theme_l2_128.json';
  const before=server.count(lesson);
  await page.evaluate(p=>window.picSpeakLoadPublicJson(p),lesson);
  const cold=server.count(lesson);assert.equal(cold-before,1);
  await page.reload();
  await page.addScriptTag({url:server.base+'/js/public-lesson-cache.js'});
  await page.addScriptTag({url:server.base+'/js/public-media-config.js'});
  await page.addScriptTag({url:server.base+'/js/public-media.js'});
  await page.evaluate(p=>window.picSpeakLoadPublicJson(p),lesson);
  assert.equal(server.count(lesson),cold,'persistent lesson reuse');
  const image=await page.evaluate(()=>{
   const p=Object.keys(window.PICSPEAK_MEDIA_VERSIONS).find(x=>x.includes('/images/l2_128.webp'))||Object.keys(window.PICSPEAK_MEDIA_VERSIONS).find(x=>x.endsWith('.webp'));
   return {path:p,url:window.picSpeakMediaUrl(p)};
  });
  assert.ok(image.url.includes('?psv='));
  const first=server.count(image.path);
  await page.evaluate(async u=>{const r=await fetch(u);if(!r.ok)throw Error('image fetch failed');await r.arrayBuffer();},image.url);
  await page.waitForFunction(async u=>Boolean(await (await caches.open('picspeak-public-media-v1')).match(new URL(u,location.href).href)),image.url);
  const second=server.count(image.path);assert.equal(second-first,1);
  await page.evaluate(async u=>{const r=await fetch(u);await r.arrayBuffer();},image.url);
  assert.equal(server.count(image.path),second,'second image request must not reach local origin');
  console.log('CACHE_PROBE '+JSON.stringify({lessonCold:1,lessonWarm:0,imageCold:1,imageWarm:0}));
 }finally{await context.close();}
});
