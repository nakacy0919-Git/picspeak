/* Browser Compatibility Guide v1 — no network, no recognition override. */
(function(w){
'use strict';
function classify({ua='',platform='',touch=0,standalone=false,speech=true,secure=true}={}){
 const ios=/iPad|iPhone|iPod/i.test(ua)||(/Mac/i.test(platform)&&touch>1);
 const known=/(?:\bLine\/|\bLIFF\b|Instagram|FBAN|FBAV|FB_IAB|Loilo|MSTeams|MicrosoftTeams|\bTeams\/|GoogleClassroom|\bClassroom\/|Twitter\/|TikTok\/)/i.test(ua);
 const android=/Android/i.test(ua)&&(/;\s*wv\b/i.test(ua)||/Version\/4\.0.*Chrome\//i.test(ua));
 const webkit=ios&&/AppleWebKit/i.test(ua)&&!/(?:Safari|CriOS|EdgiOS|FxiOS|OPiOS|DuckDuckGo|GSA)\//i.test(ua);
 const embedded=known||(!standalone&&(android||webkit));
 return {ios,embedded,reason:embedded?'embedded':!secure?'insecure':!speech?'unsupported':null};
}
if(typeof module==='object'&&module.exports)module.exports={classify};
if(!w?.document||w.BrowserCompatibilityGuide)return;
const d=w.document,n=w.navigator,key='browser-compat-guide-v1';
let overlay=null,prior=null,dismissed=false;
function environment(){
 let standalone=!!n.standalone;try{standalone||=w.matchMedia('(display-mode: standalone)').matches;}catch{}
 return classify({ua:n.userAgent||'',platform:n.platform||'',touch:n.maxTouchPoints||0,standalone,speech:!!(w.SpeechRecognition||w.webkitSpeechRecognition),secure:w.isSecureContext!==false});
}
function seen(){try{return dismissed||w.sessionStorage.getItem(key)==='1';}catch{return dismissed;}}
function close(){if(!overlay)return;dismissed=true;try{w.sessionStorage.setItem(key,'1');}catch{}d.removeEventListener('keydown',keys,true);overlay.remove();overlay=null;try{prior?.focus({preventScroll:true});}catch{}prior=null;}
function keys(e){if(!overlay)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}else if(e.key==='Tab'){const a=[...overlay.querySelectorAll('button:not([hidden]),textarea:not([hidden])')],first=a[0],last=a.at(-1);if(e.shiftKey&&(d.activeElement===first||!overlay.contains(d.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(d.activeElement===last||!overlay.contains(d.activeElement))){e.preventDefault();first.focus();}}}
function show(reason){
 if(overlay||!d.body)return false;
 prior=d.activeElement;
 overlay=d.createElement('div');overlay.className='bcg-overlay';
 const style=d.createElement('style');style.textContent='.bcg-overlay{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:16px;background:#0f172ab8;backdrop-filter:blur(8px);font:14px/1.6 system-ui,-apple-system,sans-serif;color:#172033;box-sizing:border-box}.bcg-card{position:relative;width:min(100%,440px);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:#fff;border:1px solid #e2e8f0;border-radius:28px;padding:26px;box-sizing:border-box;box-shadow:0 24px 90px #0f172a66;text-align:center}.bcg-card *{box-sizing:border-box}.bcg-close{position:absolute;right:12px;top:12px;border:0;background:#f1f5f9;color:#475569;border-radius:50%;width:34px;height:34px;font-size:21px;cursor:pointer}.bcg-icon{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 10px;border-radius:20px;background:#eef2ff;color:#4f46e5}.bcg-card h2{font-size:23px;line-height:1.3;font-weight:850;color:#172033;margin:0}.bcg-kicker{font-size:10px;letter-spacing:.12em;color:#64748b;font-weight:750;margin:6px 0 12px}.bcg-card p{font-size:14px;color:#475569;margin:8px 0}.bcg-browsers{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}.bcg-browser{display:grid;justify-items:center;gap:6px;padding:10px 4px;border-radius:15px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;font-weight:750}.bcg-browser svg{width:30px;height:30px}.bcg-steps{background:#f1f5f9;border-radius:16px;padding:12px;text-align:left;font-size:13px;color:#334155}.bcg-steps ol{margin:4px 0;padding-left:20px;list-style:decimal}.bcg-copy,.bcg-continue{width:100%;min-height:44px;border:0;cursor:pointer;font:inherit;font-weight:750;border-radius:14px;margin-top:12px}.bcg-copy{background:linear-gradient(110deg,#4f46e5,#6366f1);color:white}.bcg-continue{background:#f8fafc;color:#475569;margin-top:4px}.bcg-status{min-height:18px;font-size:12px;color:#166534;margin-top:5px}.bcg-url{width:100%;min-height:64px;color:#334155;border:1px solid #cbd5e1;border-radius:8px;font:12px monospace}.bcg-url[hidden]{display:none}.bcg-card button:focus-visible,.bcg-url:focus-visible{outline:3px solid #0ea5e9;outline-offset:2px}@media(max-height:530px){.bcg-card{padding:16px}.bcg-icon{width:42px;height:42px}.bcg-browsers{margin:6px 0}}';
 overlay.innerHTML='<section class="bcg-card" role="dialog" aria-modal="true" aria-labelledby="bcg-title" aria-describedby="bcg-desc"><button class="bcg-close" type="button" aria-label="閉じる">×</button><div class="bcg-icon" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 9v3a3 3 0 0 0 5 2M9 5a3 3 0 0 1 6 0v6M5 10v2a7 7 0 0 0 12 5M19 10v2M12 19v3M9 22h6M3 3l18 18"/></svg></div><h2 id="bcg-title">ブラウザを変更してください</h2><div class="bcg-kicker">FOR A BETTER SPEAKING EXPERIENCE</div><p id="bcg-desc"></p><div class="bcg-browsers"><div class="bcg-browser"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#0ea5e9"/><circle cx="20" cy="20" r="14" fill="#eff6ff"/><path d="M28 11l-6 12-11 6 6-12z" fill="#ef4444"/></svg>Safari</div><div class="bcg-browser"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#22c55e"/><path d="M4 11A18 18 0 0 1 36 11H20l-8 14z" fill="#ef4444"/><path d="M36 11A18 18 0 0 1 20 38l8-14-8-13z" fill="#eab308"/><circle cx="20" cy="20" r="9" fill="#2563eb" stroke="white" stroke-width="2"/></svg>Chrome</div><div class="bcg-browser"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M37 25c-5 7-19 8-24 0-4-7 5-13 11-9 8 5 17-3 9-10C21-5 2 5 2 21c0 19 24 23 35 4z" fill="#0891b2"/><path d="M3 22C5 9 21 5 31 12c4 3 3 8 0 10 4-8-13-10-18 1-3 7 10 16 24 2-3 12-20 18-30 7z" fill="#22c55e"/></svg>Edge</div></div><div class="bcg-steps"><strong>開き方</strong><ol><li>下のボタンで現在のリンクをコピー</li><li>Safari・Chrome・Edgeを直接開く</li><li>アドレスバーに貼り付けてアクセス</li></ol><p style="font-size:12px">iPad・iPhoneではSafariを推奨します。アプリのメニューに「ブラウザで開く」があれば、そちらでも開けます。</p></div><button class="bcg-copy" type="button">⧉ リンクをコピー</button><div class="bcg-status" role="status" aria-live="polite"></div><textarea class="bcg-url" readonly hidden aria-label="現在のリンク"></textarea><button class="bcg-continue" type="button">このまま利用する</button></section>';
 overlay.querySelector('#bcg-desc').textContent=reason==='embedded'?'Teams・ロイロノート・Google Classroom・LINEなどのアプリ内ブラウザでは、音声認識が正常に動作しない場合があります。通常のブラウザで直接開いてください。':reason==='insecure'?'音声認識には安全な接続（HTTPS）が必要です。正規のHTTPSリンクを通常のブラウザで開いてください。':'この環境では音声認識を利用できない可能性があります。対応ブラウザで開き、マイクの使用を許可してください。';
 const copy=overlay.querySelector('.bcg-copy'),status=overlay.querySelector('.bcg-status'),field=overlay.querySelector('.bcg-url');
 const assigned=new URLSearchParams(w.location.hash.slice(1)).has('copeak_assignment')||new URLSearchParams(w.location.search).has('copeak_assignment');
 if(assigned){
  // The opener delivers the authorization token. A copied child URL cannot recreate it.
  overlay.querySelector('.bcg-steps').textContent='Classroomの課題は、Classroom自体をSafariなどで開き直し、ログインして課題を再起動してください。この学習画面のURLだけをコピーしても認証は引き継がれません。';
  copy.hidden=true;copy.style.display='none';
 }
 copy.addEventListener('click',async()=>{const url=w.location.href;try{await n.clipboard.writeText(url);status.textContent='コピーしました。ブラウザに貼り付けてください。';field.hidden=true;}catch{field.value=url;field.hidden=false;field.focus();field.select();status.textContent='リンクを選択しました。手動でコピーしてください。';}});
 overlay.querySelector('.bcg-close').addEventListener('click',close);overlay.querySelector('.bcg-continue').addEventListener('click',close);
 overlay.prepend(style);d.body.appendChild(overlay);d.addEventListener('keydown',keys,true);(assigned?overlay.querySelector('.bcg-continue'):copy).focus({preventScroll:true});return true;
}
function auto(){const env=environment();if(env.reason&&!seen())show(env.reason);}
function onSpeechError(code){const env=environment();if(env.reason||code==='service-not-allowed'||code==='unsupported')return show(env.reason||'unsupported');return false;}
w.BrowserCompatibilityGuide={classify,environment,show:()=>show(environment().reason||'unsupported'),onSpeechError,close};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})(typeof window==='undefined'?null:window);
