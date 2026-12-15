// Phase 9F: deterministic arithmetic; never contacts production or a database.
import {readdir,readFile,stat} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
const GB=1e9, MiB=1024*1024;
export const budget={pagesFiles:20000,fileBytes:25*MiB,releaseBytes:200*MiB,generatedScriptBytes:256*1024,dbBytes:500*1e6,dbEgressBytes:5*GB,authMAU:50000};
export function project({dailyUsers=100000,days=30,attempts=5,classroomShare=.1,warmHit=.9,jsonPerDay=6,imagesPerDay=25,jsonMeanBytes=24000,mediaMeanBytes=115000,peakHourShare=.2,dbRowBytes=1024,saveResponseBytes=1024,refreshPerClassroomDay=4,refreshResponseBytes=4096,baselineDbBytes=0,baselineEgressBytes=0}={}){
 for(const [key,v] of Object.entries({dailyUsers,days,attempts,jsonPerDay,imagesPerDay,jsonMeanBytes,mediaMeanBytes,dbRowBytes,saveResponseBytes,refreshPerClassroomDay,refreshResponseBytes,baselineDbBytes,baselineEgressBytes})){if(!Number.isFinite(v)||v<0)throw Error('Invalid '+key);}
 for(const [key,v] of Object.entries({classroomShare,warmHit,peakHourShare})){if(!Number.isFinite(v)||v<0||v>1)throw Error('Invalid '+key);}
 const classroomDaily=dailyUsers*classroomShare;
 const generalDaily=dailyUsers-classroomDaily;
 // Classroom deliberately bypasses the new durable cache; count every requested resource there.
 const coldRequests=dailyUsers*(jsonPerDay+imagesPerDay);
 const newRequests=(generalDaily*(1-warmHit)+classroomDaily)*(jsonPerDay+imagesPerDay);
 const bytesPerDay=jsonPerDay*jsonMeanBytes+imagesPerDay*mediaMeanBytes;
 const writes=classroomDaily*attempts*days;
 const reads=classroomDaily*refreshPerClassroomDay*days;
 const dbGrowth=writes*dbRowBytes;
 const dbEgress=writes*saveResponseBytes+reads*refreshResponseBytes;
 return {dailyUsers,classroomDaily,attempts,days,warmHit,classroomShare,
   coldRequestsPerDay:Math.round(coldRequests),modeledRequestsPerDay:Math.round(newRequests),
   modeledPeakHourRequestsPerSecond:newRequests*peakHourShare/3600,
   coldLessonMediaGB:dailyUsers*bytesPerDay*days/GB,
   modeledLessonMediaGB:(generalDaily*(1-warmHit)+classroomDaily)*bytesPerDay*days/GB,
   monthlySaveRPCs:writes,monthlyRefreshRPCs:reads,
   modeledDbGrowthMB:dbGrowth/1e6,modeledDbEgressGB:dbEgress/GB,
   exceedsDbSize:baselineDbBytes+dbGrowth>budget.dbBytes,exceedsDbEgress:baselineEgressBytes+dbEgress>budget.dbEgressBytes,
   authMAULowerBound:classroomDaily,authMAUUpperBound:classroomDaily*days,
   note:'Estimates only. No measured traffic, latency or concurrency. Excludes app shell, worker update, browser HTTP cache, compression, ASR vendor, teacher/auth/token traffic, retries, other apps, database indexes and overhead. DB row and response sizes are assumptions.'};
}
async function walk(root,dir=root){
 const files=[];
 for(const ent of await readdir(dir,{withFileTypes:true})){
  const p=join(dir,ent.name);
  if(ent.isDirectory())files.push(...await walk(root,p));
  else if(ent.isFile())files.push({path:relative(root,p).replaceAll('\\','/'),bytes:(await stat(p)).size});
  else throw Error('Nonregular static asset: '+p);
 }
 return files;
}
export async function inventory(root){
 const files=await walk(root);
 const mediaSource=await readFile(join(root,'picspeak-media-sw.js'),'utf8');
 const map=JSON.parse(mediaSource.split('\n')[0].slice('self.PICSPEAK_MEDIA_MANIFEST='.length,-1));
 const lessonSource=await readFile(join(root,'js/public-lesson-cache.js'),'utf8');
 const lessons=JSON.parse(lessonSource.split('\n')[0].slice('globalThis.PICSPEAK_LESSON_VERSIONS='.length,-1));
 const lessonFiles=files.filter(f=>Object.hasOwn(lessons,'/'+f.path));
 const totalBytes=files.reduce((s,x)=>s+x.bytes,0);
 const largest=files.reduce((a,b)=>a.bytes>b.bytes?a:b,{bytes:0,path:''});
 const generated=files.filter(f=>['picspeak-media-sw.js','js/public-media-config.js','js/public-lesson-cache.js'].includes(f.path));
 const prohibited=files.filter(f=>/(^|\/)(?:_worker\.js|functions|api|supabase|node_modules|\.env)(\/|$)/i.test(f.path));
 const issues=[];
 if(files.length>budget.pagesFiles)issues.push('Pages free file count');
 if(largest.bytes>budget.fileBytes)issues.push('Pages free individual asset size');
 if(totalBytes>budget.releaseBytes)issues.push('project release growth budget');
 for(const f of generated)if(f.bytes>budget.generatedScriptBytes)issues.push('generated script budget: '+f.path);
 if(prohibited.length)issues.push('runtime or private files in static output');
 // A source audit can locate literal Vercel URLs, not prove actual browser traffic.
 const literalVercelRefs=[];
 for(const f of files.filter(f=>/\.(?:html|js|mjs|css)$/.test(f.path))){
  const body=await readFile(join(root,f.path),'utf8');
  for(const m of body.matchAll(/https?:\/\/[a-z0-9.-]+\.vercel\.app\b/gi)){
   const entry={file:f.path,host:new URL(m[0]).hostname};
   if(!literalVercelRefs.some(x=>x.file===entry.file&&x.host===entry.host))literalVercelRefs.push(entry);
  }
 }
 return {files:files.length,totalBytes,largest,generated,lessonCount:lessonFiles.length,mediaCount:Object.keys(map).length,jsonMeanBytes:lessonFiles.reduce((s,x)=>s+x.bytes,0)/Math.max(1,lessonFiles.length),mediaMeanBytes:Object.values(map).reduce((s,x)=>s+x[1],0)/Math.max(1,Object.keys(map).length),literalVercelRefs,issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const assets=await inventory(resolve('dist-pages'));
 const scenarios=[0,.01,.1,1].map(classroomShare=>project({...assets,classroomShare}));
 console.log(JSON.stringify({assumptions:{days:30,attemptsPerDay:5,lessonJsonPerDay:6,mediaPerDay:25,publicWarmHit:.9,busiestHourShare:.2,dbRowBytes:1024,saveResponseBytes:1024,refreshPerClassroomDay:4,refreshResponseBytes:4096},budget,assets,scenarios},null,2));
 if(process.argv.includes('--check')&&assets.issues.length)process.exitCode=1;
}
