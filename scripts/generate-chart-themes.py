import json
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image
from io import BytesIO
root=Path(__file__).resolve().parents[1]
colors=['#3478b8','#e9a23b','#53a58b','#9778bd','#df796c']
# Every dataset is fictional, with exact visual values and matching examples.
items=[
('pie','School Transport','通学手段（円グラフ）',['Bus','Walk','Bicycle','Car'],[40,30,20,10],None,'Share of students (%)',[
('Bus is the most popular choice.','バスが最も人気のある選択肢です。','最上級'),
('Forty percent of students travel by bus.','生徒の40%がバスで通学します。','割合表現'),
('Walking is more common than cycling.','徒歩は自転車より一般的です。','比較級'),
('Bus travel accounts for 40 percent, twice the share of cycling.','バスは40%を占め、自転車の2倍です。','倍数表現'),
('Overall, bus travel and walking together account for 70 percent of students.','全体として、バスと徒歩を合わせると生徒の70%を占めます。','割合表現'),
('While 30 percent walk, only 10 percent travel by car.','30%が徒歩である一方、車はわずか10%です。','接続詞while')]),
('bar','Weekly Library Visits','図書館の利用者数（棒グラフ）',['Mon','Tue','Wed','Thu','Fri'],[40,60,50,80,100],None,'Number of visitors',[
('Friday has the most visitors.','金曜日の利用者が最も多いです。','最上級'),
('Forty people visit on Monday.','月曜日には40人が利用します。','現在形'),
('Thursday has more visitors than Wednesday.','木曜日は水曜日より利用者が多いです。','比較級'),
('The number of visitors on Friday is two and a half times that on Monday.','金曜日の利用者は月曜日の2.5倍です。','倍数表現'),
('Overall, visits tend to increase toward the end of the week.','全体として週末に向けて利用者が増える傾向があります。','to不定詞'),
('Wednesday records 50 visitors, compared with 60 on Tuesday.','水曜日は50人で、火曜日の60人と対照的です。','比較表現')]),
('line','Online Course Enrolment','オンライン講座の受講者（折れ線グラフ）',['2020','2021','2022','2023','2024'],[20,35,50,45,80],None,'Number of learners',[
('The number goes up overall.','全体として人数は増えます。','現在形'),
('There were twenty learners in 2020.','2020年には20人の受講者がいました。','過去形'),
('The number fell from fifty to forty-five in 2023.','2023年に50人から45人に減りました。','過去形'),
('Enrolment rose fourfold between 2020 and 2024.','2020年から2024年に受講者数は4倍になりました。','前置詞'),
('Despite a slight decline in 2023, the overall trend was upward.','2023年にわずかな減少があったものの、全体の傾向は上昇でした。','前置詞'),
('The figure peaked at 80 in 2024, following a temporary dip.','一時的な減少の後、2024年に80人で最高になりました。','分詞構文')]),
('group','Renewable Energy Use','再生可能エネルギー利用率（比較棒グラフ）',['City A','City B','City C'],[20,30,40],[45,40,60],'Share of electricity (%)',[
('City C has the highest figure in 2025.','2025年はC市が最も高い数値です。','最上級'),
('All three cities show an increase.','3都市すべてが増加しています。','現在形'),
('City A rose from 20 to 45 percent.','A市は20%から45%に上昇しました。','過去形'),
('City A recorded the largest increase, at 25 percentage points.','A市は25パーセントポイントで最大の増加を記録しました。','最上級'),
('Although City C remained the leader, City A narrowed the gap.','C市は首位を維持しましたが、A市は差を縮めました。','接続詞although'),
('City B increased by just ten percentage points, compared with twenty in City C.','B市はわずか10ポイント増、C市は20ポイント増でした。','比較表現')]),
('dual','Digital and Printed Books','電子書籍と紙の本（複数折れ線）',['2020','2021','2022','2023','2024'],[20,30,40,55,70],[80,70,60,45,30],'Books sold (thousands)',[
('Digital book sales go up.','電子書籍の売上冊数は増えます。','現在形'),
('Printed book sales go down.','紙の本の売上冊数は減ります。','現在形'),
('Digital books sold more than printed books in 2023.','2023年には電子書籍が紙の本より多く売れました。','比較級'),
('Digital sales increased by 50 thousand, while print sales fell by the same amount.','電子書籍は5万冊増え、紙の本は同じ冊数減りました。','接続詞while'),
('Overall, the two categories followed opposite trends throughout the period.','全体として2種類は期間を通して反対の傾向を示しました。','過去形'),
('By 2024, digital sales had reached 70 thousand, compared with 30 thousand printed books.','2024年までに電子書籍は7万冊、紙の本は3万冊となりました。','過去完了')]),
('table','Museum Attendance','博物館の入館者数（表）',['History','Science','Art'],[120,90,60],[150,180,75],'Visitors (thousands)',[
('Art has the fewest visitors in 2025.','2025年は美術館の利用者が最も少ないです。','最上級'),
('All three museums gained visitors.','3館すべてで入館者が増えました。','過去形'),
('Science attendance doubled from 90 to 180 thousand.','科学館は9万人から18万人へ倍増しました。','過去形'),
('Science overtook history to become the most visited museum in 2025.','科学館は歴史博物館を抜き、2025年に最も訪問者の多い館になりました。','to不定詞'),
('The largest absolute increase was recorded at the science museum.','最大の実数増加は科学館で記録されました。','受動態'),
('History and art both experienced a 25 percent increase.','歴史博物館と美術館はいずれも25%増加しました。','割合表現')])]
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':17,'axes.spines.top':False,'axes.spines.right':False,'axes.labelcolor':'#23364c','text.color':'#23364c','xtick.color':'#23364c','ytick.color':'#23364c'})
ids=json.loads((root/'data/theme_list.json').read_text())
for i,(kind,title,ja,labels,a,b,unit,sent) in enumerate(items,101):
    id=f'theme_l2_{i}'; img=f'assets/images/l2_{i}.webp'
    fig,ax=plt.subplots(figsize=(12.8,7.2),dpi=120)
    fig.patch.set_facecolor('white'); fig.suptitle(title,fontsize=29,fontweight='bold',y=.94)
    x=np.arange(len(labels))
    if kind=='pie':
        ax.pie(a,labels=labels,autopct='%1.0f%%',startangle=90,counterclock=False,colors=colors,wedgeprops={'edgecolor':'white','linewidth':3},textprops={'fontsize':21})
    elif kind=='table':
        ax.axis('off')
        t=ax.table(cellText=[[l,f'{v:,}',f'{w:,}'] for l,v,w in zip(labels,a,b)],colLabels=['Museum','2020','2025'],cellLoc='center',loc='center',bbox=[.04,.1,.92,.8])
        t.auto_set_font_size(False);t.set_fontsize(23)
        for (r,c),cell in t.get_celld().items(): cell.set_facecolor('#dceaf5' if r==0 else ('#f0f5fa' if r%2 else 'white'));cell.set_edgecolor('#bacbdc')
        ax.set_title(unit,pad=12)
    else:
        if kind in ('bar','group'):
            if b:
                for vals,offset,col,name in [(a,-.19,colors[0],'2020'),(b,.19,colors[1],'2025')]:
                    bars=ax.bar(x+offset,vals,.36,color=col,label=name);ax.bar_label(bars,padding=4,fontsize=17)
            else:
                bars=ax.bar(x,a,.58,color=colors[0]);ax.bar_label(bars,padding=5,fontsize=20)
        else:
            for vals,col,name,offset in [(a,colors[0],'Digital' if b else '',10),(b,colors[1],'Printed',-22)]:
                if vals is None: continue
                ax.plot(x,vals,marker='o',linewidth=4,markersize=9,color=col,label=name)
                for xx,v in zip(x,vals):ax.annotate(str(v),(xx,v),xytext=(0,offset),textcoords='offset points',ha='center',fontsize=16)
        ax.set_xticks(x,labels);ax.set_ylabel(unit);ax.set_ylim(0,max(a+(b or []))*1.27);ax.grid(axis='y',alpha=.22);ax.set_axisbelow(True)
        if b:ax.legend(loc='upper center',ncol=2,frameon=False)
    fig.text(.5,.035,'Illustrative practice data • Describe the main features and make comparisons.',ha='center',fontsize=14,color='#52657a')
    fig.subplots_adjust(left=.13,right=.94,top=.83,bottom=.15)
    buf=BytesIO();fig.savefig(buf,format='png');plt.close(fig);buf.seek(0);Image.open(buf).convert('RGB').save(root/img,'WEBP',quality=93)
    scoring={}
    for level,ss in zip(['elementary','junior_high','high_school'],[sent[:2],sent[1:4],sent[3:]]):
        scoring[level]={'words':[{'text':w,'ja':j,'type':'detail','points':10} for w,j in [('chart' if kind!='table' else 'table','グラフ' if kind!='table' else '表'),('number' if kind!='pie' else 'percent','数' if kind!='pie' else 'パーセント')]],'chunks':[{'text':p,'ja':j,'type':'detail','points':20} for p,j in [('the most','最も'),('the least','最も少ない')] if any(p in q[0].lower() for q in ss)],'sentences':[{'text':e,'ja':j,'grammar':g,'type':'gist' if k==0 else 'detail','coverageCategories':['object','gist'] if k==0 else (['attribute','detail'] if k==1 else ['detail']),'points':40} for k,(e,j,g) in enumerate(ss)]}
    scoring['elementary']['sentences'].insert(0,{'text':f'This {"table" if kind=="table" else "chart"} shows {title.lower()}.','ja':f'この図は{ja.split("（")[0]}を示しています。','grammar':'現在形','type':'gist','coverageCategories':['object'],'points':40})
    d={'id':id,'imageSrc':img,'titleEn':title,'titleJa':ja,'category':'chart','description':'架空の練習データです。全体の特徴、具体的な数値、比較を英語で説明しましょう。','timeLimit':60,'scoringData':scoring,'pins':{},'chartData':{'labels':labels,'series':[a]+([b] if b else []),'unit':unit}}
    (root/f'data/themes/{id}.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
    if id not in ids:ids.append(id)
(root/'data/theme_list.json').write_text(json.dumps(ids,ensure_ascii=False,indent=2)+'\n')
