import json, re
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image
from io import BytesIO
from matplotlib.patches import FancyBboxPatch, Rectangle, Circle
root=Path(__file__).resolve().parents[1]
colors=['#3478b8','#e9a23b','#53a58b','#9778bd','#df796c']
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':17,'axes.spines.top':False,'axes.spines.right':False,'text.color':'#23364c','axes.labelcolor':'#23364c'})
# Each entry includes original illustrative data, topic vocabulary and three levels of factual descriptions.
G=[
('pie','Household Spending','家庭の支出割合',['Food','Housing','Transport','Other'],[[35,30,20,15]],'Share of spending (%)','food:食費;housing:住居費;transport:交通費;spending:支出;budget:予算;household:世帯','Food accounts for 35 percent.|食費は35%を占めます。;Housing accounts for 30 percent.|住居費は30%です。;Food and housing together make up 65 percent.|食費と住居費を合わせると65%です。'),
('pie','Electricity Sources','発電方法の構成',['Gas','Solar','Wind','Hydro'],[[40,25,20,15]],'Share of electricity (%)','gas:ガス;solar:太陽光;wind:風力;hydro:水力;electricity:電力;generation:発電','Gas is the largest source.|ガスが最大の電源です。;Solar accounts for a quarter of electricity.|太陽光は電力の4分の1です。;Solar and wind together represent 45 percent.|太陽光と風力を合わせると45%です。'),
('bar','International Visitors','国別観光客数',['Japan','France','Italy','Australia'],[[30,80,55,10]],'Visitors (millions)','visitor:観光客;tourism:観光;country:国;destination:目的地;million:百万;travel:旅行','France has the most visitors.|フランスの観光客が最多です。;Italy receives 55 million visitors.|イタリアは5500万人の観光客を迎えます。;France receives eight times as many visitors as Australia.|フランスはオーストラリアの8倍の観光客を迎えます。'),
('bar','Smartphone Use by Age','年齢別スマートフォン利用率',['15–24','25–44','45–64','65+'],[[95,90,75,45]],'Users (%)','smartphone:スマートフォン;age:年齢;user:利用者;adult:成人;device:機器;usage:利用','The youngest group has the highest rate.|最年少層の利用率が最高です。;The rate for people aged 65 and over is 45 percent.|65歳以上の利用率は45%です。;The youngest and oldest groups differ by 50 percentage points.|最年少層と最年長層の差は50ポイントです。'),
('line','City Population','都市人口の変化',['2000','2005','2010','2015','2020','2025'],[[120,150,180,175,175,160]],'Population (thousands)','city:都市;population:人口;resident:住民;year:年;thousand:千;peak:最高値','The population reached 180 thousand in 2010.|2010年に人口は18万人に達しました。;It remained at 175 thousand between 2015 and 2020.|2015年から2020年は17万5千人で横ばいでした。;Despite a decline after 2010, population ended above its initial level.|2010年以降減少したものの当初より多くなりました。'),
('line','Electric Vehicle Adoption','電気自動車の普及率',['2015','2017','2019','2021','2023','2025'],[[2,4,8,15,25,40]],'Share of new cars (%)','vehicle:車両;electric:電気の;car:車;adoption:普及;market:市場;sales:販売','The share was two percent in 2015.|2015年の割合は2%でした。;The figure reached forty percent in 2025.|2025年に40%に達しました。;Adoption accelerated, rising by 15 percentage points in the final two years.|普及が加速し最後の2年間で15ポイント上昇しました。'),
('multi','Changing Travel Habits','交通手段の変化',['2010','2015','2020','2025'],[[20,25,30,35],[30,32,35,40],[50,43,35,25]],'Share of trips (%)','bus:バス;train:鉄道;car:車;trip:移動;commuter:通勤者;transport:交通','Car use fell from 50 to 25 percent.|車の利用率は50%から25%へ減少しました。;Train use reached forty percent in 2025.|鉄道利用は2025年に40%となりました。;Bus and train use rose while car use declined.|バスと鉄道利用が増える一方、車利用は減少しました。'),
('multi','Internet Access','3地域のインターネット普及率',['2010','2015','2020','2025'],[[60,72,85,95],[35,55,75,90],[15,30,55,80]],'Households with access (%)','internet:インターネット;access:利用環境;household:世帯;region:地域;connection:接続;rate:割合','All three regions show an increase.|3地域とも増加しています。;Region C rose from fifteen to eighty percent.|C地域は15%から80%へ上昇しました。;The gap between regions A and C narrowed from 45 to 15 percentage points.|AとCの差は45から15ポイントに縮まりました。'),
('stack','Energy Mix over Time','エネルギー構成の変化',['2015','2020','2025'],[[10,25,40],[20,30,35],[70,45,25]],'Share of electricity (%)','solar:太陽光;wind:風力;energy:エネルギー;electricity:電力;source:電源;mix:構成','Solar increased from ten to forty percent.|太陽光は10%から40%に増えました。;Wind accounted for 35 percent in 2025.|2025年の風力は35%です。;Solar and wind together made up three quarters in 2025.|2025年は太陽光と風力で4分の3を占めました。'),
('stack','Leisure Activities by Age','世代別余暇活動',['Teens','Adults','Seniors'],[[40,25,15],[35,30,20],[25,45,65]],'Share of leisure time (%)','leisure:余暇;sport:スポーツ;screen:画面;reading:読書;activity:活動;age:年齢','Teens spend forty percent of leisure time on screens.|10代は余暇の40%を画面利用に費やします。;Seniors spend 65 percent on reading.|高齢者は65%を読書に費やします。;Screen time accounts for a smaller share in older groups.|年齢が高い層ほど画面利用の割合が小さくなります。'),
('scatter','Study Time and Test Scores','学習時間と試験結果',['1','2','3','4','5','6','7','8'],[[45,58,54,70,76,80,91,88]],'Test score','study:学習;hour:時間;score:得点;test:試験;point:点;relationship:関係','The highest score shown is 91.|最高得点は91です。;The score is 45 at one hour and 88 at eight hours.|1時間では45点、8時間では88点です。;The points suggest a positive association, not proof of causation.|点は正の関連を示唆しますが因果関係の証明ではありません。'),
('scatter','Temperature and Ice Cream Sales','気温とアイスクリーム売上',['15','18','20','23','25','28','30','33'],[[20,30,28,45,55,65,60,85]],'Ice creams sold','temperature:気温;ice cream:アイスクリーム;sales:販売数;degree:度;weather:天気;point:点','Sales are highest at 33 degrees.|33度で販売数が最高です。;At 25 degrees, 55 ice creams are sold.|25度では55個売れています。;There is a generally positive association despite some variation.|ばらつきはあるものの全体に正の関連があります。')]
# Diagram data: labels, Japanese glosses, factual models.
D=[
('process','Water Cycle','水の循環','Evaporation:蒸発;Condensation:凝結;Precipitation:降水;Collection:集水','Water evaporates from the surface.|水は表面から蒸発します。;Water vapour condenses into clouds.|水蒸気は凝結して雲になります。;Precipitation returns water to the surface, completing the cycle.|降水で水が地表に戻り循環が完結します。'),
('process','Paper Recycling','紙のリサイクル','Collection:回収;Sorting:分別;Pulping:パルプ化;New paper:新しい紙','Used paper is collected.|使用済みの紙が回収されます。;The paper is sorted before pulping.|紙はパルプ化の前に分別されます。;The pulp is processed into new paper.|パルプが新しい紙に加工されます。'),
('process','Bread Production','パンの製造工程','Mix ingredients:材料を混ぜる;Knead dough:生地をこねる;Let dough rise:発酵させる;Bake:焼く','The ingredients are mixed first.|最初に材料を混ぜます。;The dough is kneaded and left to rise.|生地をこねて発酵させます。;After rising, the dough is baked to make bread.|発酵後、生地を焼いてパンを作ります。'),
('map','Town Centre Changes','街中心部の変化','Park:公園;Library:図書館;Shop:商店;Car park:駐車場;Cafe:カフェ;Bus station:バス停','The park remains in the north-west.|公園は北西に残っています。;The shop is replaced by a cafe.|商店はカフェに置き換わっています。;A bus station occupies the former car park site.|以前の駐車場の場所にバス停が建っています。'),
('map','School Campus Changes','学校敷地の変化','Playground:運動場;Classroom:教室;Garden:庭;Storage:倉庫;Science lab:理科室;Gym:体育館','The playground remains in the north-west.|運動場は北西に残っています。;The garden is replaced by a science lab.|庭は理科室に置き換わっています。;A gym occupies the former storage site.|以前の倉庫の場所に体育館が建っています。'),
('map','Seaside Village Changes','海辺の村の変化','Beach:海岸;Hotel:ホテル;Market:市場;Field:空き地;Museum:博物館;Restaurant:レストラン','The beach remains in the north-west.|海岸は北西に残っています。;The market is replaced by a museum.|市場は博物館に置き換わっています。;A restaurant occupies the former field site.|以前の空き地にレストランが建っています。'),
('diagram','Volcano Structure','火山の構造','Crater:火口;Vent:火道;Magma chamber:マグマだまり;Lava flow:溶岩流','The crater is at the top.|火口は頂上にあります。;Magma rises through the vent.|マグマは火道を上昇します。;Lava flows down the outer slope after reaching the surface.|地表に達した溶岩は外側斜面を流れ下ります。'),
('diagram','Solar Power System','太陽光発電の仕組み','Sunlight:太陽光;Solar panel:太陽光パネル;Inverter:インバーター;Home:住宅','Sunlight reaches the solar panel.|太陽光がパネルに届きます。;The panel converts light into direct-current electricity.|パネルが光を直流電力に変換します。;The inverter converts direct current into alternating current for the home.|インバーターが直流を住宅用の交流に変換します。'),
('diagram','Plant Water Transport','植物の水の移動','Roots:根;Stem:茎;Leaves:葉;Water vapour:水蒸気','Roots absorb water from the soil.|根が土壌から水を吸収します。;Water travels upward through the stem.|水は茎を通って上方へ移動します。;Water vapour leaves the plant through the leaves during transpiration.|蒸散によって葉から水蒸気が放出されます。')]
def pairs(s):return [tuple(x.split('|',1)) for x in s.split(';')]
def vocab(s):return [tuple(x.split(':',1)) for x in s.split(';')]
def nodes(ax,labels,cycle=False):
    ax.set_xlim(0,12);ax.set_ylim(0,6);ax.axis('off')
    pos=[(2.4,4.5),(9.6,4.5),(9.6,1.5),(2.4,1.5)] if cycle else [(1.5,3),(4.5,3),(7.5,3),(10.5,3)]
    for n,(x,y) in enumerate(pos):
        ax.add_patch(FancyBboxPatch((x-1.3,y-.65),2.6,1.3,boxstyle='round,pad=.1',facecolor=colors[n]+'30',edgecolor=colors[n],linewidth=2))
        ax.text(x,y,labels[n].replace(' ','\n',1) if len(labels[n])>15 else labels[n],ha='center',va='center',fontsize=17,fontweight='bold')
    for n in range(4 if cycle else 3):
        a=np.array(pos[n]);b=np.array(pos[(n+1)%4]);v=b-a; v=v/np.linalg.norm(v);offset=1.45 if abs(v[0])>.5 else .85
        ax.annotate('',b-v*offset,a+v*offset,arrowprops=dict(arrowstyle='-|>',lw=2.8,color='#475569'))
