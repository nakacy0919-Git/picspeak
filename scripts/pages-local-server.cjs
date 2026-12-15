/* Local-only static Pages route emulator. Not a Cloudflare runtime or production server. */
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.gif':'image/gif','.avif':'image/avif','.ico':'image/x-icon','.bin':'application/octet-stream','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
async function servePages(root){
 root=path.resolve(root);
 const counts=new Map(),sent=new Map();
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname);
   counts.set(name,(counts.get(name)||0)+1);
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
   if(name.includes('\\')||name.split('/').some(x=>x==='..'||x.startsWith('.'))){res.writeHead(400);res.end();return;}
   if(name.endsWith('.html')){res.writeHead(308,{Location:name==='/index.html'?'/'+url.search:name.slice(0,-5)+url.search});res.end();return;}
   let rel=name==='/'?'index.html':name.slice(1);
   if(!path.extname(rel))rel+='.html';
   const target=path.resolve(root,rel);
   if(!target.startsWith(root+path.sep)||rel==='_headers'){res.writeHead(404);res.end();return;}
   let bytes,status=200;
   try{bytes=await fs.readFile(target);}catch{status=404;bytes=await fs.readFile(path.join(root,'404.html'));rel='404.html';}
   const cache=rel==='picspeak-media-sw.js'?'no-cache':rel.startsWith('assets/images/')?'public, max-age=86400, stale-while-revalidate=3600':rel.startsWith('assets/home/')?'public, max-age=86400':rel.startsWith('data/')?'public, max-age=300, stale-while-revalidate=60':rel.startsWith('js/')||rel.startsWith('bridge/')||rel.startsWith('css/')?'public, max-age=300':'no-cache';
   res.writeHead(status,{'Content-Type':mime[path.extname(rel)]||'application/octet-stream','Content-Length':bytes.length,'Cache-Control':cache,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
   if(req.method!=='HEAD')sent.set(name,(sent.get(name)||0)+bytes.length);
   res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {base:'http://127.0.0.1:'+server.address().port,count:p=>counts.get(p)||0,snapshot:()=>Object.fromEntries([...counts].map(([p,n])=>[p,{requests:n,bytes:sent.get(p)||0}])),close:()=>new Promise(resolve=>server.close(resolve))};
}
module.exports={servePages};
