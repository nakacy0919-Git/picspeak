/* Oral Quest: EIKEN picture-description practice; original prompts, not official scoring. */
(function(){
"use strict";
const grades=[
 {id:"3",label:"3級",en:"Picture Questions",detail:"1場面・個別質問"},
 {id:"p2",label:"準2級",en:"Action Description",detail:"Picture A相当の部分練習"},
 {id:"p2plus",label:"準2級プラス",en:"Storytelling",detail:"3コマ・教材準備中"},
 {id:"2",label:"2級",en:"Storytelling",detail:"3コマ・教材準備中"},
 {id:"p1",label:"準1級",en:"Narration",detail:"4コマ・教材準備中"},
 {id:"general",label:"自由描写",en:"General Speaking",detail:"従来の3ステージ練習"}];
let grade="3",query="",catalog=[],drills=[],recognition=null,dialog=null,session=0;
const $=id=>document.getElementById(id);
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
const style=el("style");style.textContent=[
 "#ps-selection-layout.oq-grade-layout{display:grid;grid-template-columns:260px minmax(0,1fr);align-items:start;gap:24px;overflow:auto}",
 ".oq-grade-layout #ps-selection-controls{align-items:stretch!important;position:sticky;top:0;min-width:0}",
 ".oq-grade-layout #ps-selection-gallery{align-items:stretch}",
 ".oq-grade-layout #theme-grid{max-width:none;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:18px}",
 ".oq-grade-layout #step-level{display:none} .oq-grade-layout.oq-general #step-level{display:block;margin:0}",
 "#oq-grade-filter{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:18px;box-shadow:0 4px 18px #17203308;color:#172033;width:100%}",
 "#oq-grade-filter[hidden],#oq-grade-summary[hidden]{display:none!important}",
 ".oq-grade-kicker{font-size:11px;letter-spacing:.13em;font-weight:900;color:#be185d}.oq-grade-title{font-size:22px;font-weight:900;margin:4px 0 12px}",
 ".oq-grade-btn{display:flex;width:100%;align-items:center;gap:8px;text-align:left;border:1px solid #e2e8f0;border-radius:13px;padding:10px;margin:6px 0;background:white;color:#172033}",
 ".oq-grade-btn[aria-pressed=true]{background:linear-gradient(115deg,#bd2867,#e64e53,#f38c36);color:white;border-color:transparent;box-shadow:0 5px 12px #be185d25}",
 ".oq-grade-btn strong{font-size:15px;display:block}.oq-grade-btn small{font-size:11px;display:block;opacity:.85}.oq-grade-btn span:last-child{margin-left:auto;font-weight:800;font-size:12px}",
 "#oq-grade-search{border:1px solid #cbd5e1;border-radius:10px;padding:10px;width:100%;font-size:13px;margin-top:10px}",
 "#oq-grade-summary{padding:16px 20px;background:white;border:1px solid #e2e8f0;border-radius:18px;color:#334155;width:100%}",
 ".oq-grade-chip{display:block;font-size:10px;font-weight:800;color:#be185d;margin-top:7px}",
 ".oq-grade-empty{grid-column:1/-1;border:1px dashed #cbd5e1;border-radius:16px;padding:30px;text-align:center;color:#475569;background:#fff}",
 "#oq-grade-dialog{width:min(94vw,1000px);max-height:92vh;border:0;padding:0;border-radius:22px;color:#172033;box-shadow:0 24px 80px #0f172a66;background:#fff;overflow:auto}",
 "#oq-grade-dialog::backdrop{background:#0f172a99} .oqd-inner{padding:clamp(16px,3vw,28px)} .oqd-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}",
 ".oqd-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:20px;align-items:start}.oqd-grid img{width:100%;max-height:60vh;object-fit:contain;background:#f1f5f9;border-radius:14px}",
 ".oqd-button{background:#fff;border:1px solid #cbd5e1;color:#334155;border-radius:10px;padding:10px 14px;font-weight:800;font-size:13px}.oqd-button.primary{background:#be185d;color:white;border-color:#be185d}.oqd-button:disabled{opacity:.5}",
 ".oqd-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.oqd-answer{width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;min-height:80px}.oqd-model{background:#fdf2f8;border-radius:12px;padding:12px;margin:10px 0;color:#831843}",
 "@media(max-width:850px){#ps-selection-layout.oq-grade-layout{display:flex;flex-direction:column;gap:12px}.oq-grade-layout #ps-selection-controls{position:static;width:100%}.oq-grade-layout #ps-selection-gallery{width:100%}#oq-grade-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.oq-grade-btn{margin:0}.oq-grade-layout #theme-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}.oqd-grid{grid-template-columns:1fr}.oqd-grid img{max-height:40vh}}"
].join("\n");document.head.append(style);
function count(id){return id==="general"?catalog.length:catalog.filter(x=>x.eikenGrades?.includes(id)).length;}
function visible(x){return (grade==="general"||x.eikenGrades?.includes(grade))&&(!query||[x.titleEn,x.titleJa,x.description,x.id].join(" ").toLowerCase().includes(query));}
function renderFilter(){const layout=$("ps-selection-layout"),controls=$("ps-selection-controls"),gallery=$("ps-selection-gallery");if(!layout||!controls||!gallery)return;
const active=window.appState?.selectedMode==="oralquest";layout.classList.toggle("oq-grade-layout",active);layout.classList.toggle("oq-general",active&&grade==="general");
let panel=$("oq-grade-filter"),summary=$("oq-grade-summary");if(!active){if(panel)panel.hidden=true;if(summary)summary.hidden=true;return;}
if(!panel){panel=el("aside");panel.id="oq-grade-filter";controls.prepend(panel);panel.append(el("div","oq-grade-kicker","ORAL QUEST / EIKEN"),el("h2","oq-grade-title","目標の級を選択"));const buttons=el("div");buttons.id="oq-grade-buttons";panel.append(buttons);const input=el("input");input.id="oq-grade-search";input.type="search";input.placeholder="教材名・テーマで検索";input.setAttribute("aria-label","教材名・テーマで検索");input.addEventListener("input",()=>{query=input.value.trim().toLowerCase();apply();});panel.append(input);const note=el("p","text-xs text-gray-500 mt-3","オリジナル練習教材・英検公式問題ではありません。");const a=el("a","text-xs text-pink-700 underline","英検協会の試験形式");a.href="https://www.eiken.or.jp/eiken/exam/index.html";a.target="_blank";a.rel="noopener noreferrer";panel.append(note,a);}
if(!summary){summary=el("div");summary.id="oq-grade-summary";gallery.prepend(summary);}panel.hidden=false;summary.hidden=false;
const btns=$("oq-grade-buttons");btns.replaceChildren();for(const g of grades){const b=el("button","oq-grade-btn");b.type="button";b.setAttribute("aria-pressed",String(grade===g.id));const info=el("span");info.append(el("strong","",g.label),el("small","",g.detail));b.append(info,el("span","",String(count(g.id))));b.addEventListener("click",()=>{grade=g.id;renderFilter();apply();});btns.append(b);}
const input=$("oq-grade-search");if(input.value.toLowerCase()!==query)input.value=query;apply();}
function apply(){const grid=$("theme-grid"),summary=$("oq-grade-summary");if(!grid||!summary||window.appState?.selectedMode!=="oralquest")return;
const g=grades.find(x=>x.id===grade);$("ps-selection-layout").classList.toggle("oq-general",grade==="general");const matches=catalog.filter(visible);const ids=new Set(matches.map(x=>x.id));for(const card of grid.querySelectorAll(".theme-card")){card.style.display=ids.has(card.dataset.id)?"":"none";const body=card.querySelector("div:nth-of-type(2)");if(body){body.querySelector(".oq-grade-chip")?.remove();if(grade!=="general")body.append(el("span","oq-grade-chip",grade==="3"?"3級 · 個別質問":grade==="p2"?"準2級 · 行動描写（部分練習）":""));}}
summary.replaceChildren(el("div","oq-grade-kicker",g.en),el("h2","text-xl font-black mt-1",g.label+" ｜ "+matches.length+"教材"),el("p","text-sm mt-1",grade==="3"?"1枚のイラストを見て、具体的な質問に英語で答える練習。":grade==="p2"?"複数人物の行動を説明する部分練習。Picture B・本番通し練習は未整備です。":grade==="general"?"従来の音読・描写・質問練習です。":g.detail+"。適合したイラストが揃うまで既存の単一画像は表示しません。"));
grid.querySelector(".oq-grade-empty")?.remove();if(!matches.length)grid.append(el("div","oq-grade-empty",count(grade)?"検索条件に合う教材がありません。":"対応形式の教材はまだ登録されていません。"));}
const original=window.renderThemeGrid;if(typeof original!=="function")return;
window.renderThemeGrid=async function(){await original.apply(this,arguments);if(window.appState?.selectedMode==="oralquest"){try{const [c,d]=await Promise.all([window.fetchJsonCached("data/oralquest_list.json","oralquest_list"),window.fetchJsonCached("data/oralquest_eiken.json","oralquest_eiken_v1")]);if(window.appState?.selectedMode!=="oralquest"){renderFilter();return;}catalog=c;drills=d;renderFilter();}catch(e){console.error("Oral Quest grade data",e);renderFilter();const s=$("oq-grade-summary");if(s)s.textContent="級別データを取得できませんでした。自由描写を選ぶか再読み込みしてください。";}}else renderFilter();};
function stop(){if(recognition){try{recognition.abort();}catch(_){}recognition=null;}if(window.speechSynthesis)window.speechSynthesis.cancel();}
function speak(text){if(!window.speechSynthesis)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=.88;window.speechSynthesis.speak(u);}
function openDrill(item,drill){stop();const token=++session;const qs=(grade==="3"?drill.grade3:drill.p2).questions;let index=0;const label=grades.find(g=>g.id===grade).label;
if(!dialog){dialog=el("dialog");dialog.id="oq-grade-dialog";dialog.addEventListener("close",()=>{session++;stop();});document.body.append(dialog);}
function draw(){stop();dialog.replaceChildren();const outer=el("div","oqd-inner");const header=el("div","oqd-header");const head=el("div");head.append(el("div","oq-grade-kicker",label+" / PICTURE PRACTICE"),el("h2","text-xl font-black",item.titleEn+" · "+item.titleJa));const close=el("button","oqd-button","閉じる");close.type="button";close.onclick=()=>dialog.close();header.append(head,close);outer.append(header);const q=qs[index],grid=el("div","oqd-grid"),img=el("img");img.src=item.imageSrc;img.alt=item.titleJa;grid.append(img);
const pane=el("div");pane.append(el("p","oq-grade-kicker","QUESTION "+(index+1)+" / "+qs.length),el("h3","text-xl font-black mt-2",q.prompt),el("p","text-sm text-gray-500 mt-2","英語で答えましょう。録音の代わりに入力することもできます。"));
const audio=el("button","oqd-button","質問を聞く");audio.type="button";audio.onclick=()=>speak(q.prompt);
const mic=el("button","oqd-button primary","マイクで回答");mic.type="button";
const answer=el("textarea","oqd-answer");answer.placeholder="Your answer…";answer.setAttribute("aria-label","自分の回答");
const status=el("p","text-xs text-gray-500 mt-1","音声認識は発音評価ではありません。");
mic.onclick=()=>{if(recognition){try{recognition.stop();}catch(_){}return;}const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){status.textContent="このブラウザーでは音声認識を利用できません。回答を入力してください。";return;}try{const rec=new SR();recognition=rec;rec.lang="en-US";rec.interimResults=true;rec.continuous=true;const prefix=answer.value.trim();rec.onresult=e=>{if(recognition!==rec||session!==token)return;answer.value=[prefix,Array.from(e.results).map(r=>r[0].transcript).join(" ")].filter(Boolean).join(" ");};rec.onend=()=>{if(recognition===rec){recognition=null;mic.textContent="マイクで回答";status.textContent="音声認識の結果を確認してください。";}};rec.onerror=()=>{if(recognition===rec){recognition=null;mic.textContent="マイクで回答";status.textContent="音声認識を利用できません。回答を入力してください。";}};if(window.speechSynthesis)window.speechSynthesis.cancel();rec.start();mic.textContent="回答を終了";status.textContent="認識中…";}catch(e){recognition=null;status.textContent="マイクを開始できません。回答を入力してください。";}};
const actions=el("div","oqd-actions");actions.append(audio,mic);pane.append(actions,answer,status);
const reveal=el("button","oqd-button","模範解答を確認");reveal.type="button";const model=el("div","oqd-model");model.hidden=true;model.append(el("div","oq-grade-kicker","MODEL ANSWER"),el("p","font-bold mt-2",q.model),el("p","text-xs mt-2","これは一例です。同じ情報を伝える別の表現も正答になり得ます。"));const modelAudio=el("button","oqd-button mt-2","模範音声");modelAudio.type="button";modelAudio.onclick=()=>speak(q.model);model.append(modelAudio);reveal.onclick=()=>{stop();mic.textContent="マイクで回答";model.hidden=false;reveal.disabled=true;};
const next=el("button","oqd-button primary",index+1<qs.length?"次の質問":"練習を終了");next.type="button";next.onclick=()=>{if(index+1<qs.length){index++;draw();}else dialog.close();};const last=el("div","oqd-actions");last.append(reveal,next);pane.append(last,model);grid.append(pane);outer.append(grid);dialog.append(outer);}
draw();if(!dialog.open)dialog.showModal();}
document.addEventListener("click",e=>{const card=e.target.closest("#theme-grid .theme-card");if(!card||window.appState?.selectedMode!=="oralquest"||grade==="general")return;const item=catalog.find(x=>x.id===card.dataset.id),drill=drills.find(x=>x.id===card.dataset.id);if(!item||!drill||!visible(item))return;e.preventDefault();e.stopImmediatePropagation();openDrill(item,drill);},true);
})();