def maps(ax,labels):
    ax.set_xlim(0,12);ax.set_ylim(0,6);ax.axis('off')
    for j,ls in enumerate([labels[:4],[labels[0],labels[1],labels[4],labels[5]]]):
        x0=.4+j*6;ax.text(x0+2.5,5.7,['2010','2025'][j],ha='center',fontsize=22,fontweight='bold')
        ax.add_patch(Rectangle((x0,0.4),5,4.8,fill=False,edgecolor='#64748b',lw=2))
        ax.add_patch(Rectangle((x0+2.25,.4),.5,4.8,color='#d1d5db'))
        ax.add_patch(Rectangle((x0,2.55),5,.5,color='#d1d5db'))
        for n,label in enumerate(ls):
            x=x0+(0.15 if n%2==0 else 2.9);y=3.2 if n<2 else .65
            ax.add_patch(Rectangle((x,y),1.95,1.8,facecolor=colors[n]+'35',edgecolor=colors[n],lw=2))
            ax.text(x+.975,y+.9,label.replace(' ','\n'),ha='center',va='center',fontsize=15)
    ax.annotate('N',xy=(11.7,5.3),xytext=(11.7,4.3),ha='center',arrowprops={'arrowstyle':'->','lw':2})
# common vocabulary and phrases, level-specific; add topical phrase bank.
bank={
'chart':[
('chart:グラフ;number:数;high:高い;low:低い;more:より多い;less:より少ない;most:最多;least:最少;show:示す;change:変化','this chart shows|グラフは〜を示す;the highest figure|最高値;the lowest figure|最低値;more than|〜より多い;less than|〜より少ない;in total|合計で;the same as|〜と同じ;look at the chart|グラフを見る'),
('figure:数値;data:データ;compare:比較する;difference:差;overall:全体として;average:平均;category:項目;approximately:約;trend:傾向;rate:割合','according to the chart|グラフによると;the figure for|〜の数値;compared with|〜と比較して;the difference between|〜の間の差;the overall pattern|全体の傾向;slightly higher than|〜よりわずかに高い;in comparison with|〜と比較して;the data show that|データは〜を示す'),
('illustrate:示す;indicate:示す;represent:表す;respectively:それぞれ;roughly:およそ;notably:特に;whereas:一方;significant:顕著な;distribution:分布;contrast:対照','the data indicate that|データは〜を示す;the main feature is|主な特徴は〜;it is evident that|〜は明らかである;in contrast to|〜とは対照的に;by comparison|比較すると;the corresponding figure|対応する数値;roughly equivalent to|およそ〜に相当する;with regard to|〜に関して')],
'process':[
('first:最初;next:次;last:最後;step:段階;make:作る;change:変化;start:始める;finish:終える;then:次に;follow:続く','the first step|最初の段階;the next step|次の段階;after that|その後;at the end|最後に;step by step|段階的に;start with|〜から始める;move on to|〜に進む;this diagram shows|図は〜を示す'),
('process:工程;stage:段階;sequence:順序;material:材料;produce:生産する;prepare:準備する;complete:完了する;transform:変える;result:結果;procedure:手順','at this stage|この段階で;before moving on|次へ進む前に;is followed by|〜が続く;is used to|〜するために使われる;the final stage|最終段階;in the following step|次の段階で;go through a process|工程を経る;the sequence of steps|工程の順序'),
('subsequent:後続の;initial:最初の;convert:変換する;undergo:経る;consist:構成する;intermediate:中間の;output:生成物;mechanism:仕組み;phase:段階;transition:移行','the process begins with|工程は〜から始まる;the subsequent stage|次の段階;once this is complete|これが完了すると;is then converted into|次に〜へ変換される;prior to|〜に先だって;the final outcome|最終結果;through a series of stages|一連の段階を経て;the diagram illustrates|図は〜を示す')],
'map':[
('north:北;south:南;east:東;west:西;road:道路;map:地図;left:左;right:右;old:古い;new:新しい','on the left|左側に;on the right|右側に;in the north|北に;next to|〜の隣に;across from|〜の向かいに;in the corner|角に;the old map|昔の地図;the new map|新しい地図'),
('location:位置;building:建物;replace:置き換える;remain:残る;construct:建設する;remove:撤去する;area:区域;site:敷地;former:以前の;development:開発','in the north-west|北西に;in the south-east|南東に;is replaced by|〜に置き換わる;remains unchanged|変わらず残る;on the former site|以前の敷地に;the two maps show|2枚の地図は〜を示す;in the same location|同じ場所に;to the south of|〜の南に'),
('redevelop:再開発する;retain:維持する;occupy:占める;alteration:変更;layout:配置;infrastructure:基盤;adjacent:隣接した;conversion:転用;relocation:移転;transformation:変化','has been replaced by|〜に置き換えられた;has remained in place|その場所に残っている;occupies the former site|以前の敷地を占める;the overall layout|全体の配置;in the intervening years|その間の年月に;the most notable change|最も顕著な変化;the site formerly occupied by|以前〜があった場所;in contrast to the earlier map|以前の地図とは対照的に')],
'diagram':[
('part:部分;top:上;bottom:下;inside:内部;outside:外部;move:動く;flow:流れる;through:通って;from:〜から;into:〜の中へ','at the top|上部に;at the bottom|下部に;move through|〜を通って移動する;flow into|〜へ流れる;come from|〜から来る;this picture shows|この図は〜を示す;at the centre|中央に;move toward|〜に向かって移動する'),
('structure:構造;component:構成要素;function:機能;system:仕組み;transfer:移す;energy:エネルギー;release:放出する;absorb:吸収する;direction:方向;pathway:経路','the structure of|〜の構造;the function of|〜の機能;passes through|〜を通過する;is connected to|〜に接続される;plays a role in|〜の役割を果たす;from one part to another|一部から別の部分へ;the diagram shows how|図は仕組みを示す;as a result|結果として'),
('mechanism:機構;conversion:変換;transmission:伝達;circulation:循環;interact:相互作用する;facilitate:促進する;enable:可能にする;component:構成要素;transfer:移動;illustrate:示す','the mechanism by which|〜する仕組み;is responsible for|〜を担う;allows the system to|仕組みが〜できるようにする;the movement of|〜の移動;is transferred through|〜を通って移動する;the components work together|構成要素が連携する;the diagram illustrates how|図は〜の仕組みを示す;the resulting output|結果として生じるもの')]
}
extra={
'pie':'share:割合;percentage:百分率;proportion:比率;fraction:割合;constitute:占める;account:占める;combined:合計の;majority:多数;minority:少数',
'bar':'bar:棒;rank:順位;maximum:最大;minimum:最小;gap:差;exceed:上回る;outnumber:数で上回る;comparison:比較',
'line':'rise:上昇;fall:下降;increase:増加;decrease:減少;decline:減少;peak:最高値;growth:増加;trend:傾向',
'multi':'line:線;series:系列;rise:上昇;gap:差;diverge:離れる;converge:近づく;surpass:上回る;trend:傾向',
'stack':'stack:積み重ね;segment:区分;share:割合;proportion:比率;composition:構成;category:項目;total:合計;combined:合計の',
'scatter':'scatter:散布;point:点;association:関連;correlation:相関;variation:ばらつき;positive:正の;pattern:傾向;relationship:関係'}
extras={
'pie':'account for|〜を占める;make up|〜を占める;constitute a share|割合を占める;the largest proportion|最大の割合;the smallest share|最小の割合;the combined share|合計割合;the percentage of|〜の割合;represent a proportion|割合を表す',
'bar':'a bar chart|棒グラフ;the highest value|最高値;the lowest value|最低値;rank first|首位になる;the gap between|〜の差;more than twice|2倍より多い;the number of|〜の数;in descending order|降順で',
'line':'a line graph|折れ線グラフ;go up|上がる;increase over time|時間とともに増える;go down|下がる;the starting point|開始点;the final figure|最後の数値;over the period|期間にわたって;an upward trend|上昇傾向',
'multi':'multiple lines|複数の線;the two figures|2つの数値;over the same period|同じ期間に;the gap between|〜の差;follow a trend|傾向をたどる;the figure rose|数値が上昇した;compare the series|系列を比較する;the final figures|最終値',
'stack':'a stacked bar chart|積み上げ棒グラフ;the share of|〜の割合;make up|〜を占める;the combined total|合計;each segment|各区分;the composition of|〜の構成;the largest share|最大割合;the smallest share|最小割合',
'scatter':'a scatter plot|散布図;each data point|各データ点;the horizontal axis|横軸;the vertical axis|縦軸;a positive association|正の関連;the general pattern|全体傾向;some variation|多少のばらつき;correlation does not imply causation|相関は因果を意味しない'}
def entries(rows,typ,pts):
 return [{'text':e,'ja':j,'type':typ,'points':pts} for e,j in dict(rows).items()]
