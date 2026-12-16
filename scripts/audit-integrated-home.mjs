import {chromium,webkit} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base='http://127.0.0.1:4173/';
const sizes=[['desktop',1920,1080],['laptop',1366,768],['ipad-landscape',1180,820],['ipad-portrait',820,1180],['mobile',390,844]];
const failures=[],results=[];
await mkdir('audit-output',{recursive:true});
for(const [engine,driver] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await driver.launch({headless:true});
 try{
  for(const [name,width,height] of sizes){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   const errors=[],badLocal=[],assets=new Set();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(!r.url().startsWith(base))return;if(r.status()>=400)badLocal.push(r.status()+' '+r.url());else if(r.ok())assets.add(new URL(r.url()).pathname);});
   const check=(test,ok,detail)=>{const row={engine,name,test,ok,detail};results.push(row);if(!ok)failures.push(row)};
   try{
    await page.goto(base,{waitUntil:'load',timeout:30000});
    await page.waitForFunction(()=>!document.documentElement.classList.contains('sk-logo-loading'),{},{timeout:10000});
    for(const lang of ['ja','en']){
     await page.locator('[data-sk-lang="'+lang+'"]').click();
     const state=await page.evaluate(()=>{
      const root=document.documentElement, footer=document.querySelector('.sk-footer');
      const logos=[...document.querySelectorAll('[data-sk-logo]')];
      return {lang:root.lang,w:root.scrollWidth,h:root.scrollHeight,vw:root.clientWidth,vh:root.clientHeight,footerBottom:footer.getBoundingClientRect().bottom,logos:logos.length,visibleLogos:logos.filter(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.visibility==='visible'&&s.display!=='none'&&s.backgroundImage!=='none'&&r.width>0&&r.height>0}).length,orbs:document.querySelectorAll('.sk-orb').length,heroLoaded:document.querySelector('.sk-hero-photo').naturalWidth>0,otherLanguageHidden:getComputedStyle(document.querySelector('#sk-title .sk-'+(root.lang==='en'?'ja':'en'))).display==='none'};
     });
     check(lang+' horizontal fit',state.w<=state.vw+2,state);
     if(name!=='mobile')check(lang+' one-screen layout',state.h<=state.vh+2&&state.footerBottom<=state.vh+2,state);
     check(lang+' language switch',state.lang===lang&&state.otherLanguageHidden,state);
     check(lang+' icon display',state.logos===31&&state.visibleLogos===31&&state.orbs===15,state);
     check(lang+' hero photo',state.heroLoaded,state);
     await page.screenshot({path:'audit-output/home-'+engine+'-'+name+'-'+lang+'.png',fullPage:true,animations:'disabled'});
    }
    for(const path of ['app-logo-atlas-v2.webp','editorial-photos-v2.webp','classroom-hero-v2.webp']){
     check('asset '+path,assets.has('/assets/portal/'+path));
    }
    await page.locator('#sk-search-open').click();
    const dialog=page.locator('#sk-search');
    check('search opens',await dialog.evaluate(el=>el.open));
    await page.locator('#sk-query').fill('Copeak');
    check('search matches',await page.locator('#sk-results li:not([hidden])').count()===1);
    await page.locator('#sk-query').fill('not-a-real-search-12345');
    check('search no results',await page.locator('#sk-empty').isVisible());
    await dialog.locator('button').click();
    check('search closes',!await dialog.evaluate(el=>el.open));
    const links=await page.locator('a[href]').evaluateAll(els=>[...new Set(els.map(a=>new URL(a.href)).filter(u=>u.origin===location.origin).map(u=>u.pathname+u.search+u.hash))]);
    for(const link of links){
     const url=new URL(link,base),response=await page.request.get(url.href);
     const ok=response.ok();
     let anchorOK=true;
     if(ok&&url.hash){const html=await response.text();const id=decodeURIComponent(url.hash.slice(1));anchorOK=html.includes('id="'+id+'"')||html.includes("id='"+id+"'");}
     check('local destination '+link,ok&&anchorOK,{status:response.status(),anchorOK});
    }
    check('no local failed responses',badLocal.length===0,badLocal);
    check('no uncaught JS exceptions',errors.length===0,errors);
   }catch(e){check('test execution',false,String(e))}
   finally{await page.close()}
  }
 }finally{await browser.close()}
}
await writeFile('audit-output/home-report.json',JSON.stringify({results,failures},null,2));
console.log(JSON.stringify({checks:results.length,failures},null,2));
if(failures.length)process.exitCode=1;
