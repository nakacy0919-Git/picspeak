/* Pages-only registration, no precache or extra paid service. */
(function(){
 try{
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
  const params=new URLSearchParams(location.search),fragment=new URLSearchParams(location.hash.slice(1));
  if(params.has('copeak_assignment')||fragment.has('copeak_assignment'))return;
  navigator.serviceWorker.register('/picspeak-media-sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
 }catch{}
})();