def sentence(e,j,k):return {'text':e,'ja':j,'grammar':'比較表現' if re.search(r'than|times|compared|highest|lowest|largest|most|least',e,re.I) else ('受動態' if re.search(r'is (replaced|collected|used|processed|given)|are (mixed|sold)',e,re.I) else '現在形・過去形'), 'type':'gist' if k==0 else 'detail','coverageCategories':['object','gist'] if k==0 else (['attribute','detail'] if k==1 else ['detail']), 'points':40}
def save(i,kind,title,ja,fig,topic,facts,labels,unit='',series=None):
 id=f'theme_l2_{i}';img=f'assets/images/l2_{i}.webp'
 fig.suptitle(title,fontsize=29,fontweight='bold',y=.94)
 fig.text(.5,.035,'Illustrative practice material • Describe the main features.',ha='center',fontsize=14,color='#52657a')
 b=BytesIO();fig.savefig(b,format='png');plt.close(fig);b.seek(0);Image.open(b).convert('RGB').save(root/img,'WEBP',quality=92)
 cat='chart' if kind in extra else kind
 sd={}
 fs=pairs(facts)
 for n,l in enumerate(['elementary','junior_high','high_school']):
  w,c=bank[cat][n]; tw=vocab(topic)
  if cat=='chart':tw+=vocab(extra[kind])
  # topic-specific short chunks from the factual models, plus genre-specific vocabulary
  tc=pairs(extras[kind]) if cat=='chart' else [(x.lower(),y) for x,y in vocab(topic)]
  # use meaningful factual clauses as practice chunks, never placeholder strings
  tc += [(e.rstrip('.'),j.rstrip('。')) for e,j in fs]
  intro={'chart':'This chart shows','process':'This diagram shows','map':'These maps show','diagram':'This diagram shows'}[cat]
  opener=(intro+' '+title.lower()+'.','この図は'+ja+'を示しています。')
  # all three factual sentences accessible per level; alternate ordering and richer framing by level
  if n==0: models=[opener,fs[0],fs[1]]
  elif n==1: models=[fs[0],fs[1],fs[2]]
  else: models=[fs[2],fs[1],fs[0]]
  sd[l]={'words':entries(vocab(w)+tw,'object',10),'chunks':entries(pairs(c)+tc,'detail',20),'sentences':[sentence(e,j,k) for k,(e,j) in enumerate(models)]}
 d={'id':id,'imageSrc':img,'titleEn':title,'titleJa':ja,'category':cat,'description':'オリジナルの練習教材です。全体の特徴と具体的な内容を英語で説明しましょう。','timeLimit':60,'scoringData':sd,'pins':{}}
 if series is not None:d['chartData']={'labels':labels,'series':series,'unit':unit}
 (root/f'data/themes/{id}.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
 return {k:d[k] for k in ('id','imageSrc','titleEn','titleJa','category')}
catalog=json.loads((root/'data/theme_catalog.json').read_text()); ids=json.loads((root/'data/theme_list.json').read_text());new=[]
for i,(kind,title,ja,labels,series,unit,topic,facts) in enumerate(G,107):
 fig,ax=plt.subplots(figsize=(12.8,7.2),dpi=120);fig.subplots_adjust(left=.14,right=.94,top=.80,bottom=.17)
 x=np.arange(len(labels)); names={113:['Bus','Train','Car'],114:['Region A','Region B','Region C'],115:['Solar','Wind','Other'],116:['Screen','Sport','Reading']}.get(i,[])
 if kind=='pie':ax.pie(series[0],labels=labels,autopct='%1.0f%%',startangle=90,counterclock=False,colors=colors,wedgeprops={'edgecolor':'white','linewidth':3},textprops={'fontsize':20})
 else:
  if kind=='bar':
   bars=ax.bar(x,series[0],.58,color=colors[0]);ax.bar_label(bars,padding=4,fontsize=19)
  elif kind=='stack':
   bottom=np.zeros(len(x))
   for n,ys in enumerate(series):
    bars=ax.bar(x,ys,.6,bottom=bottom,color=colors[n],label=names[n]);ax.bar_label(bars,label_type='center',fontsize=17);bottom+=ys
  elif kind=='scatter':
   x=np.array([int(v) for v in labels]);ax.scatter(x,series[0],s=115,color=colors[0]);ax.set_xlabel('Study time (hours)' if i==117 else 'Temperature (°C)')
  else:
   for n,ys in enumerate(series):
    ax.plot(x,ys,marker='o',lw=3,color=colors[n],label=names[n] if names else None)
    for xx,y in zip(x,ys):ax.annotate(str(y),(xx,y),xytext=(0,9 if n%2==0 else -19),textcoords='offset points',ha='center',fontsize=14)
  ax.set_xticks(x,labels);ax.set_ylabel(unit);ax.set_ylim(0,115 if kind=='stack' else max(max(s) for s in series)*1.25);ax.grid(axis='y',alpha=.18);ax.set_axisbelow(True)
  if names:ax.legend(loc='upper center',ncol=3,frameon=False,fontsize=15)
 new.append(save(i,kind,title,ja,fig,topic,facts,labels,unit,series))
for i,(kind,title,ja,topic,facts) in enumerate(D,119):
 fig,ax=plt.subplots(figsize=(12.8,7.2),dpi=120);fig.subplots_adjust(left=.05,right=.95,top=.82,bottom=.13);labels=[x for x,y in vocab(topic)]
 if kind=='map':maps(ax,labels)
 elif i==125:
  ax.set_xlim(0,12);ax.set_ylim(0,6);ax.axis('off')
  ax.fill([1,5,5.5,6.5,7,11],[.7,5,4.7,4.7,5,.7],color='#c9a27f',edgecolor='#79543d');ax.add_patch(Circle((6,1.3),.85,color='#e66c42'));ax.plot([6,6],[1.8,4.7],lw=15,color='#e66c42');ax.plot([6.4,7,8.2],[4.7,3.8,2.7],lw=9,color='#e66c42')
  for label,xy,txt in [('Crater',(6,4.7),(8,5.6)),('Vent',(6,3.2),(2,4)),('Magma chamber',(6,1.3),(2,.8)),('Lava flow',(7.7,3.1),(10,4))]:ax.annotate(label,xy,txt,arrowprops={'arrowstyle':'->'},fontsize=18,ha='center')
 else:nodes(ax,labels,cycle=i==119)
 new.append(save(i,kind,title,ja,fig,topic,facts,labels))
for row in new:
 if row['id'] not in ids:ids.append(row['id']);catalog.append(row)
(root/'data/theme_list.json').write_text(json.dumps(ids,ensure_ascii=False,indent=2)+'\n')
(root/'data/theme_catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
print('Created',len(new),'themes')
