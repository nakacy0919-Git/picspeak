// Reproducible release manifest and usage headroom. No live writes or auto-deployment.
import {readdir,readFile} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {budget} from './phase9-capacity.mjs';
export function headroom({databaseBytes,uncachedEgressBytes=null,mau=null,rowBytes=1536,attemptsPerDay=5,days=30}){
 for(const x of [databaseBytes,rowBytes,attemptsPerDay,days])if(!Number.isFinite(x)||x<0)throw Error('invalid capacity input');
 if(!rowBytes||!attemptsPerDay||!days)throw Error('positive workload required');
 for(const x of [uncachedEgressBytes,mau])if(x!==null&&(!Number.isFinite(x)||x<0))throw Error('invalid usage');
 const remaining=Math.max(0,budget.dbBytes-databaseBytes);
 const safe=Math.max(0,budget.dbBytes*.8-databaseBytes);
 return {databaseBytes,remainingBytes:remaining,percent:databaseBytes/budget.dbBytes*100,attemptsBefore80Percent:Math.floor(safe/rowBytes),dailyClassroomUsersFor30DayScenario:Math.floor(safe/(rowBytes*attemptsPerDay*days)),uncachedEgressBytes,mau,unknown:[...(uncachedEgressBytes===null?['organization uncached egress']:[]),...(mau===null?['organization MAU']:[])],alerts:[...(databaseBytes>=budget.dbBytes*.8?['DB >=80%']:[]),...(uncachedEgressBytes!==null&&uncachedEgressBytes>=budget.dbEgressBytes*.8?['egress >=80%']:[]),...(mau!==null&&mau>=budget.authMAU*.8?['MAU >=80%']:[])]};
}
export async function manifest(root){
 root=resolve(root);const rows=[];
 async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(e.isFile()){const b=await readFile(p);rows.push({path:relative(root,p),bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});}else throw Error('nonregular file');}}
 await walk(root);rows.sort((a,b)=>a.path.localeCompare(b.path,'en'));
 return {files:rows.length,bytes:rows.reduce((n,r)=>n+r.bytes,0),sha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const m=await manifest('dist-pages');
 const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 console.log(JSON.stringify({commit,files:m.files,bytes:m.bytes,artifactSha256:m.sha256,capacity:headroom({databaseBytes:73854099}),capacityMeasurementDate:'2026-12-15',note:'DB read-only snapshot; row size is a planning assumption; not a release approval. Real device, provider preview, gradebook, org usage and rollback gates require evidence.'},null,2));
}
