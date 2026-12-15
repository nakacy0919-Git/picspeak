// Local, isolated browser transfer measurement. No student data or production requests.
const {chromium}=require('playwright'),{servePages}=require('./pages-local-server.cjs'),fs=require('node:fs');
const assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync('dist-pages/'+p,'utf8'));
const cases=[
 ['snapshot','/play','theme_l2_024','data/themes/theme_l2_024.json'],
 ['mosaic','/play',read('data/mosaic_list.json')[0].id],
 ['detective','/play',read('data/detective_list.json')[0].id],
 ['oralquest','/play',read('data/oralquest_list.json')[0].id],
 ['story','/story',read('data/story_list.json')[0]],
 ['picflash','/picflash',read('data/picflash/categories.json')[0].id]
];
function diff(a,b){
 const groups={html:{requests:0,bytes:0},json:{requests:0,bytes:0},media:{requests:0,bytes:0},script:{requests:0,bytes:0},other:{requests:0,bytes:0}};
 for(const [p,x] of Object.entries(b)){const old=a[p]||{requests:0,bytes:0};const k=p.startsWith('/data/')?'json':p.startsWith('/assets/')?'media':/\.(?:js|mjs|css)$/.test(p)?'script':p==='/'||!p.split('/').at(-1).includes('.')?'html':'other';groups[k].requests+=x.requests-old.requests;groups[k].bytes+=x.bytes-old.bytes;}
 return groups;
}
(async()=>{const server=await servePages('dist-pages');let browser;
 try{
 browser=await chromium.launch();const results=[];
 for(const [mode,route,id] of cases){
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  try{
   await ctx.addInitScript(()=>{class Fake{start(){}stop(){}abort(){}}window.SpeechRecognition=Fake;window.webkitSpeechRecognition=Fake;});
   const hosts=new Map();
   await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===server.base)return r.continue();hosts.set(u.hostname,(hosts.get(u.hostname)||0)+1);if(u.hostname==='cdn.tailwindcss.com')return r.fulfill({contentType:'text/javascript',body:'window.tailwind={config:{}}'});return r.abort();});
   const page=await ctx.newPage();
   async function visit(){
    await page.goto(server.base+route,{waitUntil:'domcontentloaded'});
    if(route==='/play'){
     await page.waitForFunction(()=>window.appState&&window.startGameWithTheme);
     await page.evaluate(async({mode,id})=>{window.appState.selectedMode=mode;window.appState.selectedLevel='elementary';window.appState.customTimeLimit=30;window.tempSelectedThemeId=id;await window.startGameWithTheme(id);},{mode,id});
     await page.waitForFunction(()=>window.currentTheme);
    }else if(mode==='story'){
     await page.waitForFunction(()=>window.storyList?.length>0);await page.evaluate(id=>{window.storyState.currentStoryId=id;window.selectStoryMode('retelling');},id);await page.waitForFunction(()=>window.storyState.currentStory);
    }else{
     await page.waitForFunction(()=>window.CATEGORIES_DATA?.length>0&&document.querySelector('.pf-lang-cb[value="en-US"]'));
     await page.evaluate(()=>{const cb=document.querySelector('.pf-lang-cb[value="en-US"]');cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.pf-mode-btn[data-mode="practice"]').click();document.querySelector('#pf-category-grid button').click();});
     await page.waitForFunction(()=>document.querySelector('#pf-practice-grid img'));
    }
    // Fixed observation window for lazy assets; not a latency benchmark.
    await page.waitForTimeout(1500);
   }
   const a=server.snapshot();await visit();const b=server.snapshot();await visit();const c=server.snapshot();
   const result={mode,cold:diff(a,b),repeat:diff(b,c),externalBlocked:Object.fromEntries(hosts)};
   results.push(result);console.log('TRAFFIC '+JSON.stringify(result));
   assert.equal([...hosts.keys()].some(x=>x.endsWith('.supabase.co')),false,'public mode contacted DB');
  }finally{await ctx.close();}
 }
 console.log('TRAFFIC_SUMMARY '+JSON.stringify(results)); 
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
