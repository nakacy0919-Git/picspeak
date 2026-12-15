const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit,devices}=require('playwright');
const {servePages}=require('../scripts/pages-local-server.cjs');
const css=fs.readFileSync(process.env.PICSPEAK_LAYOUT_CSS,'utf8');
let server;
test.before(async()=>{server=await servePages('dist-pages');});
test.after(async()=>{await server?.close();});
const configs=[
 {name:'PC Chromium',engine:chromium,options:{viewport:{width:1280,height:800}}},
 {name:'iPad WebKit landscape',engine:webkit,options:{...devices['iPad (gen 7) landscape'],viewport:{width:1080,height:810}}},
 {name:'iPad WebKit portrait',engine:webkit,options:{...devices['iPad (gen 7)'],viewport:{width:810,height:1080}}}
];
for(const c of configs)test(c.name+' responsive Snapshot controls and 3 speech attempts',async()=>{
 const browser=await c.engine.launch();
 try{
 const context=await browser.newContext(c.options);
 await context.addInitScript(()=>{
  class FakeRecognition{
   start(){this.onstart?.();}
   stop(){this.onend?.();}
   abort(){this.onend?.();}
  }
  window.SpeechRecognition=FakeRecognition;window.webkitSpeechRecognition=FakeRecognition;
  if(window.speechSynthesis){window.speechSynthesis.speak=()=>{};window.speechSynthesis.cancel=()=>{};}
 });
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===server.base)return route.continue();
  if(url.hostname==='cdn.tailwindcss.com'){
   // Test-only generated Tailwind v3 utilities; no external traffic.
   const body='window.tailwind={config:{}};var s=document.createElement("style");s.textContent='+JSON.stringify(css)+';document.head.appendChild(s);';
   return route.fulfill({contentType:'text/javascript',body});
  }
  return route.abort();
 });
 const page=await context.newPage(),errors=[],dialogs=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
 await page.goto(server.base+'/play',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.appState&&typeof window.startGameWithTheme==='function');
 async function load(){
  await page.evaluate(async()=>{window.appState.selectedMode='snapshot';window.appState.selectedLevel='elementary';window.appState.customTimeLimit=30;window.tempSelectedThemeId='theme_l2_024';await window.startGameWithTheme('theme_l2_024');});
  await page.waitForFunction(()=>window.currentTheme&&!document.getElementById('view-play').classList.contains('hidden'));
 }
 await load();
 for(let i=0;i<3;i++){
  const bounds=await page.locator('#btn-start-turn').evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,w:innerWidth,h:innerHeight};});
  assert.ok(bounds.width>0&&bounds.height>0&&bounds.left>=-2&&bounds.right<=bounds.w+2&&bounds.top>=-2&&bounds.bottom<=bounds.h+2,JSON.stringify({device:c.name,bounds}));
  const res=await page.evaluate(()=>{
   const started=window.startSpeech();const r=window.myRecognition;
   const text=window.currentTheme.scoringData.elementary.sentences[0].text;
   r.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:true})]});
   return {started,continuous:r.continuous,ios:window.isIOS,transcript:window.rawTranscriptForCounting};
  });
  assert.equal(res.started,true);assert.equal(res.continuous,!res.ios);assert.ok(res.transcript.trim());
  await page.evaluate(async()=>{await window.finishSnapshotSpeech();});
  assert.equal(await page.evaluate(()=>window.isRecording),false);
  await load();
  assert.equal(await page.evaluate(()=>window.rawTranscriptForCounting),'');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);
 await context.close();
 }finally{await browser.close();}
});
