// js/storage.js
// ==========================================
// 学習ログ（ローカルストレージ）の保存と描画モジュール
// ==========================================

window.saveLearningLog = function(logData) {
    try {
        let logs = JSON.parse(localStorage.getItem('picspeak_logs')) || [];
        logs.unshift(logData);
        // 最新200件を端末内に保存。Classroomの成績管理とは別。
        if (logs.length > 200) {
            logs = logs.slice(0, 200);
        }
        localStorage.setItem('picspeak_logs', JSON.stringify(logs));
    } catch (e) {
        console.error('学習ログの保存に失敗しました:', e);
    }
};

// Read-only analysis of existing local SNAPSHOT logs. No server or scoring changes.
const psHistoryLevels={elementary:'小学校',junior_high:'中学校',high_school:'高校'};
function psHistoryNormalize(raw){
    if(!Array.isArray(raw))return [];
    const number=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:null;
    return raw.slice(0,200).filter(x=>x&&typeof x==='object').map(x=>{
        if(typeof x.date!=='string')return null;
        const date=Date.parse(x.date);
        if(!Number.isFinite(date)||date>Date.now()+300000)return null;
        const mode=typeof x.mode==='string'?x.mode:'';
        const level=Object.hasOwn(psHistoryLevels,x.level)?x.level:'';
        const image=typeof x.imageId==='string'&&x.imageId.length<=120?x.imageId:'unknown';
        return {date,mode,level,image,score:number(x.score,1000000),completion:number(x.completion,100),words:number(x.words,10000),wpm:number(x.wpm,1000)};
    }).filter(Boolean).sort((a,b)=>b.date-a.date);
}
function psHistoryFilter(rows,days,level,image,now=Date.now()){
    const day=Math.floor(now/86400000+9/24);
    return rows.filter(x=>x.mode==='snapshot'&&(!days||Math.floor(x.date/86400000+9/24)>=day-days+1)&&(!level||x.level===level)&&(!image||x.image===image));
}
function psHistoryAverage(rows,key){
    const values=rows.map(x=>x[key]).filter(v=>v!==null&&Number.isFinite(v));
    return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
}
function psHistoryCsvCell(value){
    let s=String(value??'');
    if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
}
function psHistoryCsv(rows){
    return '\ufeff'+[['日時 (JST)','モード','教材ID','難易度','目標表現カバー率 (%)','発話語数','WPM','ゲームスコア'],...rows.map(x=>[new Date(x.date+9*3600000).toISOString().replace('T',' ').slice(0,19),x.mode,x.image,psHistoryLevels[x.level]||'',x.completion,x.words,x.wpm,x.score])].map(row=>row.map(psHistoryCsvCell).join(',')).join('\r\n');
}
window.renderHistoryLogs=function(){
    const host=document.getElementById('history-list');if(!host)return;
    let rows=[],readError=false;
    try{const raw=JSON.parse(localStorage.getItem('picspeak_logs')||'[]');if(!Array.isArray(raw))readError=true;rows=psHistoryNormalize(raw);}catch(_){readError=true;}
    const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    const fmt=(v,d=0)=>v===null?'—':v.toFixed(d);
    const stamp=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
    const modes={snapshot:'SNAPSHOT',mosaic:'MOSAIC',detective:'DETECTIVE',oralquest:'ORAL QUEST',ngword:'NG WORD'};
    host.replaceChildren();host.classList.add('min-h-0');
    const intro=el('p','text-xs leading-relaxed text-gray-600','このブラウザに保存された最新200件が対象です。個人を識別せず、共有端末では複数人の記録が混在します。Classroomの正式な成績とは別です。');
    host.append(intro);
    if(readError)host.append(el('p','text-sm text-red-700','保存履歴を読み込めませんでした。'));
    const tabs=el('div','flex gap-2 flex-wrap');
    const summary=el('button','px-4 py-2 rounded-xl border text-sm font-bold','SNAPSHOT 分析');
    const all=el('button','px-4 py-2 rounded-xl border text-sm font-bold','全モードの履歴');
    summary.type=all.type='button';tabs.append(summary,all);host.append(tabs);
    const panel=el('section','space-y-3');host.append(panel);
    const filters=el('div','grid grid-cols-1 sm:grid-cols-3 gap-2');
    const makeSelect=(label,opts)=>{const wrap=el('label','block text-xs font-bold text-gray-600',label);const s=el('select','block w-full rounded-lg border border-gray-300 bg-white p-2 mt-1 text-sm text-gray-900');for(const [value,title] of opts){const o=el('option','',title);o.value=value;s.append(o);}wrap.append(s);filters.append(wrap);return s;};
    const period=makeSelect('期間',[['7','直近7日'],['30','直近30日'],['0','全期間']]);period.value='30';
    const level=makeSelect('難易度',[['','すべて'],...Object.entries(psHistoryLevels)]);
    const images=[...new Set(rows.filter(x=>x.mode==='snapshot').map(x=>x.image))].sort();
    const image=makeSelect('教材',[['','すべて'],...images.map(x=>[x,x])]);
    const metrics=el('div','grid grid-cols-2 sm:grid-cols-4 gap-2');
    const trend=el('section','rounded-xl border border-gray-200 p-3 space-y-2');
    const detail=el('section','space-y-2');
    const exportBtn=el('button','rounded-xl border border-gray-300 px-3 py-2 text-sm font-bold text-gray-700','表示中の記録をCSV保存');
    exportBtn.type='button';
    const exportNote=el('p','text-xs text-gray-500','CSVはこの端末に保存されます。共有端末の記録を生徒個人の成績として扱わないでください。');
    const note=el('p','text-xs text-gray-500','カバー率は目標表現の達成度であり、発音・文法の正確さではありません。時間やヒントの条件は過去の履歴から判別できません。');
    let current=[],view='summary';
    function tile(title,value,unit){const n=el('div','rounded-xl border border-gray-200 bg-gray-50 p-3');n.append(el('p','text-xs text-gray-500 font-bold',title),el('strong','block text-xl text-gray-900 tabular-nums',value+(value==='—'?'':unit)));return n;}
    function renderTable(data){
        detail.replaceChildren(el('h4','font-bold text-sm text-gray-900','学習履歴 · '+data.length+'件'));
        if(!data.length){detail.append(el('p','text-sm text-gray-500 py-4','該当する学習記録がありません。'));return;}
        for(const x of data){const card=el('div','rounded-xl border border-gray-200 p-3');const head=el('div','flex flex-wrap justify-between gap-2 text-xs text-gray-600');head.append(el('strong','text-gray-900 break-all',x.image),el('span','',stamp.format(new Date(x.date))+' JST'));card.append(head,el('p','text-xs text-gray-500 mt-1',(modes[x.mode]||x.mode||'モード不明')+' · '+(psHistoryLevels[x.level]||'難易度不明')));
            const info=x.mode==='snapshot'?'カバー率 '+fmt(x.completion)+(x.completion===null?'':'%')+'　語数 '+fmt(x.words)+'　WPM '+fmt(x.wpm):'ゲームスコア '+fmt(x.score)+'　達成率 '+fmt(x.completion)+(x.completion===null?'':'%');
            card.append(el('p','text-sm font-bold text-gray-800 mt-2 tabular-nums',info));detail.append(card);}
    }
    function renderTrend(data){
        trend.replaceChildren(el('h4','text-sm font-bold text-gray-900','学習の推移'));
        if(!level.value||!image.value){trend.append(el('p','text-xs text-gray-600','教材と難易度を選択すると、同じ教材・難易度の直近10回を比較できます。'));return;}
        const points=data.slice(0,10).reverse();
        if(!points.length){trend.append(el('p','text-xs text-gray-500','比較する記録がありません。'));return;}
        const comparable=points.filter(x=>x.completion!==null);
        if(comparable.length>=2){const d=comparable[comparable.length-1].completion-comparable[0].completion;trend.append(el('p','text-sm font-bold text-gray-800','表示範囲の初回比 '+(d>0?'+':'')+d.toFixed(1)+' ポイント'));}
        const chart=el('div','space-y-2');
        for(const x of points){const line=el('div','grid grid-cols-[64px_1fr_48px] items-center gap-2');line.append(el('span','text-xs text-gray-600',stamp.format(new Date(x.date)).split(' ')[0]));
            const bar=el('div','h-3 bg-gray-100 rounded-full overflow-hidden');const fill=el('div','h-full bg-teal-600 rounded-full');fill.style.width=(x.completion??0)+'%';bar.append(fill);bar.setAttribute('aria-hidden','true');line.append(bar,el('span','text-xs font-bold text-right text-gray-700',fmt(x.completion)+(x.completion===null?'':'%')));chart.append(line);}
        trend.append(chart);
        const perf=el('div','space-y-1 border-t border-gray-100 pt-2');
        for(const key of ['words','wpm']){const p=points.filter(x=>x[key]!==null);if(p.length>=2){const d=p[p.length-1][key]-p[0][key];perf.append(el('p','text-xs text-gray-600',(key==='words'?'発話語数':'WPM')+' 初回比 '+(d>0?'+':'')+d.toFixed(1)));}}
        trend.append(perf);
    }
    function paint(){
        summary.setAttribute('aria-pressed',String(view==='summary'));all.setAttribute('aria-pressed',String(view==='all'));
        for(const [b,selected] of [[summary,view==='summary'],[all,view==='all']]){b.classList.toggle('bg-gray-900',selected);b.classList.toggle('text-white',selected);b.classList.toggle('text-gray-700',!selected);}
        panel.replaceChildren();
        if(view==='all'){renderTable(rows);panel.append(detail);return;}
        current=psHistoryFilter(rows,Number(period.value),level.value,image.value);
        metrics.replaceChildren(tile('挑戦回数',String(current.length),'回'),tile('平均カバー率',fmt(psHistoryAverage(current,'completion'),1),'%'),tile('平均発話語数',fmt(psHistoryAverage(current,'words'),1),'語'),tile('平均WPM',fmt(psHistoryAverage(current,'wpm'),1),''));
        renderTrend(current);renderTable(current);exportBtn.disabled=!current.length;exportBtn.classList.toggle('opacity-50',!current.length);
        panel.append(filters,metrics,trend,note,exportBtn,exportNote,detail);
    }
    for(const s of [period,level,image])s.addEventListener('change',paint);
    summary.addEventListener('click',()=>{view='summary';paint();});all.addEventListener('click',()=>{view='all';paint();});
    exportBtn.addEventListener('click',()=>{
        if(!current.length)return;
        const url=URL.createObjectURL(new Blob([psHistoryCsv(current)],{type:'text/csv;charset=utf-8'}));
        const a=el('a');a.href=url;a.download='picspeak-snapshot-learning.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    paint();
};

// ==========================================
// 初期化イベント
// ==========================================
// play.htmlの History モーダルが開かれたタイミングでログを描画する
document.addEventListener('DOMContentLoaded', () => {
    const btnOpenHistory = document.getElementById('btn-open-history');
    if (btnOpenHistory) {
        btnOpenHistory.addEventListener('click', () => {
            window.renderHistoryLogs();
            document.getElementById('history-modal').classList.remove('hidden');
        });
    }

    const btnCloseHistory = document.getElementById('btn-close-history');
    if (btnCloseHistory) {
        btnCloseHistory.addEventListener('click', () => {
            document.getElementById('history-modal').classList.add('hidden');
        });
    }
});