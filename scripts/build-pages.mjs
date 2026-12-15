// Phase 8: build a strictly static, provider-independent PicSpeak site.
import {execFileSync} from 'node:child_process';
import {mkdir,rm,copyFile,readFile,writeFile,lstat} from 'node:fs/promises';
import {resolve,dirname,extname} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.cwd(),out=resolve(root,'dist-pages');
const tracked=execFileSync('git',['ls-files','-z'],{maxBuffer:16*1024*1024}).toString().split('\0').filter(Boolean);
const folders=new Set(['assets','data','css','js','bridge','blog']);
const extensions=new Set(['.html','.css','.js','.mjs','.json','.webp','.png','.jpg','.jpeg','.gif','.avif','.svg','.ico','.mp3','.wav','.ogg','.m4a','.mp4','.webm','.woff','.woff2','.ttf','.otf','.bin','.txt','.xml','.webmanifest','.pdf','.wasm','.vtt']);
const rootExtensions=new Set(['.html','.css','.js','.mjs','.webp','.png','.jpg','.jpeg','.gif','.svg','.ico','.webmanifest']);
const rootNames=new Set(['robots.txt','sitemap.xml','ads.txt','manifest.json','browserconfig.xml']);
const isPrivate=parts=>parts.some(x=>x.startsWith('.')||/^(?:node_modules|tests?|scripts?|supabase|functions|api|dist|dist-pages|private|secrets?|credentials?|backups?|admin|server)$/i.test(x)||/(?:^|[-_.])(?:secret|credentials|private[-_]key|service[-_]role|password|\.env)(?:[-_.]|$)/i.test(x));
function publicPath(path){
 const parts=path.split('/');
 if(isPrivate(parts)||parts.some(p=>!p||p==='..'||p==='.')||path.includes('\\'))return false;
 if(parts.length===1)return rootNames.has(path)||rootExtensions.has(extname(path).toLowerCase());
 return folders.has(parts[0])&&extensions.has(extname(path).toLowerCase());
}
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const entries=[],excluded=new Set();
for(const path of tracked){
 if(!publicPath(path)){excluded.add(path.split('/')[0]);continue;}
 const src=resolve(root,path),dst=resolve(out,path);
 if(!dst.startsWith(out+'/'))throw Error('Invalid path: '+path);
 const info=await lstat(src);
 if(!info.isFile()||info.isSymbolicLink())throw Error('Not a regular asset: '+path);
 if(info.size>25*1024*1024)throw Error('Cloudflare Pages 25 MiB limit: '+path);
 await mkdir(dirname(dst),{recursive:true});await copyFile(src,dst);
 entries.push({path,bytes:info.size});
}
// Pages-only lesson fingerprints: keep original URLs and Vercel source files unchanged.
const lessonPath=/^data\/(?:theme_catalog|oralquest_list|mosaic_list|detective_list|story_list|synonyms|snapshot_grammar_index)\.json$|^data\/(?:themes|oralquest|mosaic|detective|stories|picflash)\/[A-Za-z0-9_-]+\.json$/;
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
const versions={};
for(const entry of entries){
 if(lessonPath.test(entry.path)){
   const text=(await readFile(resolve(out,entry.path),'utf8')).replace(/^\uFEFF/,'');
   versions['/'+entry.path]=digest(text);
 }
}
const loaderEntry=entries.find(e=>e.path==='js/public-lesson-cache.js');
if(!loaderEntry)throw Error('Missing public lesson loader');
const loaderPath=resolve(out,loaderEntry.path);
const loader='globalThis.PICSPEAK_LESSON_VERSIONS='+JSON.stringify(versions)+';\n'+await readFile(loaderPath,'utf8');
await writeFile(loaderPath,loader);
loaderEntry.bytes=Buffer.byteLength(loader);
const loaderVersion=digest(loader);
for(const entry of entries.filter(e=>e.path.endsWith('.html'))){
 const p=resolve(out,entry.path),html=await readFile(p,'utf8');
 const updated=html.replace(/(\b(?:src)=["'](?:\.\/|\/)?js\/public-lesson-cache\.js)(?:\?[^"']*)?(["'])/g,(_,prefix,quote)=>prefix+'?v='+loaderVersion+quote);
 if(updated!==html){await writeFile(p,updated);entry.bytes=Buffer.byteLength(updated);}
}
if(entries.some(e=>e.bytes>25*1024*1024))throw Error('Generated asset exceeds Pages file limit');
console.log('Versioned public lesson JSON files: '+Object.keys(versions).length);
// Phase 9D: ensure changed speech/scoring scripts cannot remain stale on Pages.
for(const name of ['js/speech.js','js/scoring.js','js/main.js','js/oralquest_game.js','bridge/copeak-lms-bridge.js']){
 const fingerprint=createHash('sha256').update(await readFile(resolve(out,name))).digest('hex');
 for(const entry of entries.filter(e=>e.path.endsWith('.html'))){
  const p=resolve(out,entry.path),html=await readFile(p,'utf8');
  const updated=html.replace(/(\bsrc=["'](?:\.\/|\/)?(?:js\/(?:speech|scoring|main|oralquest_game)\.js|bridge\/copeak-lms-bridge\.js))(?:\?[^"']*)?(["'])/g,(all,prefix,quote)=>prefix.endsWith(name)?prefix+'?v='+fingerprint+quote:all);
  if(updated!==html){await writeFile(p,updated);entry.bytes=Buffer.byteLength(updated);}
 }
}
// Phase 9-C: opt-in versioned public media, on-demand client-side cache only.
const mediaPath=/^assets\/(?:images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|avif|svg)|home\/main-hd\.\d{2}\.bin)$/i;
const mediaManifest={};
for(const entry of entries){
 if(entry.bytes>0&&entry.bytes<=512*1024&&mediaPath.test(entry.path)){
  mediaManifest['/'+entry.path]=[createHash('sha256').update(await readFile(resolve(out,entry.path))).digest('hex'),entry.bytes];
 }
}
const configEntry=entries.find(e=>e.path==='js/public-media-config.js');
const resolverEntry=entries.find(e=>e.path==='js/public-media.js');
if(!configEntry||!resolverEntry)throw Error('Missing public media scripts');
const configPath=resolve(out,configEntry.path);
const map=Object.fromEntries(Object.entries(mediaManifest).map(([p,v])=>[p,v[0]]));
const config=await readFile(configPath,'utf8')+'\nif(!new URLSearchParams(location.search).has("copeak_assignment")&&!new URLSearchParams(location.hash.slice(1)).has("copeak_assignment")){window.PICSPEAK_MEDIA_VERSIONS='+JSON.stringify(map)+';}\n';
await writeFile(configPath,config);configEntry.bytes=Buffer.byteLength(config);
const configHash=digest(config),resolverHash=createHash('sha256').update(await readFile(resolve(out,resolverEntry.path))).digest('hex');
const workerPath='picspeak-media-sw.js',registerPath='js/picspeak-media-register.js';
const worker='self.PICSPEAK_MEDIA_MANIFEST='+JSON.stringify(mediaManifest)+';\n'+await readFile(resolve(root,'scripts/pages-media-sw.js'),'utf8');
const register=await readFile(resolve(root,'scripts/pages-media-register.js'),'utf8');
for(const [path,content] of [[workerPath,worker],[registerPath,register]]){
 await writeFile(resolve(out,path),content);entries.push({path,bytes:Buffer.byteLength(content)});
}
for(const entry of entries.filter(e=>e.path.endsWith('.html'))){
 const p=resolve(out,entry.path),html=await readFile(p,'utf8');
 let updated=html.replace(/(\bsrc=["'](?:\.\/|\/)?js\/public-media-config\.js)(?:\?[^"']*)?(["'])/g,(_,prefix,quote)=>prefix+'?v='+configHash+quote)
 .replace(/(\bsrc=["'](?:\.\/|\/)?js\/public-media\.js)(?:\?[^"']*)?(["'])/g,(_,prefix,quote)=>prefix+'?v='+resolverHash+quote);
 if(['play.html','story.html','picflash.html'].includes(entry.path)){
  if(!/<\/body>/i.test(updated))throw Error('Missing body close: '+entry.path);
  updated=updated.replace(/<\/body>/i,'<script src="/'+registerPath+'?v='+digest(register)+'" defer></script></body>');
 }
 if(updated!==html){await writeFile(p,updated);entry.bytes=Buffer.byteLength(updated);}
}
if(entries.some(e=>e.bytes>25*1024*1024))throw Error('Generated media asset exceeds Pages file limit');
console.log('Versioned cacheable public media: '+Object.keys(mediaManifest).length);
const paths=new Set(entries.map(e=>e.path));
for(const path of ['index.html','play.html','story.html','picflash.html','bridge/copeak-lms-bridge.js','js/public-lesson-cache.js','js/public-media.js','data/theme_catalog.json']){
 if(!paths.has(path))throw Error('Required file missing: '+path);
}
const headers=`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/images/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=3600
/assets/home/*
  Cache-Control: public, max-age=86400
/assets/picspeaklogo.png
  Cache-Control: public, max-age=86400
/data/*
  Cache-Control: public, max-age=300, stale-while-revalidate=60
/css/*
  Cache-Control: public, max-age=300
/js/*
  Cache-Control: public, max-age=300
/bridge/*
  Cache-Control: public, max-age=300
/picspeak-media-sw.js
  Cache-Control: no-cache
`;
await writeFile(resolve(out,'_headers'),headers);
if(!paths.has('404.html')){
 await writeFile(resolve(out,'404.html'),'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PicSpeak | 404</title><body><main><h1>ページが見つかりません</h1><p>教材のURLをご確認ください。</p><a href="/">PicSpeak Home</a></main></body></html>');
 entries.push({path:'404.html',bytes:(await lstat(resolve(out,'404.html'))).size});
}
entries.push({path:'_headers',bytes:Buffer.byteLength(headers)});
if(entries.length>20000)throw Error('Cloudflare Pages Free 20,000 file limit exceeded');
const sorted=entries.sort((a,b)=>b.bytes-a.bytes);
console.log(JSON.stringify({files:entries.length,totalBytes:entries.reduce((n,e)=>n+e.bytes,0),largest:sorted.slice(0,5),htmlPages:entries.filter(e=>e.path.endsWith('.html')).map(e=>e.path),excludedRoots:[...excluded].sort(),providerFunctions:0},null,2));
console.log('Static output: dist-pages. No upload, Worker, R2, or server credentials required.');
