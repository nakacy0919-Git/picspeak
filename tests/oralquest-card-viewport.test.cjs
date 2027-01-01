// Run against a static server serving the checkout, with Playwright + Chromium.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {lessons}=require('../data/oralquest_master.json');
const base=process.env.ORALQUEST_TEST_URL||'http://127.0.0.1:8765/oralquest.html';
(async()=>{
 const {buildSteps}=await import('../js/oralquest_exam.js');
 const samples=['3','p2','p2plus','2','p1'].map(g=>{
  const list=lessons.filter(l=>l.practice_ready&&l.grade===g);
  return list.reduce((best,l)=>(l.passage_en?.length||0)>(best.passage_en?.length||0)?l:best,list[0]);
 });
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const [width,height] of [[1774,887],[1180,680],[768,900],[390,650],[844,340]]){
   for(const lesson of samples){
    const page=await browser.newPage({viewport:{width,height}});
    await page.addInitScript(()=>{
     window.speechSynthesis.cancel=()=>{};window.speechSynthesis.speak=()=>{};
     window.SpeechRecognition=class {
      start(){setTimeout(()=>{this.onstart?.();this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:'I like reading books because it is fun.'}],{isFinal:true})]})},20)}
      stop(){setTimeout(()=>this.onend?.(),10)}
      abort(){}
     };
    });
    await page.goto(base);
    await page.locator('#cards .lesson').first().waitFor();
    await page.locator('[data-grade="'+lesson.grade+'"]').click();
    await page.locator('#search').fill(lesson.id);
    await page.locator('[data-lesson="'+lesson.id+'"]').click();
    const fits=async(selector)=>{
     const b=await page.locator(selector).boundingBox();
     assert.ok(b&&b.width>0&&b.height>0&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=height+1,
       JSON.stringify({grade:lesson.grade,width,height,selector,b}));
    };
    for(const step of buildSteps(lesson)){
     await page.locator('.question-head h2').waitFor();
     assert.equal(await page.locator('.question-head h2').textContent(),step.title);
     await fits('#prompt');await fits('#control');
     if(step.text||step.image){
      await page.waitForFunction(()=>document.querySelector('.held-card-photo')?.naturalWidth>0&&document.querySelector('.held-card')?.clientWidth>0);
      assert.equal(await page.locator('.held-card-photo').getAttribute('src'),'assets/images/oralquest/held-exam-card.webp');
      await fits('.held-card');
      if(step.text){
       assert.equal(await page.locator('.held-title').textContent(),lesson.title_en);
       assert.equal(await page.locator('.held-copy .passage').textContent(),step.text);
       const clipped=await page.locator('.held-copy').evaluate(el=>el.scrollHeight>el.clientHeight+1);
       if(clipped)assert.ok(await page.locator('#zoom-image').isVisible());
      }else assert.ok(await page.locator('#zoom-image').isVisible());
     }else assert.equal(await page.locator('.held-card-photo').count(),0);
     if(step.type==='prep'){await page.locator('#control').click();continue;}
     await fits('#transcript');
     await page.locator('#control').click();
     await page.waitForFunction(()=>document.querySelector('#control')?.textContent.includes('FINISH'));
     await page.waitForFunction(()=>document.querySelector('#transcript')?.textContent.includes('reading books'));
     await page.locator('#control').click();
     await page.waitForFunction(()=>document.querySelector('#control')?.textContent.includes('NEXT'));
     if(await page.locator('#mission-next').count())await page.locator('#mission-next').click();
     else await page.locator('#control').click();
    }
    await page.locator('.report').waitFor();
    console.log('PASS',lesson.grade,width,height);
    await page.close();
   }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
