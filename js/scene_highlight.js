/* Shared, conservative scene grounding for Snapshot support and review.
   Registered points are approximate, not visually verified bounding boxes. */
window.PicSpeakSceneHighlight=(function(){
  const tokens=s=>window.picSpeakTokens(String(s||'').replace(/_/g,' '));
  const stop=new Set([...window.STOP_WORDS,'her','his','their','our','my','your','this','that','these','those','who','which','what','has','have','had','been','being','can','could','may','might','will','would','very','many','much','several','some','another','other','two','three','four','one','more','also','seem','seems','look','looks','see','show','shows','people','person','scene','picture','image','something','someone']);
  const groups=[
    'woman female lady mother','man male gentleman father','boy son','girl daughter','child kid youngster','student pupil learner','teacher instructor educator','worker employee staff','doctor physician medic','nurse caregiver','police officer policeman policewoman','driver motorist','traveler traveller passenger commuter','customer shopper buyer','shop store','car automobile vehicle','bike bicycle','train railway','bag backpack rucksack','suitcase luggage baggage','wallet purse','cup mug','coffee beverage drink','book volume','glasses spectacles eyeglasses','screen monitor display','phone smartphone cellphone','table desk','chair seat','window glass','door entrance doorway','board blackboard whiteboard','picture painting artwork','brush paintbrush','tree foliage leaves leaf','sun sunlight sunshine sunny','street road sidewalk pavement','river stream','sea ocean','dog puppy','cat kitten','meal food dish','clothes clothing outfit uniform','sweater jumper','hair hairstyle','face expression','hand finger','smile smiling','run running rush hurry','read reading','write writing','cook cooking','sleep sleeping','talk speaking conversation','point pointing gesture','worry worried anxious nervous distressed','happy glad cheerful pleased','sad unhappy upset','angry mad furious','afraid frightened scared','tired exhausted weary','relaxed calm peaceful','computer laptop pc notebookcomputer','tv television','sofa couch','sketch sketchbook','erase erasing eraser','sweep sweeping broom','soccer football','tennis racket racquet','pencil pen','hat cap','coat jacket','truck lorry','bike bicycle cycle','picture photograph photo','speak speaking talk talking','sit sitting seated','stand standing upright','shop shopping','swim swimming','paint painting','cook cooking','clean cleaning','sleep asleep','smile smiling laughter laugh laughing'
  ].map(s=>s.split(' '));
  const irregular={men:'man',women:'woman',children:'child',people:'person',feet:'foot',teeth:'tooth',mice:'mouse',leaves:'leaf',geese:'goose',knives:'knife',shelves:'shelf'};
  const eq=(a,b)=>{a=irregular[a]||a;b=irregular[b]||b;return a===b||window.picSpeakWordEquivalent(a,b)||window.picSpeakWordEquivalent(b,a);};
  const alias=(a,b)=>groups.some(g=>g.some(t=>eq(a,t))&&g.some(t=>eq(b,t)));
  const valid=p=>p&&p.x!=null&&p.y!=null&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))&&Number(p.x)>=0&&Number(p.x)<=100&&Number(p.y)>=0&&Number(p.y)<=100;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const informative=s=>tokens(s).filter(t=>!stop.has(t));
  // Manually inspected source images. Approximate visible regions in percent.
  // These are highlight-only; original scoring and teaching content stay unchanged.
  const visualRegions={
  "390": [
    [
      "background|other students",
      "背景の子どもたち",
      [
        53,
        28,
        85,
        20
      ]
    ],
    [
      "food|sandwich|fruit|cookie|share|eating",
      "食べ物と手元",
      [
        56,
        68,
        40,
        35
      ]
    ],
    [
      "mat|blanket",
      "ピクニックシート",
      [
        53,
        76,
        94,
        46
      ]
    ],
    [
      "children|students?|family|picnic|happy|joyful|enjoy|sitting|seated|smil|friends?",
      "ピクニックの子どもたち",
      [
        51,
        61,
        83,
        75
      ]
    ],
    [
      "tree|lush",
      "木々",
      [
        21,
        24,
        40,
        48
      ]
    ],
    [
      "grass|green area|park|landscape",
      "公園",
      [
        50,
        50,
        100,
        100
      ]
    ],
    [
      "dog",
      "犬",
      [
        94,
        56,
        12,
        18
      ]
    ],
    [
      "pond|water",
      "池",
      [
        81,
        35,
        37,
        14
      ]
    ]
  ],
  "396": [
    [
      "teacher|instructor|lecture|demonstrat|instruct",
      "先生と説明図",
      [
        32,
        39,
        50,
        76
      ]
    ],
    [
      "diagram|structure|formation|pose|gymnastics|synchroniz|coordinate|body movement",
      "組体操の説明図",
      [
        24,
        25,
        34,
        46
      ]
    ],
    [
      "students?|children|class|group|together|listening|kneeling|collaborative|practic",
      "説明を聞く児童",
      [
        56,
        69,
        88,
        61
      ]
    ],
    [
      "mat|cushion",
      "マット",
      [
        9,
        66,
        18,
        22
      ]
    ],
    [
      "boy|girl|child",
      "座っている児童",
      [
        57,
        73,
        84,
        50
      ]
    ],
    [
      "door|exit",
      "出入口",
      [
        62,
        34,
        15,
        39
      ]
    ],
    [
      "basket|hoop",
      "バスケットゴール",
      [
        93,
        9,
        14,
        18
      ]
    ]
  ],
  "theme_l2_046": [
    [
      "businessman.*left|black bag.*lap",
      "左側の会社員とバッグ",
      [
        20,
        65,
        27,
        70
      ]
    ],
    [
      "blue hoodie|young man.*right",
      "右手前の男性",
      [
        87,
        69,
        26,
        62
      ]
    ],
    [
      "standing.*bags|standing.*backpacks|standing.*shoulder bags",
      "立っている乗客とバッグ",
      [
        51,
        35,
        61,
        65
      ]
    ],
    [
      "straps|poles|linear perspective",
      "つり革・ポール",
      [
        51,
        21,
        80,
        42
      ]
    ],
    [
      "blue seats|blue bench|both sides",
      "左右の座席",
      [
        50,
        79,
        100,
        41
      ]
    ],
    [
      "sitting.*standing|seated.*standing|seats.*aisle|crowd|carriage|commut|urban|public space",
      "車内全体",
      [
        50,
        50,
        100,
        100
      ]
    ],
    [
      "phones?|smartphones?|digital devices|mobile technology|individual screens",
      "スマートフォンを見る乗客",
      [
        50,
        59,
        96,
        76
      ]
    ],
    [
      "standing",
      "通路に立つ乗客",
      [
        52,
        36,
        64,
        67
      ]
    ],
    [
      "sitting|seated",
      "座っている乗客",
      [
        50,
        74,
        100,
        52
      ]
    ],
    [
      "passengers?|people|ages",
      "車内の乗客",
      [
        50,
        54,
        100,
        91
      ]
    ]
  ],
  "theme_l2_059": [
    [
      "background|other students",
      "背景の生徒",
      [
        50,
        39,
        100,
        48
      ]
    ],
    [
      "goal",
      "サッカーゴール",
      [
        90,
        29,
        20,
        14
      ]
    ],
    [
      "school building|windows",
      "校舎",
      [
        70,
        15,
        60,
        30
      ]
    ],
    [
      "hand|shoulder|gestur",
      "肩に置いた手",
      [
        49,
        51,
        37,
        34
      ]
    ],
    [
      "ball|central girl|central student|girl in the center",
      "中央の少女とボール",
      [
        48,
        61,
        25,
        76
      ]
    ],
    [
      "shirts|jersey|blue",
      "青いユニフォーム",
      [
        49,
        68,
        79,
        64
      ]
    ],
    [
      "girls|teammates|team|camaraderie|acculturat|welcome|belong|rapport|integration|inclusion",
      "手前のチームメイト",
      [
        49,
        58,
        80,
        84
      ]
    ],
    [
      "field|grass",
      "グラウンド",
      [
        50,
        86,
        100,
        25
      ]
    ]
  ],
  "theme_l2_069": [
    [
      "photo|portrait|frame|heirloom|records|progenitor",
      "家族写真",
      [
        50,
        75,
        24,
        31
      ]
    ],
    [
      "grandparents|elderly couple",
      "中央の祖父母",
      [
        50,
        54,
        32,
        58
      ]
    ],
    [
      "boy.*left",
      "左側の少年",
      [
        33,
        73,
        15,
        54
      ]
    ],
    [
      "girl.*right",
      "右側の少女",
      [
        75,
        75,
        15,
        50
      ]
    ],
    [
      "house|residence|domicile|architecture|roof",
      "背後の家屋",
      [
        49,
        22,
        91,
        43
      ]
    ],
    [
      "shoulder|gestures",
      "子どもの肩に添えた手",
      [
        53,
        69,
        62,
        31
      ]
    ],
    [
      "family|generation|ancestr|lineage|heritage|descendant|smile",
      "家族全体",
      [
        51,
        58,
        89,
        84
      ]
    ]
  ],
  "theme_l2_071": [
    [
      "red gloves",
      "赤いグローブ",
      [
        39,
        88,
        20,
        24
      ]
    ],
    [
      "blue gloves",
      "青いグローブ",
      [
        61,
        79,
        16,
        29
      ]
    ],
    [
      "taller|height|size difference|disparity|imbalance|stature|both|two boxers|stare down|stare-down|confront",
      "向かい合う2人",
      [
        50,
        51,
        51,
        96
      ]
    ],
    [
      "smaller|left|boxer in red|undaunted",
      "左側のボクサー",
      [
        37,
        59,
        22,
        80
      ]
    ],
    [
      "larger|right|fighter in blue|muscular|adversary|formidable",
      "右側のボクサー",
      [
        61,
        51,
        29,
        97
      ]
    ],
    [
      "gaze|eyes|intimidat|serious|focused",
      "互いを見つめる顔",
      [
        45,
        21,
        31,
        37
      ]
    ],
    [
      "crowd|people behind",
      "観客",
      [
        50,
        70,
        100,
        50
      ]
    ],
    [
      "spotlight|lights",
      "照明",
      [
        49,
        8,
        89,
        16
      ]
    ],
    [
      "ring|ropes",
      "リング",
      [
        50,
        77,
        100,
        44
      ]
    ]
  ],
  "theme_l2_074": [
    [
      "white helmet|undamaged helmet|comparison",
      "白いヘルメット",
      [
        48,
        90,
        14,
        19
      ]
    ],
    [
      "posters?|warning",
      "安全ポスター",
      [
        89,
        27,
        22,
        35
      ]
    ],
    [
      "crack|damag|defective|compromis|yellow helmet|pointing|integrity|didactic exemplar",
      "ひび割れたヘルメット",
      [
        59,
        29,
        16,
        26
      ]
    ],
    [
      "vests?|workers|trainees|listening",
      "研修を受ける作業員",
      [
        50,
        70,
        100,
        60
      ]
    ],
    [
      "instructor|man|teaching|lesson|training|demonstrat",
      "講師とヘルメット",
      [
        46,
        44,
        43,
        85
      ]
    ],
    [
      "protective equipment|protective gear|safety|inspection",
      "安全装備の研修",
      [
        50,
        57,
        100,
        86
      ]
    ]
  ],
  "theme_l2_057": [
    [
      "woman.*center|arms folded",
      "中央の女性",
      [
        48,
        42,
        13,
        55
      ]
    ],
    [
      "crouch|holding his head|forehead|elderly farmer",
      "しゃがんだ農家",
      [
        28,
        53,
        27,
        62
      ]
    ],
    [
      "holding their heads|farmers.*worried|subdued postures|farmers.*standing|farmers.*fac|bewail",
      "農家の人々",
      [
        48,
        38,
        95,
        69
      ]
    ],
    [
      "soil|cracked|cracks|parched",
      "ひび割れた土壌",
      [
        50,
        86,
        100,
        28
      ]
    ],
    [
      "crops?|plants?|harvest|wither|arid|farmland|devastat",
      "枯れた作物",
      [
        50,
        73,
        100,
        50
      ]
    ],
    [
      "sunlight|sun|glaring",
      "強い日差し",
      [
        78,
        8,
        18,
        16
      ]
    ],
    [
      "hills|landscape",
      "背景の丘",
      [
        50,
        44,
        100,
        18
      ]
    ],
    [
      "drought|farmer|agricultur|livelihood",
      "干ばつの畑と農家",
      [
        50,
        50,
        100,
        100
      ]
    ]
  ],
  "theme_l2_061": [
    [
      "clipboard|notebook|recording|documentation|writing|cataloging",
      "記録を取る女性",
      [
        91,
        26,
        18,
        47
      ]
    ],
    [
      "brush|brushing|researcher.*soil",
      "左側の女性とブラシ",
      [
        24,
        53,
        45,
        72
      ]
    ],
    [
      "flashlight|holding a light|illuminating|shining",
      "ライトを持つ男性",
      [
        39,
        28,
        23,
        52
      ]
    ],
    [
      "man.*right|digging|small tool",
      "右側の発掘作業",
      [
        78,
        45,
        37,
        69
      ]
    ],
    [
      "bones|skull|skeletal|human remains|pottery|pots|coins|relics?|artifacts?|vestiges|tablet|evidence|finds",
      "発掘された遺物",
      [
        50,
        78,
        52,
        36
      ]
    ],
    [
      "columns|stone|ruins.*made",
      "石造遺跡",
      [
        50,
        16,
        100,
        32
      ]
    ],
    [
      "archaeolog|researchers|team|excavat|ancient ruin",
      "発掘調査の場面",
      [
        50,
        50,
        100,
        100
      ]
    ]
  ]
};
  const visualConflicts={
  "390": [
    "A girl is wearing a white hat.",
    "Several students are wearing white hats to block the sun.",
    "Many lunch boxes are on the mat.",
    "They share various kinds of food from their lunch boxes.",
    "The atmosphere is joyful and vibrant as the students share food from their lunch boxes."
  ],
  "396": [
    "They high school students are more dynamic than the elementary students.",
    "It seems that the children are participating in a hands-on construction activity, learning valuable skills.",
    "The students who are kneeling are preparing for support.",
    "They are forming a structure together.",
    "There are several groups forming poses."
  ]
};
  function visualOverride(text,themeId){
    const id=String(themeId).replace(/^theme_(?=\d+$)/,'');
    if((visualConflicts[id]||[]).some(t=>tokens(t).join(' ')===tokens(text).join(' ')))return {conflict:true};
    if(id==='390'&&/\b(hat|hats|lunch box|lunch boxes)\b/i.test(text))return {conflict:true};
    const phrase=tokens(text).join(' ');
    const rules=visualRegions[id]||[];
    for(const [pattern,label,v] of rules)if(new RegExp('\\b(?:'+pattern+')','i').test(phrase))return {pin:{x:v[0],y:v[1],w:v[2],h:v[3]},label,kind:v[2]===100&&v[3]===100?'scene-wide':'visual-region'};
    return null;
  }
  function resolve(text,pins,themeId,key='',explicit=null){
    const words=tokens(text);
    if(!words.length)return null;
    if(explicit?.scope==='scene'||explicit?.scope==='unshown')return {pin:{x:50,y:50,w:100,h:100},label:explicit.label||(explicit.scope==='unshown'?'画像内に明確な描写なし':'場面全体'),kind:explicit.scope==='unshown'?'not-depicted':'scene-wide'};
    if(valid(explicit))return {pin:explicit,label:explicit.label||'登録範囲',kind:'registered'};
    const visual=visualOverride(text,themeId);if(visual?.conflict)return {pin:{x:50,y:50,w:100,h:100},label:'画像内に明確な描写なし',kind:'not-depicted'};if(visual)return visual;
    // Review regions for Missing Wallet, measured approximately from the actual scene.
    // Cover the depicted action, not merely a single keyword or its old point.
    if(String(themeId)==='theme_l2_001'){
      const phrase=words.join(' ');
      const regions=[
        [/\b(friend|point(?:s|ed|ing)?|gesture(?:s|d|ing)?|floor)\b/,[49,55,32,65],'friend / pointing'],
        [/\b(coffee|spill(?:s|ed|ing)?|beverage|drink|wipe|flustered|embarrassed)\b|\bcleaning up\b/,[87,70,25,55],'spilled coffee'],
        [/\b(boy|run(?:s|ning)?|rush(?:es|ing)?|hurr(?:y|ies|ying))\b|\bmiss(?:ing)? (?:his |the )?train\b/,[58,45,17,43],'running boy'],
        [/\b(departure|board|timetable)\b|\btwo travelers\b/,[77,17,43,30],'departure board'],
        [/\b(employee|worker|elderly|old man|assist(?:s|ing)?|help(?:s|ing)?|map|luggage|suitcase)\b/,[10,48,20,80],'station worker'],
        [/\b(worried|nervous|distressed|anxious|preoccupied|girl|student|bag|belongings|search(?:es|ing)?|look(?:s|ing)? for)\b/,[31,53,30,77],'girl / bag'],
        [/\bwallet\b|\bpossession\b/,[65,86,14,15],'wallet'],
        [/\b(ticket gates|gate)\b/,[53,40,25,26],'ticket gates']
      ];
      const region=regions.find(([re])=>re.test(phrase));
      if(region){const [,v,label]=region;return {pin:{x:v[0],y:v[1],w:v[2],h:v[3]},label,kind:'scene-override'};}
    }

    const terms=informative(text),hint=informative(key);
    const entries=Object.entries(pins||{}).filter(([,p])=>valid(p)).map(([name,pin])=>{
      // Legacy pins frequently have IDs such as girl1 or food2 and a separate
      // word property. Keep both the ID's descriptive words and the registered word.
      const normalizedName=name.replace(/([a-z])\d+(?=\b|_)/gi,'$1');
      const parts=[...new Set([...informative(normalizedName),...informative(pin.word||''),...informative(pin.label||'')])];
      return {name,pin,parts};
    }).filter(x=>x.parts.length);
    function mergeAnchors(anchors,label,kind){
      const xs=anchors.map(e=>Number(e.pin.x)),ys=anchors.map(e=>Number(e.pin.y));
      return {pin:{x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,w:clamp(Math.max(...xs)-Math.min(...xs)+25,25,100),h:clamp(Math.max(...ys)-Math.min(...ys)+40,40,100)},label,kind};
    }
    // Match grouped people to the registered members of that group.
    // Generic statements about the entire scene keep the full-scene fallback.
    const groupRules=[
      [/\b(family|parents)\b/,'family',/^(father|mother|parent|son|daughter|boy|girl|child|man|woman)$/],
      [/\b(children|kids)\b/,'children',/^(boy|girl|child|kid)$/],
      [/\b(boys)\b/,'boys',/^boy$/],
      [/\b(girls)\b/,'girls',/^girl$/],
      [/\b(students|pupils)\b/,'students',/^(student|pupil|boy|girl|child)$/],
      [/\b(passengers|commuters|travelers|travellers)\b/,'passengers',/^(passenger|commuter|traveler|traveller)$/]
    ];
    if(terms.length<=4||!entries.some(e=>e.parts.some(t=>terms.some(w=>eq(t,w))))){
      for(const [re,label,member] of groupRules)if(re.test(words.join(' '))){
        const anchors=entries.filter(e=>e.parts.some(t=>member.test(t)));
        if(anchors.length>=2)return mergeAnchors(anchors,label,'combined');
        if(anchors.length===1&&label!=='family')return {pin:{...anchors[0].pin,w:32,h:46},label,kind:'related'};
      }
    }
    const ranked=entries.map(e=>{
      const exact=e.parts.filter(t=>terms.some(w=>eq(t,w))).length;
      const related=e.parts.filter(t=>!terms.some(w=>eq(t,w))&&terms.some(w=>alias(t,w))).length;
      const focus=e.parts.filter(t=>hint.some(w=>eq(t,w))).length;
      const phrase=e.parts.length>1&&e.parts.every(t=>terms.some(w=>eq(t,w)));
      const full=e.parts.every(t=>terms.some(w=>eq(t,w)||alias(t,w)));
      return {...e,exact,related,score:exact*6+related*2+(phrase?4:0)+(full?2:0)+(exact||related?focus*3:0)};
    }).filter(e=>e.exact||e.related).sort((a,b)=>b.score-a.score);
    if(!ranked.length){
      // A singular pronoun can safely refer to a unique registered person of
      // the corresponding gender. Never infer a location from the word alone.
      const gender=words.some(w=>w==='she'||w==='her')?/^(woman|girl|female|lady|mother|daughter|sister)$/:
        words.some(w=>w==='he'||w==='his')?/^(man|boy|male|gentleman|father|son|brother)$/:null;
      const people=gender?entries.filter(e=>e.parts.some(t=>gender.test(t))):[];
      if(people.length===1){const e=people[0];return {pin:{...e.pin,w:Number(e.pin.w)||25,h:Number(e.pin.h)||40},label:e.name.replace(/_/g,' '),kind:'pronoun'};}
      // An action with a scene-specific registered tool can be grounded there.
      const phrase=words.join(' ');
      const activity= /\b(soccer|football)\b/.test(phrase)?/^(goal|ball|football|soccer)$/:/\btennis\b/.test(phrase)?/^(racket|racquet|court)$/:null;
      const anchors=activity?entries.filter(e=>e.parts.some(t=>activity.test(t))):[];
      if(anchors.length)return mergeAnchors(anchors,anchors.map(e=>e.name).join(' / '),'related');
      return null;
    }
    const top=ranked[0],ties=ranked.filter(e=>e.score===top.score);
    // Identical or nearby pin matches can be covered by one larger box.
    const nearby=ties.every(e=>Math.hypot(Number(e.pin.x)-Number(top.pin.x),Number(e.pin.y)-Number(top.pin.y))<=24);
    // Distinct, directly named anchors are legitimate even when separated.
    // Repeated names referring to different people remain ambiguous.
    const distinct=ties.every((e,i)=>ties.slice(0,i).every(other=>!e.parts.some(t=>other.parts.some(u=>eq(t,u))))&&e.exact>0);
    const plural=words.some(w=>['they','their','both','several','many','all','two','three','four'].includes(w)||Object.hasOwn(irregular,w)||(/s$/.test(w)&&ties.some(e=>e.parts.some(t=>t!==w&&eq(t,w)))));
    const groupMatch=plural&&ties.every(e=>e.exact>0||e.related>0);
    if(ties.length>1&&!nearby&&!distinct&&!groupMatch)return null;
    const points=ties.map(e=>e.pin);
    if(points.length>1){
      const xs=points.map(p=>Number(p.x)),ys=points.map(p=>Number(p.y));
      return {pin:{x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,w:clamp(Math.max(...xs)-Math.min(...xs)+22,22,100),h:clamp(Math.max(...ys)-Math.min(...ys)+29,29,100)},label:ties.map(e=>e.name.replace(/_/g,' ')).join(' / '),kind:'combined'};
    }
    // Use size hints from the source, otherwise distinguish persons and objects.
    const person=/\b(woman|man|girl|boy|child|student|teacher|worker|employee|person|doctor|nurse|player|traveler|passenger)\b/.test(top.parts.join(' '));
    return {pin:{...top.pin,w:Number(top.pin.w)|| (person?24:20),h:Number(top.pin.h)||(person?40:25)},label:top.name.replace(/_/g,' '),kind:top.exact?'registered':'related'};
  }
  function paint(mark,img,frame,res,labelEl){
    if(!mark)return false;
    mark.hidden=true;
    if(!img||img.hidden||!frame||!img.naturalWidth||!img.naturalHeight)return false;
    const b=img.getBoundingClientRect(),f=frame.getBoundingClientRect(),scale=Math.min(b.width/img.naturalWidth,b.height/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
    if(!w||!h)return false;
    // No guessed point when an expression is abstract, ambiguous, or unregistered.
    // Explicitly label the full-scene view instead.
    const p=res?.pin||{x:50,y:50,w:100,h:100};
    const bw=Math.min(w,Math.max(24,w*(Number(p.w)||20)/100)),bh=Math.min(h,Math.max(24,h*(Number(p.h)||25)/100));
    const x=clamp(w*Number(p.x)/100,bw/2,w-bw/2),y=clamp(h*Number(p.y)/100,bh/2,h-bh/2);
    mark.style.left=(b.left-f.left+(b.width-w)/2+x-(frame.clientLeft||0))+'px';
    mark.style.top=(b.top-f.top+(b.height-h)/2+y-(frame.clientTop||0))+'px';
    mark.style.width=bw+'px';mark.style.height=bh+'px';
    mark.dataset.scope=res&&!['scene-wide','not-depicted'].includes(res.kind)?'region':'scene';
    if(labelEl)labelEl.textContent=res?res.label:'場面全体・位置未特定';
    mark.hidden=false;return true;
  }
  return {resolve,paint};
})();
