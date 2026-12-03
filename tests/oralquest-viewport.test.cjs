// Local browser regression: run with a static server serving the repository.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.ORALQUEST_TEST_URL || 'http://127.0.0.1:8765/oralquest.html';
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const [width,height] of [[1180,680],[768,900],[390,650],[360,540],[844,340]]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.addInitScript(()=>{
    window.speechSynthesis.cancel=()=>{};window.speechSynthesis.speak=()=>{};
    class FakeRecognition{
     start(){setTimeout(()=>{this.onstart?.();this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:'I like reading books because it is fun.'}],{isFinal:true})]})},20)}
     stop(){setTimeout(()=>this.onend?.(),10)}
     abort(){}
    }
    window.SpeechRecognition=FakeRecognition;
   });
   await page.goto(base);
   await page.locator('#cards .lesson').first().waitFor();
   async function fits(selector){
    const stats=await page.evaluate(sel=>{const el=document.querySelector(sel),r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollHeight}},selector);
    assert.ok(stats.top>=-1&&stats.left>=-1&&stats.bottom<=height+1&&stats.right<=width+1&&stats.scroll<=height+1,JSON.stringify({width,height,selector,stats}));
   }
   await fits('#cards');await fits('.pagination');await fits('#search');
   const first=await page.locator('.lesson').first().getAttribute('data-lesson');
   await page.locator('#next-page').click();assert.notEqual(await page.locator('.lesson').first().getAttribute('data-lesson'),first);
   await page.locator('[data-grade="p2plus"]').click();
   await page.locator('#search').fill('book');assert.equal(await page.locator('.lesson').count(),1);
   await page.locator('.lesson').click();await fits('#control');await page.locator('#control').click();
   for(let i=0;i<10;i++){
    if(await page.locator('.report').count())break;
    await fits('#control');
    const control=page.locator('#control');
    if((await control.innerText()).includes('準備完了')){await control.click();continue;}
    await control.click();await page.waitForFunction(()=>document.querySelector('#control')?.textContent.includes('FINISH'));
    await page.waitForFunction(()=>document.querySelector('#transcript')?.textContent.includes('reading books'));
    await fits('#transcript');await control.click();
    await page.waitForFunction(()=>document.querySelector('#control')?.textContent.includes('NEXT'));
    assert.equal(await page.locator('#listen').isDisabled(),true);
    const mission=page.locator('#mission-result');
    if(await mission.count()){await fits('.mission-actions');assert.ok(await mission.locator('.mission-score-box strong').isVisible());await mission.locator('#mission-next').click();}else await control.click();
   }
   await page.locator('.report').waitFor();await fits('.report-nav');
   assert.equal(await page.locator('.score-row').count(),await page.locator('.score-row [role="meter"]').count());
   assert.ok(await page.locator('.answer-preview').first().textContent().then(s=>s.includes('reading books')));
   if(width>=700&&width>height){const box=await page.locator('.score-list').evaluate(el=>({scroll:el.scrollHeight,height:el.clientHeight}));assert.ok(box.scroll<=box.height+1,JSON.stringify(box));}
   await page.locator('#focus-review').click();assert.ok(await page.locator('#review').evaluate(d=>d.open));await page.locator('#close-review').click();
   await page.locator('[data-result]').first().click();await fits('.report-detail');
   await page.locator('[data-tab="model"]').click();await fits('.report-detail');
   await page.locator('#practice').click();await page.waitForFunction(()=>document.querySelector('#practice-text')?.textContent.includes('reading books'));await page.locator('#practice').click();await page.waitForFunction(()=>document.querySelector('#accuracy')?.textContent.includes('1回目'));
   await page.locator('#close-review').click();
   console.log('PASS',width,height);
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
