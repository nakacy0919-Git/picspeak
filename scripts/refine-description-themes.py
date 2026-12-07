import json
from pathlib import Path
# elementary, junior, high school each receive distinct additional factual models.
rows=[
('Food is the largest category.|食費が最大の項目です。','Transport makes up one fifth of spending.|交通費は支出の5分の1です。','Food exceeds housing by five percentage points.|食費は住居費を5ポイント上回ります。'),
('Wind accounts for twenty percent.|風力は20%を占めます。','Hydro has the smallest share, at fifteen percent.|水力は15%で最小の割合です。','Gas alone represents a larger share than any other individual source.|ガス単独の割合は他のどの電源より大きいです。'),
('Australia has ten million visitors.|オーストラリアの観光客は1000万人です。','Japan receives fewer visitors than Italy.|日本の観光客はイタリアより少ないです。','France exceeds Italy by 25 million visitors.|フランスはイタリアを2500万人上回ります。'),
('The youngest group has a rate of 95 percent.|最年少層の割合は95%です。','The rate falls as the age group increases.|年齢層が上がるほど割合は下がります。','The difference between the two youngest groups is only five percentage points.|若い2層の差はわずか5ポイントです。'),
('The city had 120 thousand people in 2000.|2000年の人口は12万人でした。','The population fell by twenty thousand from 2010 to 2025.|2010年から2025年に人口は2万人減りました。','The population plateaued at 175 thousand for five years.|人口は17万5千人で5年間横ばいでした。'),
('The share went up every time.|割合は毎回増えました。','The share doubled from 2017 to 2019.|2017年から2019年に割合は倍増しました。','The final share was twenty times the initial figure.|最後の割合は当初の20倍でした。'),
('Cars were the most common choice in 2010.|2010年は車が最も一般的でした。','Train and car use were equal in 2020.|2020年の鉄道と車の利用率は同じでした。','By 2025, train travel had overtaken car travel by fifteen percentage points.|2025年までに鉄道は車を15ポイント上回りました。'),
('Region A has the highest rate in every year.|A地域は毎年最高の割合です。','Region B reached ninety percent in 2025.|B地域は2025年に90%に達しました。','Region C recorded the largest absolute increase of 65 percentage points.|C地域は65ポイントで最大の増加を記録しました。'),
('Other sources made up seventy percent in 2015.|2015年はその他の電源が70%でした。','The share of other sources fell by 45 percentage points.|その他の電源の割合は45ポイント減りました。','By 2025, solar alone accounted for a greater share than wind.|2025年には太陽光単独の割合が風力を上回りました。'),
('Reading takes up 25 percent of teens’ leisure time.|読書は10代の余暇の25%です。','Adults spend 30 percent of leisure time on sport.|成人は余暇の30%をスポーツに費やします。','Reading accounts for an increasingly large proportion across the age groups.|年齢層が上がるほど読書の割合が大きくなります。'),
('The lowest score shown is 45.|表示された最低点は45です。','At three hours the score is lower than at two hours.|3時間の点数は2時間より低いです。','The relationship is not perfectly linear, as the scores fluctuate at some points.|一部で得点が変動するため完全な直線関係ではありません。'),
('At 15 degrees, twenty ice creams are sold.|15度では20個売れています。','Sales at thirty degrees are lower than at twenty-eight degrees.|30度での売上は28度より少ないです。','The observed association is positive overall, although individual observations deviate from the trend.|一部の観測値は傾向から外れますが全体的には正の関連があります。'),
('Rain falls from clouds.|雨は雲から降ります。','Collection is followed by evaporation.|集水の次に蒸発が起こります。','The four stages form a continuous cycle rather than a linear sequence.|4段階は直線的な順序ではなく連続する循環を形成します。'),
('New paper comes at the end.|最後に新しい紙ができます。','Pulping takes place after sorting.|パルプ化は分別後に行われます。','The sequence depicts the transformation of used paper into a new product.|工程は使用済みの紙が新製品になる過程を示します。'),
('The last step is baking.|最後の段階は焼くことです。','Kneading follows the mixing of ingredients.|材料を混ぜた後に生地をこねます。','The production process consists of four successive stages.|製造工程は連続した4段階からなります。'),
('The library is on the right.|図書館は右側にあります。','The cafe is in the south-west of the new map.|新しい地図の南西にカフェがあります。','While the park and library have been retained, the two southern sites have changed.|公園と図書館は維持され、南側の2つの敷地は変化しました。'),
('The classroom is on the right.|教室は右側にあります。','The science lab is in the south-west.|理科室は南西にあります。','The two southern sites have been redeveloped while the northern facilities remain unchanged.|北側の施設は変わらず、南側の2敷地は再開発されました。'),
('The hotel is on the right.|ホテルは右側にあります。','The museum is in the south-west.|博物館は南西にあります。','The former market and field have been converted into visitor facilities.|以前の市場と空き地は訪問者向け施設に変わりました。'),
('The magma chamber is below the vent.|マグマだまりは火道の下にあります。','The vent connects the chamber to the crater.|火道はマグマだまりと火口をつなぎます。','The cross-section illustrates the pathway from the magma chamber to the surface.|断面図はマグマだまりから地表への経路を示します。'),
('The home is at the end of the diagram.|住宅は図の最後にあります。','Electricity passes from the panel to the inverter.|電力はパネルからインバーターに移動します。','The system illustrates how solar energy is converted into electricity used in the home.|太陽エネルギーが家庭用電力に変換される仕組みを示します。'),
('Water enters the roots.|水は根から入ります。','Water moves from the roots to the leaves.|水は根から葉へ移動します。','The diagram illustrates the pathway of water from uptake to transpiration.|図は吸水から蒸散までの水の経路を示します。')]
for i,rs in enumerate(rows,107):
 p=Path(f'data/themes/theme_l2_{i}.json');d=json.loads(p.read_text())
 for l,s in zip(['elementary','junior_high','high_school'],rs):
  en,ja=s.split('|');o=d['scoringData'][l]
  o['sentences'].append({'text':en,'ja':ja,'grammar':'比較表現' if any(x in en for x in ['than','highest','lowest','times','largest','smaller']) else '受動態' if 'has been' in en or 'have been' in en else '現在形・過去形','type':'detail','coverageCategories':['detail'],'points':40})
  # remove full sentence chunks; use meaningful short topic-specific phrases instead.
  ss={v['text'].rstrip('.') for q in d['scoringData'].values() for v in q['sentences']}
  o['chunks']=[v for v in o['chunks'] if v['text'] not in ss]
  for v in o['words']:
   if ' ' in v['text']: 
    if not any(k['text']==v['text'] for k in o['chunks']):o['chunks'].append({**v,'type':'detail','points':20})
  o['words']=[v for v in o['words'] if ' ' not in v['text']]
 p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
