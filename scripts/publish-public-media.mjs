// Run from the PicSpeak repository root with Node 20+ and AWS CLI v2.
// Default is a read-only inventory. --publish requires a dedicated PUBLIC bucket.
import { readdir, readFile, writeFile, mkdir, mkdtemp, copyFile, rm, stat } from 'node:fs/promises';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const root=process.cwd();
const digest=b=>createHash('sha256').update(b).digest('hex');
const allowed=/^(?:assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|avif|svg)|assets\/home\/main-hd\.\d{2}\.bin)$/i;
async function walk(dir){
  const result=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isSymbolicLink())continue;
    if(entry.isDirectory())result.push(...await walk(path));
    else if(entry.isFile())result.push(path);
  }
  return result;
}
const candidates=[...await walk(join(root,'assets/images')),...await walk(join(root,'assets/home'))];
const entries=[];
for(const file of candidates){
  const path=relative(root,file).split(sep).join('/');
  if(!allowed.test(path)||path.split('/').some(p=>p==='.'||p==='..'||!p))continue;
  const data=await readFile(file);
  entries.push({path,bytes:data.length,sha256:digest(data)});
}
entries.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
if(!entries.length)throw Error('No public assets found');
const release=digest(JSON.stringify(entries));
console.log(JSON.stringify({release,objects:entries.length,bytes:entries.reduce((n,e)=>n+e.bytes,0)},null,2));
if(!process.argv.includes('--publish'))process.exit(0);
const bucket=process.env.PICSPEAK_PUBLIC_BUCKET;
const endpoint=new URL(process.env.PICSPEAK_R2_ENDPOINT||'');
const origin=new URL(process.env.PICSPEAK_R2_PUBLIC_ORIGIN||'');
if(!bucket||!/^picspeak-public(?:-[a-z0-9-]+)?$/.test(bucket))throw Error('Use a dedicated picspeak-public bucket; never reuse a Classroom bucket');
if(endpoint.protocol!=='https:'||!/^([a-z0-9]+\.)+(r2\.cloudflarestorage\.com)$/.test(endpoint.hostname)||endpoint.pathname!=='/'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash)throw Error('Invalid R2 S3 endpoint');
if(origin.protocol!=='https:'||/(^|\.)r2\.dev$|(^|\.)r2\.cloudflarestorage\.com$/i.test(origin.hostname)||origin.pathname!=='/'||origin.username||origin.password||origin.search||origin.hash)throw Error('A dedicated HTTPS custom media domain is required');
const prefix='picspeak/releases/'+release+'/';
const base=new URL(prefix,origin).href;
const temp=await mkdtemp(join(tmpdir(),'picspeak-public-'));
try{
  for(const entry of entries){
    const target=join(temp,entry.path);
    await mkdir(dirname(target),{recursive:true});
    await copyFile(join(root,entry.path),target);
    if(digest(await readFile(target))!==entry.sha256)throw Error('Source changed during staging');
  }
  // No --delete: preserve all previously published versions for rollback.
  const result=spawnSync('aws',['s3','sync',temp,'s3://'+bucket+'/'+prefix,'--endpoint-url',endpoint.origin,'--region','auto','--cache-control','public, max-age=31536000, immutable','--only-show-errors','--no-progress'],{stdio:'inherit'});
  if(result.status!==0)throw Error('R2 upload failed');
  // Verify every public object against local bytes before generating the activation file.
  let cursor=0;
  const errors=[];
  async function verify(){
    while(cursor<entries.length){
      const entry=entries[cursor++];
      try{
        const response=await fetch(base+entry.path,{redirect:'error',signal:AbortSignal.timeout(60000)});
        if(!response.ok)throw Error('HTTP '+response.status);
        if(digest(Buffer.from(await response.arrayBuffer()))!==entry.sha256)throw Error('content hash mismatch');
      }catch(error){errors.push(entry.path+': '+error.message);}
    }
  }
  await Promise.all(Array.from({length:6},verify));
  if(errors.length)throw Error('Public media verification failed for '+errors.length+' objects: '+errors.slice(0,5).join('; '));
  const config={base,paths:entries.map(e=>e.path)};
  await writeFile(join(root,'js/public-media-config.js'),'// Verified public media release. Do not add private files.\nwindow.PICSPEAK_PUBLIC_MEDIA = '+JSON.stringify(config)+';\n');
  console.log('All public objects verified. Review and commit js/public-media-config.js to activate. No deployment or Git push was performed.');
}finally{await rm(temp,{recursive:true,force:true});}
