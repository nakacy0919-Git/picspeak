/* Public teaching images only. No authentication tokens, proxy requests or runtime config fetches. */
(function(root){
  'use strict';
  function createResolver(config){
    let base=null, paths=null;
    try{
      const u=new URL(config?.base);
      if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&
         !/(^|\.)r2\.dev$|(^|\.)r2\.cloudflarestorage\.com$/i.test(u.hostname)&&
         /^\/picspeak\/releases\/[a-f0-9]{64}\/$/.test(u.pathname)&&
         Array.isArray(config.paths)){
        base=u.href; paths=new Set(config.paths);
      }
    }catch{}
    function localPath(value){
      if(typeof value!=='string')return null;
      const path=value.replace(/^\.\//,'').replace(/^\//,'');
      return /^(?:assets\/images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|avif|svg)|assets\/home\/main-hd\.\d{2}\.bin)$/i.test(path)&&
        !path.split('/').some(part=>part==='..'||part==='.'||!part)?path:null;
    }
    return {
      url(value){const path=localPath(value);return base&&path&&paths.has(path)?base+path:value;},
      fallback(value){if(!base||typeof value!=='string'||!value.startsWith(base))return null;
        const path=localPath(value.slice(base.length));return path&&paths.has(path)?path:null;}
    };
  }
  const resolver=createResolver(root.PICSPEAK_PUBLIC_MEDIA);
  // Only Pages builds inject verified local media fingerprints. R2 URLs remain unchanged.
  function versionLocal(value){
    if(typeof value!=='string'||!/^\.?\/?assets\/(?:images\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|avif|svg)|home\/main-hd\.\d{2}\.bin)$/i.test(value))return value;
    const path=value.replace(/^\.\//,'').replace(/^\//,'');
    if(path.split('/').some(x=>!x||x==='.'||x==='..'))return value;
    const hash=root.PICSPEAK_MEDIA_VERSIONS?.['/'+path];
    return typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)?value+'?psv='+hash:value;
  }
  root.picSpeakMediaUrl=value=>{
    const resolved=resolver.url(value);
    return resolved===value?versionLocal(value):resolved;
  };
  root.picSpeakCreateMediaResolver=createResolver;
  // A failed external image may retry its original local copy once. Leave existing
  // per-image icon fallback handlers intact after that retry.
  root.document?.addEventListener('error',event=>{
    const img=event.target;
    if(img?.tagName!=='IMG')return;
    const fallback=resolver.fallback(img.src);
    if(!fallback)return;
    event.stopImmediatePropagation();
    img.src=fallback;
  },true);
})(typeof window==='undefined'?globalThis:window);
