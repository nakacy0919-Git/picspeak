import {readFile,stat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
const pages=['resources.html','visual-learning.html','app-teaching-guide.html','about.html','teaching.html','research.html','tools.html','privacy.html'];
const errors=[], checked=new Set(), root=process.cwd();
const get=async p=>readFile(resolve(root,p),'utf8');
const exists=async p=>{try{return (await stat(resolve(root,p))).isFile()}catch{return false}};
for(const page of pages){
 const html=await get(page);
 if(!/<title>[^<]+<\/title>/i.test(html))errors.push(page+': missing title');
 if(!/<meta[^>]+name="viewport"/i.test(html))errors.push(page+': missing viewport');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 if(new Set(ids).size!==ids.length)errors.push(page+': duplicate IDs');
 for(const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
  const raw=m[1].replace(/&amp;/g,'&');
  if(/^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(raw))continue;
  const [url,fragment]=raw.split('#'), path=url.split('?')[0];
  const target=path?path==='/'?'index.html':path.startsWith('/')?path.slice(1):resolve(dirname(page),path).slice(root.length+1):page;
  checked.add(target);
  if(!await exists(target)){errors.push(page+': missing '+target);continue}
  if(fragment&&target.endsWith('.html')&&!(await get(target)).includes('id="'+fragment+'"')&&!(await get(target)).includes("id='"+fragment+"'"))errors.push(page+': missing anchor '+raw);
 }
}
const sitemap=await get('sitemap.xml');
for(const m of sitemap.matchAll(/<loc>https:\/\/www\.pic-speak-story\.com\/([^<]*)<\/loc>/g)){const p=m[1]||'index.html';if(!await exists(p))errors.push('sitemap: missing '+p)}
for(const p of ['resources.html','visual-learning.html','app-teaching-guide.html','about.html','teaching.html','research.html']){if(!sitemap.includes('https://www.pic-speak-story.com/'+p))errors.push('sitemap: missing URL '+p)}
for(const p of ['js/education-library.js','js/visual-learning.js','js/app-teaching-guide.js','js/education-portfolio.js','js/teaching-practice.js']){try{execFileSync(process.execPath,['--check',p],{stdio:'pipe'})}catch{errors.push(p+': syntax error')}}
console.log(JSON.stringify({pages:pages.length,localTargets:checked.size,errors},null,2));if(errors.length)process.exitCode=1;
