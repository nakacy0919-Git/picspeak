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
  // Exact sentence assignments: individually compared with the source illustration and surrounding model sentences.
  const inspectedSentenceRegions={
  "316": {
    "they are happy": {
      "label": "ソファで笑う三人の家族",
      "x": 72,
      "y": 60,
      "w": 49,
      "h": 80
    },
    "this is a living room": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "there are three people in the living room": {
      "label": "ソファで笑う三人の家族",
      "x": 72,
      "y": 60,
      "w": 49,
      "h": 80
    },
    "it is eight o'clock in the morning": {
      "label": "8時を示す壁時計",
      "x": 34,
      "y": 20,
      "w": 12,
      "h": 24
    },
    "it seems like they are spending quality time together on a weekend morning": {
      "label": "ソファで笑う三人の家族",
      "x": 72,
      "y": 60,
      "w": 49,
      "h": 80
    }
  },
  "317": {
    "the boy is tall": {
      "label": "手前の黒板を消す男子",
      "x": 32,
      "y": 62,
      "w": 27,
      "h": 76
    },
    "the sun is big": {
      "label": "窓の右上に見える太陽",
      "x": 91,
      "y": 25,
      "w": 18,
      "h": 35
    },
    "this is a school": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are wearing school uniforms": {
      "label": "教室を清掃する三人",
      "x": 49,
      "y": 62,
      "w": 60,
      "h": 76
    },
    "they are working hard because it is their cleaning duty": {
      "label": "教室を清掃する三人",
      "x": 49,
      "y": 62,
      "w": 60,
      "h": 76
    }
  },
  "322": {
    "they are in a classroom": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are sitting around the desk to study": {
      "label": "机を囲む四人の生徒",
      "x": 50,
      "y": 51,
      "w": 100,
      "h": 98
    },
    "they are discussing a problem together": {
      "label": "机を囲む四人の生徒",
      "x": 50,
      "y": 51,
      "w": 100,
      "h": 98
    },
    "they are drawing a line graph to analyze some data": {
      "label": "紙に描かれた折れ線グラフ",
      "x": 53,
      "y": 74,
      "w": 50,
      "h": 43
    },
    "they are working well as a team because interactive learning is important": {
      "label": "机を囲む四人の生徒",
      "x": 50,
      "y": 51,
      "w": 100,
      "h": 98
    }
  },
  "323": {
    "i see a sad boy": {
      "label": "右側の赤い服の少年",
      "x": 80,
      "y": 53,
      "w": 28,
      "h": 90
    },
    "they are happy": {
      "label": "左側の笑う生徒たちと絵",
      "x": 37,
      "y": 53,
      "w": 69,
      "h": 86
    },
    "they are making fun of him": {
      "label": "左側の笑う生徒たちと絵",
      "x": 37,
      "y": 53,
      "w": 69,
      "h": 86
    },
    "the group is laughing because one of them drew a funny picture of him": {
      "label": "左側の笑う生徒たちと絵",
      "x": 37,
      "y": 53,
      "w": 69,
      "h": 86
    },
    "the boy who is walking away looks very upset and lonely": {
      "label": "右側の赤い服の少年",
      "x": 80,
      "y": 53,
      "w": 28,
      "h": 90
    },
    "it is cruel to make fun of someone like this": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "we should not ignore such bad behavior in the schoolyard": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "328": {
    "they are in a classroom": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are very happy": {
      "label": "手前の二人の生徒",
      "x": 50,
      "y": 42,
      "w": 86,
      "h": 84
    },
    "they are pointing at a colorful bar chart": {
      "label": "タブレットの棒グラフと指",
      "x": 52,
      "y": 79,
      "w": 45,
      "h": 33
    },
    "they are smiling and learning together": {
      "label": "手前の二人の生徒",
      "x": 50,
      "y": 42,
      "w": 86,
      "h": 84
    },
    "they are analyzing data on a colorful bar chart together": {
      "label": "タブレットの棒グラフと指",
      "x": 52,
      "y": 79,
      "w": 45,
      "h": 33
    },
    "they seem to be enjoying their interactive learning in the classroom": {
      "label": "手前の二人の生徒",
      "x": 50,
      "y": 42,
      "w": 86,
      "h": 84
    }
  },
  "334": {
    "they play basketball": {
      "label": "赤と青のユニフォームの選手",
      "x": 50,
      "y": 65,
      "w": 96,
      "h": 68
    },
    "this is a gym": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are wearing red and blue uniforms": {
      "label": "赤と青のユニフォームの選手",
      "x": 50,
      "y": 65,
      "w": 96,
      "h": 68
    },
    "the score on the board is 40 to 38": {
      "label": "40対38の得点板",
      "x": 37,
      "y": 27,
      "w": 22,
      "h": 23
    },
    "everyone looks energetic because they are enjoying the competitive match": {
      "label": "赤と青のユニフォームの選手",
      "x": 50,
      "y": 65,
      "w": 96,
      "h": 68
    }
  },
  "347": {
    "they play music": {
      "label": "楽器を演奏する生徒たち",
      "x": 50,
      "y": 62,
      "w": 100,
      "h": 72
    },
    "they are very happy": {
      "label": "楽器を演奏する生徒たち",
      "x": 50,
      "y": 62,
      "w": 100,
      "h": 72
    },
    "they are playing music in a room": {
      "label": "楽器を演奏する生徒たち",
      "x": 50,
      "y": 62,
      "w": 100,
      "h": 72
    },
    "the girl has a guitar": {
      "label": "左寄りの紫色の服の生徒とギター",
      "x": 37,
      "y": 58,
      "w": 19,
      "h": 54
    },
    "they are playing their instruments happily": {
      "label": "楽器を演奏する生徒たち",
      "x": 50,
      "y": 62,
      "w": 100,
      "h": 72
    },
    "because they are collaborating well they seem to be having a lot of fun": {
      "label": "楽器を演奏する生徒たち",
      "x": 50,
      "y": 62,
      "w": 100,
      "h": 72
    }
  },
  "354": {
    "they are in a room": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are happy": {
      "label": "絵を描く三人と作品",
      "x": 58,
      "y": 69,
      "w": 84,
      "h": 60
    },
    "the girl is pointing at her painting on the table": {
      "scope": "unshown",
      "label": "画像内に明確な描写なし"
    },
    "they are expressing their creativity because they love art": {
      "label": "絵を描く三人と作品",
      "x": 58,
      "y": 69,
      "w": 84,
      "h": 60
    },
    "we can see some pottery and a sculpture on the cabinet in the background": {
      "label": "棚の壺と彫刻",
      "x": 50,
      "y": 45,
      "w": 19,
      "h": 27
    }
  },
  "357": {
    "they make things": {
      "label": "木工作業中の生徒たち",
      "x": 50,
      "y": 55,
      "w": 100,
      "h": 88
    },
    "they are happy": {
      "label": "木工作業中の生徒たち",
      "x": 50,
      "y": 55,
      "w": 100,
      "h": 88
    },
    "they are working in a workshop": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the boy cuts wood": {
      "label": "左側の男子と木材を切るのこぎり",
      "x": 24,
      "y": 55,
      "w": 45,
      "h": 90
    },
    "the boy is wearing safety glasses to protect his eyes": {
      "label": "左側の男子の保護眼鏡",
      "x": 27,
      "y": 29,
      "w": 17,
      "h": 16
    }
  },
  "365": {
    "i see a boy and a girl": {
      "label": "二人の生徒とロボット",
      "x": 50,
      "y": 48,
      "w": 77,
      "h": 84
    },
    "they are happy": {
      "label": "二人の生徒とロボット",
      "x": 50,
      "y": 48,
      "w": 77,
      "h": 84
    },
    "the tool is red": {
      "label": "少年の手元の赤いドライバー",
      "x": 35,
      "y": 62,
      "w": 18,
      "h": 23
    },
    "they are working together in a room": {
      "label": "二人の生徒とロボット",
      "x": 50,
      "y": 48,
      "w": 77,
      "h": 84
    },
    "the boy is using a red screwdriver": {
      "label": "少年の手元の赤いドライバー",
      "x": 35,
      "y": 62,
      "w": 18,
      "h": 23
    },
    "they are working together happily": {
      "label": "二人の生徒とロボット",
      "x": 50,
      "y": 48,
      "w": 77,
      "h": 84
    },
    "because they are working as a team they seem to be enjoying the activity": {
      "label": "二人の生徒とロボット",
      "x": 50,
      "y": 48,
      "w": 77,
      "h": 84
    }
  },
  "369": {
    "they are in a pool": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they swim fast": {
      "label": "水泳選手とプールのコース",
      "x": 49,
      "y": 59,
      "w": 95,
      "h": 77
    },
    "they are trying hard in a race": {
      "label": "水泳選手とプールのコース",
      "x": 49,
      "y": 59,
      "w": 95,
      "h": 77
    },
    "they are doing the front crawl which is a very fast swimming style": {
      "label": "手前のクロールの選手",
      "x": 37,
      "y": 81,
      "w": 69,
      "h": 26
    },
    "they are swimming vigorously because they want to win the race": {
      "label": "水泳選手とプールのコース",
      "x": 49,
      "y": 59,
      "w": 95,
      "h": 77
    }
  },
  "371": {
    "the boy points to a star": {
      "label": "星空を指さす左側の少年",
      "x": 20,
      "y": 61,
      "w": 37,
      "h": 76
    },
    "she has a star map": {
      "label": "右側の少女と星座早見表",
      "x": 79,
      "y": 65,
      "w": 41,
      "h": 70
    },
    "the boy is pointing at a star that he found": {
      "label": "星空を指さす左側の少年",
      "x": 20,
      "y": 61,
      "w": 37,
      "h": 76
    },
    "the boy is pointing toward a specific star while looking through the telescope": {
      "label": "左側の少年・指さす手・望遠鏡",
      "x": 32,
      "y": 59,
      "w": 60,
      "h": 82
    },
    "because they are so enthusiastic about astronomy they stayed up late tonight": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "373": {
    "the man is talking": {
      "label": "中央で話す男性",
      "x": 53,
      "y": 39,
      "w": 35,
      "h": 66
    },
    "they have smiles": {
      "label": "たき火を囲む人々",
      "x": 50,
      "y": 54,
      "w": 100,
      "h": 90
    },
    "it is night": {
      "label": "暗い空",
      "x": 48,
      "y": 13,
      "w": 88,
      "h": 24
    },
    "they are sitting around a campfire together": {
      "label": "たき火を囲む人々",
      "x": 50,
      "y": 54,
      "w": 100,
      "h": 90
    },
    "everyone looks very excited and happy": {
      "label": "たき火を囲む人々",
      "x": 50,
      "y": 54,
      "w": 100,
      "h": 90
    },
    "their faces are brightly illuminated by the glowing orange flames": {
      "label": "たき火を囲む人々",
      "x": 50,
      "y": 54,
      "w": 100,
      "h": 90
    },
    "the peaceful surroundings make the camping experience even more special": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "399": {
    "i see many people": {
      "scope": "unshown",
      "label": "画像内に明確な描写なし"
    },
    "the people stand in a room": {
      "scope": "unshown",
      "label": "画像内に明確な描写なし"
    },
    "they are looking at something": {
      "label": "弓を引く生徒と見守る生徒",
      "x": 35,
      "y": 50,
      "w": 64,
      "h": 98
    },
    "others are observing the draw carefully": {
      "label": "左側で見守る生徒",
      "x": 13,
      "y": 69,
      "w": 23,
      "h": 56
    },
    "they look focused and serious": {
      "label": "弓を引く生徒と見守る生徒",
      "x": 35,
      "y": 50,
      "w": 64,
      "h": 98
    },
    "the lead practitioner is drawing a yumi demonstrating intense concentration": {
      "label": "弓を引く中央の生徒",
      "x": 48,
      "y": 49,
      "w": 39,
      "h": 98
    },
    "the entire group seems deeply engaged in the procedure of kudo": {
      "label": "弓を引く生徒と見守る生徒",
      "x": 35,
      "y": 50,
      "w": 64,
      "h": 98
    }
  },
  "theme_l2_075": {
    "one student is bowing his head": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "the other student is sitting at a desk": {
      "label": "右側の生徒",
      "x": 78,
      "y": 50,
      "w": 36,
      "h": 70
    },
    "the seated student looks sad": {
      "label": "悲しそうな表情",
      "x": 79,
      "y": 33,
      "w": 20,
      "h": 37
    },
    "the standing student looks sorry": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "he may be saying sorry": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "one student appears to be apologizing to his classmate": {
      "label": "二人の生徒と壊れた作品",
      "x": 49,
      "y": 57,
      "w": 96,
      "h": 86
    },
    "the seated student looks disappointed as he examines the damage": {
      "label": "右側の生徒",
      "x": 78,
      "y": 50,
      "w": 36,
      "h": 70
    },
    "the standing student may feel responsible for what happened": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "he may be trying to admit his mistake and apologize sincerely": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "the standing student adopts a distinctly penitent posture suggesting genuine contrition over what has occurred": {
      "label": "頭を下げて謝る生徒",
      "x": 28,
      "y": 56,
      "w": 52,
      "h": 88
    },
    "the seated student's crestfallen expression indicates disappointment rather than outright anger": {
      "label": "悲しそうな表情",
      "x": 79,
      "y": 33,
      "w": 20,
      "h": 37
    },
    "if the standing student is responsible for the damage acknowledging his culpability would be an important first step toward reconciliation": {
      "label": "二人の生徒と壊れた作品",
      "x": 49,
      "y": 57,
      "w": 96,
      "h": 86
    },
    "sincere contrition generally involves not only apologizing but also attempting to rectify the consequences of one's actions": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the situation illustrates how taking responsibility for a mistake can help restore trust after an interpersonal conflict": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "overall the scene provides useful practice in describing penitent contrition remorse culpability restitution damaged relationships and reconciliation": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_028": {
    "the boy is throwing a baseball": {
      "label": "投球する生徒とネット",
      "x": 56,
      "y": 34,
      "w": 38,
      "h": 48
    },
    "he is throwing the ball at a net": {
      "label": "投球する生徒とネット",
      "x": 56,
      "y": 34,
      "w": 38,
      "h": 48
    },
    "he is wearing a helmet": {
      "label": "打者のヘルメット",
      "x": 23,
      "y": 23,
      "w": 10,
      "h": 15
    },
    "another boy is hitting a ball": {
      "label": "打者とバット",
      "x": 15,
      "y": 47,
      "w": 30,
      "h": 65
    },
    "the girl is holding a glove": {
      "label": "捕球する生徒とボール",
      "x": 84,
      "y": 64,
      "w": 30,
      "h": 45
    },
    "she is trying to catch the ball": {
      "label": "捕球する生徒とボール",
      "x": 84,
      "y": 64,
      "w": 30,
      "h": 45
    },
    "he appears to be aiming at the strike zone": {
      "label": "投球ネットの的",
      "x": 65,
      "y": 30,
      "w": 12,
      "h": 16
    },
    "she looks focused as the ball rolls toward her": {
      "label": "捕球する生徒とボール",
      "x": 84,
      "y": 64,
      "w": 30,
      "h": 45
    },
    "he is following through after making contact with the ball": {
      "label": "打者とバット",
      "x": 15,
      "y": 47,
      "w": 30,
      "h": 65
    },
    "her positioning suggests that she is developing quick reflexes and hand eye coordination through repeated fielding drills": {
      "label": "捕球する生徒とボール",
      "x": 84,
      "y": 64,
      "w": 30,
      "h": 45
    },
    "the ball traveling toward the protective net indicates that he has just made contact with it": {
      "label": "打者とバット",
      "x": 15,
      "y": 47,
      "w": 30,
      "h": 65
    },
    "the scene illustrates how repetitive sports training can develop precision coordination concentration and physical technique": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_062": {
    "a woman is showing them around the campus": {
      "label": "案内役の女性と伸ばした腕",
      "x": 82,
      "y": 63,
      "w": 36,
      "h": 74
    },
    "she is pointing to something on the right": {
      "label": "案内役の女性と伸ばした腕",
      "x": 82,
      "y": 63,
      "w": 36,
      "h": 74
    },
    "the weather is sunny and bright": {
      "label": "晴れた空",
      "x": 54,
      "y": 12,
      "w": 38,
      "h": 24
    },
    "one student is holding a phone": {
      "label": "スマートフォンを持つ生徒",
      "x": 54,
      "y": 64,
      "w": 14,
      "h": 68
    },
    "she is extending her arm to introduce a building or facility": {
      "label": "案内役の女性と伸ばした腕",
      "x": 82,
      "y": 63,
      "w": 36,
      "h": 74
    },
    "one student is using his smartphone to record part of the tour": {
      "label": "スマートフォンを持つ生徒",
      "x": 54,
      "y": 64,
      "w": 14,
      "h": 68
    },
    "they may be visiting the campus before deciding where to apply": {
      "label": "見学中の学生と案内役",
      "x": 50,
      "y": 63,
      "w": 100,
      "h": 74
    },
    "an aspirant cohort is touring the university in order to familiarize itself with the campus before making enrollment decisions": {
      "label": "見学中の学生と案内役",
      "x": 50,
      "y": 63,
      "w": 100,
      "h": 74
    },
    "one student is documenting the tour on his smartphone perhaps to review the campus later": {
      "label": "スマートフォンを持つ生徒",
      "x": 54,
      "y": 64,
      "w": 14,
      "h": 68
    },
    "the participants' attentive expressions suggest that they are seriously considering the institution as a possible destination for matriculation": {
      "label": "左側の見学者",
      "x": 30,
      "y": 63,
      "w": 60,
      "h": 74
    },
    "the multicultural composition of the group suggests that the institution may attract applicants from a wide range of backgrounds": {
      "label": "左側の見学者",
      "x": 30,
      "y": 63,
      "w": 60,
      "h": 74
    },
    "overall the scene provides useful practice in describing an aspirant cohort university orientation academic decision making campus facilities and multicultural interaction": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_013": {
    "they look happy": {
      "label": "三人のハイカー",
      "x": 41,
      "y": 54,
      "w": 67,
      "h": 88
    },
    "she has a large backpack": {
      "label": "左側の水筒を持つ少女とかばん",
      "x": 15,
      "y": 48,
      "w": 20,
      "h": 49
    },
    "she looks impressed by the beautiful scenery": {
      "label": "写真を撮る少女と滝",
      "x": 76,
      "y": 54,
      "w": 44,
      "h": 88
    },
    "she is also adjusting her backpack before they continue walking": {
      "label": "左側の水筒を持つ少女とかばん",
      "x": 15,
      "y": 48,
      "w": 20,
      "h": 49
    },
    "the group seems to be enjoying the peaceful mountain environment": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the male student is consulting a detailed map while comparing it with the directions displayed on the wooden sign": {
      "label": "地図を持つ少年と案内板",
      "x": 36,
      "y": 50,
      "w": 33,
      "h": 94
    },
    "she appears genuinely captivated by the scenery stretching into the distance": {
      "label": "写真を撮る少女と滝",
      "x": 76,
      "y": 54,
      "w": 44,
      "h": 88
    },
    "meanwhile the third hiker is replenishing her water supply at a fountain beside a wooden bench": {
      "label": "左側の水筒を持つ少女とかばん",
      "x": 15,
      "y": 48,
      "w": 20,
      "h": 49
    },
    "she is also readjusting her backpack presumably in preparation for the next stage of their hike": {
      "label": "左側の水筒を持つ少女とかばん",
      "x": 15,
      "y": 48,
      "w": 20,
      "h": 49
    },
    "the scene illustrates how outdoor activities can combine physical exercise navigation photography and an appreciation of nature": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_029": {
    "three students are practicing track and field": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "he is running very fast": {
      "label": "中央の短距離走者",
      "x": 48,
      "y": 50,
      "w": 22,
      "h": 57
    },
    "he is landing on both feet": {
      "label": "右側の走幅跳の選手と砂場",
      "x": 79,
      "y": 60,
      "w": 27,
      "h": 50
    },
    "they are practicing after school": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the three students are practicing different track and field events after school": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "he is leaning forward to build speed quickly": {
      "label": "中央の短距離走者",
      "x": 48,
      "y": 50,
      "w": 22,
      "h": 57
    },
    "her body position looks balanced and controlled": {
      "label": "左側のハードル選手",
      "x": 18,
      "y": 30,
      "w": 27,
      "h": 40
    },
    "he is extending both legs forward to make a good landing": {
      "label": "右側の走幅跳の選手と砂場",
      "x": 79,
      "y": 60,
      "w": 27,
      "h": 50
    },
    "his pronounced forward lean suggests that he is attempting to generate rapid acceleration during the opening phase of the sprint": {
      "label": "中央の短距離走者",
      "x": 48,
      "y": 50,
      "w": 22,
      "h": 57
    },
    "her streamlined posture indicates that she is trying to minimize the amount of time spent in the air": {
      "label": "左側のハードル選手",
      "x": 18,
      "y": 30,
      "w": 27,
      "h": 40
    }
  },
  "theme_l2_051": {
    "they are wearing colorful rescue clothes": {
      "label": "救助隊員と地図",
      "x": 50,
      "y": 60,
      "w": 100,
      "h": 80
    },
    "the land is covered with water": {
      "label": "背後の洪水被害",
      "x": 50,
      "y": 22,
      "w": 100,
      "h": 35
    },
    "the team is making a plan": {
      "label": "救助隊員と地図",
      "x": 50,
      "y": 60,
      "w": 100,
      "h": 80
    },
    "the worker in orange is pointing to a possible route": {
      "label": "中央の隊員と地図上の指",
      "x": 47,
      "y": 53,
      "w": 26,
      "h": 66
    },
    "muddy water has covered a large part of the valley": {
      "label": "背後の洪水被害",
      "x": 50,
      "y": 22,
      "w": 100,
      "h": 35
    },
    "the team is probably trying to find the safest way to reach the affected area": {
      "label": "救助隊員と地図",
      "x": 50,
      "y": 60,
      "w": 100,
      "h": 80
    },
    "their concentrated expressions suggest that they are weighing several options before committing to a particular course of action": {
      "label": "救助隊員と地図",
      "x": 50,
      "y": 60,
      "w": 100,
      "h": 80
    },
    "the damaged landscape in the background emphasizes the scale of the emergency confronting the team": {
      "label": "背後の洪水被害",
      "x": 50,
      "y": 22,
      "w": 100,
      "h": 35
    },
    "effective disaster response often requires responders to adapt their plans as conditions change unexpectedly": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "overall the scene provides useful practice in describing strategic planning collaboration natural disaster damage and decision making under pressure": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_063": {
    "a soccer player is lying on the ground": {
      "label": "倒れた水色の選手",
      "x": 51,
      "y": 75,
      "w": 27,
      "h": 22
    },
    "a player in red is standing near the injured player": {
      "label": "赤い選手と倒れた選手",
      "x": 50,
      "y": 58,
      "w": 28,
      "h": 56
    },
    "there are many fans in the stadium": {
      "label": "観客席",
      "x": 50,
      "y": 23,
      "w": 100,
      "h": 46
    },
    "a light blue player is lying on the field and holding his leg": {
      "label": "倒れた水色の選手",
      "x": 51,
      "y": 75,
      "w": 27,
      "h": 22
    },
    "a red player is standing close to the injured player": {
      "label": "赤い選手と倒れた選手",
      "x": 50,
      "y": 58,
      "w": 28,
      "h": 56
    },
    "the injured player's position on the ground appears to have intensified his teammates' dissatisfaction with the ruling": {
      "label": "赤い選手と倒れた選手",
      "x": 50,
      "y": 58,
      "w": 28,
      "h": 56
    },
    "their expansive gestures suggest that they perceive the decision as questionable or potentially biased": {
      "label": "左側の抗議する選手",
      "x": 21,
      "y": 57,
      "w": 42,
      "h": 70
    },
    "an official must maintain strict impartiality when adjudicating contentious situations under intense pressure": {
      "label": "右側の審判",
      "x": 76,
      "y": 52,
      "w": 17,
      "h": 83
    },
    "the contrasting reactions of the two teams illustrate how a single ruling can produce dramatically different interpretations": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "overall the scene provides useful practice in describing a partisan propensity perceived bias disputed decisions emotional protest and the importance of impartial officiating": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_030": {
    "she is standing on one foot": {
      "label": "中央のリボン選手とリボン",
      "x": 53,
      "y": 39,
      "w": 34,
      "h": 76
    },
    "they are practicing after school": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "she appears to be practicing a graceful movement": {
      "label": "中央のリボン選手とリボン",
      "x": 53,
      "y": 39,
      "w": 34,
      "h": 76
    },
    "her body posture looks careful and controlled": {
      "label": "右側のボール選手",
      "x": 79,
      "y": 45,
      "w": 21,
      "h": 62
    },
    "the three rhythmic gymnastics club members are engaged in apparatus specific training designed to refine elegance coordination and body control": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "her posture suggests that she is concentrating on both precision and graceful extension": {
      "label": "中央のリボン選手とリボン",
      "x": 53,
      "y": 39,
      "w": 34,
      "h": 76
    },
    "her upright stance indicates that she is trying to maintain stability while performing an elegant motion": {
      "label": "左側のフープ選手",
      "x": 17,
      "y": 49,
      "w": 20,
      "h": 57
    },
    "her raised posture and controlled expression suggest that balance concentration and fine control are essential to the exercise": {
      "label": "右側のボール選手",
      "x": 79,
      "y": 45,
      "w": 21,
      "h": 62
    },
    "the scene illustrates how rhythmic gymnastics requires athletes to combine flexibility elegance coordination technical precision and concentration": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_052": {
    "there is a watering can on the right": {
      "label": "右下のじょうろ",
      "x": 90,
      "y": 80,
      "w": 18,
      "h": 32
    },
    "tall purple flowers fill the left side of the garden": {
      "label": "左側の紫色の花",
      "x": 19,
      "y": 65,
      "w": 38,
      "h": 70
    },
    "the bee was probably attracted by the flowers in the garden": {
      "label": "花とハチ",
      "x": 26,
      "y": 40,
      "w": 50,
      "h": 45
    },
    "a small puncture surrounded by localized redness is clearly visible on the injured area": {
      "label": "手の赤い刺し跡",
      "x": 42,
      "y": 44,
      "w": 11,
      "h": 17
    },
    "the visible swelling appears to represent a localized inflammatory response around the puncture site": {
      "label": "手の赤い刺し跡",
      "x": 42,
      "y": 44,
      "w": 11,
      "h": 17
    },
    "she has momentarily stopped pruning the flowers in order to inspect the injured hand": {
      "label": "手を確認する女性",
      "x": 49,
      "y": 46,
      "w": 53,
      "h": 90
    },
    "the abundance of flowering plants provides a plausible reason for insects to be present in the garden": {
      "label": "花の咲いた庭",
      "x": 50,
      "y": 60,
      "w": 100,
      "h": 80
    },
    "overall the scene provides useful practice in describing physical reactions unexpected events gardening activity and cause and effect relationships": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_058": {
    "they are holding another man": {
      "label": "車のそばの三人",
      "x": 33,
      "y": 51,
      "w": 49,
      "h": 75
    },
    "the man looks afraid": {
      "label": "中央の男性の表情",
      "x": 43,
      "y": 28,
      "w": 10,
      "h": 16
    },
    "the businessman appears to be trying to resist": {
      "label": "中央の男性",
      "x": 37,
      "y": 54,
      "w": 21,
      "h": 66
    },
    "the scene suggests that the businessman is in serious trouble": {
      "label": "車のそばの三人",
      "x": 33,
      "y": 51,
      "w": 49,
      "h": 75
    },
    "his strained posture and alarmed expression suggest that he is resisting against his will": {
      "label": "中央の男性",
      "x": 37,
      "y": 54,
      "w": 21,
      "h": 66
    },
    "one assailant grips him from the left while the other restrains him beside the sliding door": {
      "label": "車のそばの三人",
      "x": 33,
      "y": 51,
      "w": 49,
      "h": 75
    },
    "reflections on the wet pavement intensify the visual tension of the confrontation": {
      "label": "ぬれた床と反射",
      "x": 39,
      "y": 87,
      "w": 78,
      "h": 26
    },
    "overall the scene provides useful practice in describing coercion resistance emotional distress spatial relationships and a rapidly developing emergency": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_087": {
    "they look surprised": {
      "label": "会議中の人々の表情",
      "x": 50,
      "y": 28,
      "w": 100,
      "h": 44
    },
    "something serious may have happened": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "everyone's facial expression suggests that the situation is extremely tense": {
      "label": "会議中の人々の表情",
      "x": 50,
      "y": 28,
      "w": 100,
      "h": 44
    },
    "the scene shows how serious misconduct can create conflict in a workplace": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "egregious misconduct may involve a flagrant breach of professional ethics company rules or legal obligations": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "if such misconduct had recently been uncovered the executive's fury could reflect a demand for immediate accountability": {
      "label": "中央の男性と破いた書類",
      "x": 50,
      "y": 40,
      "w": 40,
      "h": 62
    },
    "serious ethical violations can damage trust within an organization and trigger disciplinary or legal consequences": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "overall the scene provides useful practice in describing egregious misconduct outrage ethical breaches accountability confrontation corporate conflict and disciplinary consequences": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_019": {
    "they look happy": {
      "label": "三人のサイクリスト",
      "x": 50,
      "y": 51,
      "w": 91,
      "h": 86
    },
    "she is wearing a helmet": {
      "label": "左の少女のヘルメット",
      "x": 18,
      "y": 17,
      "w": 11,
      "h": 12
    },
    "another girl is taking a picture": {
      "label": "右の少女と海",
      "x": 83,
      "y": 37,
      "w": 34,
      "h": 52
    },
    "she looks impressed by the coastal scenery": {
      "label": "右の少女と海",
      "x": 83,
      "y": 37,
      "w": 34,
      "h": 52
    },
    "the three cyclists have paused along a scenic coastal route before continuing the next stage of their journey": {
      "label": "三人のサイクリスト",
      "x": 50,
      "y": 51,
      "w": 91,
      "h": 86
    },
    "one of his companions is replenishing her fluids while readjusting the strap of her protective helmet": {
      "label": "左の水を飲む少女",
      "x": 22,
      "y": 29,
      "w": 18,
      "h": 35
    },
    "the combination of hydration and safety checks indicates that she is preparing carefully before resuming the ride": {
      "label": "左の水を飲む少女",
      "x": 22,
      "y": 29,
      "w": 18,
      "h": 35
    }
  },
  "theme_l2_023": {
    "they look happy": {
      "label": "三人の演奏者",
      "x": 48,
      "y": 55,
      "w": 91,
      "h": 90
    },
    "another girl is singing": {
      "label": "右側の歌い手",
      "x": 81,
      "y": 50,
      "w": 20,
      "h": 86
    },
    "she appears to be listening to the guitarist so that they can stay together": {
      "label": "左側のキーボード奏者",
      "x": 18,
      "y": 57,
      "w": 34,
      "h": 81
    },
    "she is keeping the rhythm with one hand while singing": {
      "label": "右側の歌い手",
      "x": 81,
      "y": 50,
      "w": 20,
      "h": 86
    },
    "she appears highly engaged as she responds to the musical cues provided by the other performers": {
      "label": "左側のキーボード奏者",
      "x": 18,
      "y": 57,
      "w": 34,
      "h": 81
    },
    "her role appears to involve supporting both the melody and the overall harmony of the ensemble": {
      "label": "左側のキーボード奏者",
      "x": 18,
      "y": 57,
      "w": 34,
      "h": 81
    },
    "the scene illustrates how a successful musical performance depends on individual skill attentive listening and close coordination among performers": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_036": {
    "the student is scanning a code": {
      "label": "左の生徒のスマートフォンと自転車のコード",
      "x": 34,
      "y": 63,
      "w": 18,
      "h": 36
    },
    "the other student is wearing a helmet": {
      "label": "右の生徒のヘルメット",
      "x": 79,
      "y": 20,
      "w": 11,
      "h": 13
    },
    "the student is pointing at the road": {
      "label": "右の生徒の指す方向と自転車レーン",
      "x": 69,
      "y": 46,
      "w": 40,
      "h": 35
    },
    "there is a helmet in the basket": {
      "label": "左の自転車のかごの青いヘルメット",
      "x": 43,
      "y": 56,
      "w": 12,
      "h": 14
    },
    "they are learning together": {
      "label": "二人の生徒と自転車",
      "x": 50,
      "y": 55,
      "w": 85,
      "h": 90
    },
    "the student is wearing a helmet before starting the ride": {
      "label": "右の生徒のヘルメット",
      "x": 79,
      "y": 20,
      "w": 11,
      "h": 13
    },
    "the scene illustrates how learning to use an ordinary transportation service can also involve adapting to local technology infrastructure and social conventions": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_037": {
    "there is a large cafe near the water": {
      "label": "黒いカフェの建物",
      "x": 58,
      "y": 47,
      "w": 72,
      "h": 76
    },
    "the building is dark and very tall": {
      "label": "黒いカフェの建物",
      "x": 58,
      "y": 47,
      "w": 72,
      "h": 76
    },
    "there is a green lawn in front of the cafe": {
      "label": "手前の芝生",
      "x": 50,
      "y": 88,
      "w": 100,
      "h": 24
    },
    "a distinctive modern cafe stands beside a broad waterfront lawn": {
      "label": "黒いカフェの建物",
      "x": 58,
      "y": 47,
      "w": 72,
      "h": 76
    },
    "its dramatic angular architecture contrasts sharply with the broad relatively simple lawn surrounding the building": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "one visitor is approaching the entrance whereas the other is directing attention toward the open waterfront area": {
      "label": "左と中央の見学者",
      "x": 24,
      "y": 79,
      "w": 39,
      "h": 35
    },
    "the expansive sky scattered clouds grass trees and waterfront structures give the scene an open and atmospheric quality": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_038": {
    "this is a city street": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "there is a wide crosswalk in front": {
      "label": "手前の横断歩道",
      "x": 34,
      "y": 83,
      "w": 68,
      "h": 22
    },
    "this scene shows a modern intersection in a japanese city": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the scene is easy to describe because the main objects are clearly arranged": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the image presents an orderly urban streetscape centered on a city intersection in contemporary japan": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the wide pedestrian crossing in the foreground forms a clear focal point and leads the viewer's eye toward the waiting vehicles": {
      "label": "手前の横断歩道",
      "x": 34,
      "y": 83,
      "w": 68,
      "h": 22
    },
    "on the right the repeated striped awnings and columns help frame the sidewalk and create a recognizable architectural rhythm": {
      "label": "右側の縞模様の日よけと柱",
      "x": 89,
      "y": 36,
      "w": 22,
      "h": 72
    }
  },
  "theme_l2_067": {
    "the classroom looks quiet": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are thinking about success": {
      "label": "考えながら座っている三人の生徒",
      "x": 44,
      "y": 77,
      "w": 82,
      "h": 46
    },
    "they may have different ideas about what it means to be successful": {
      "label": "考えながら座っている三人の生徒",
      "x": 44,
      "y": 77,
      "w": 82,
      "h": 46
    },
    "the lesson appears to focus on discussion rather than memorizing facts": {
      "label": "ホワイトボードに書かれた問い",
      "x": 60,
      "y": 35,
      "w": 53,
      "h": 22
    },
    "the lesson may prompt them to consider whether personal fulfillment should carry as much weight as external achievement": {
      "label": "ホワイトボードに書かれた問い",
      "x": 60,
      "y": 35,
      "w": 53,
      "h": 22
    },
    "the classroom setting illustrates how education can extend beyond factual knowledge to include reflection on values and life goals": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "overall the image provides useful practice in describing introspection subjective criteria philosophical reflection personal values and contrasting notions of success": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_097": {
    "the line becomes almost flat at the end": {
      "label": "グラフ右下の横ばい部分",
      "x": 48,
      "y": 48,
      "w": 12,
      "h": 9
    },
    "the numbers are much lower than before": {
      "label": "下降するグラフ",
      "x": 32,
      "y": 30,
      "w": 48,
      "h": 51
    },
    "the value has fallen from about 250 to around 90": {
      "label": "下降するグラフ",
      "x": 32,
      "y": 30,
      "w": 48,
      "h": 51
    },
    "the final section appears to be becoming more stable": {
      "label": "グラフ右下の横ばい部分",
      "x": 48,
      "y": 48,
      "w": 12,
      "h": 9
    },
    "the company may have experienced poor performance for a long time": {
      "label": "下降するグラフ",
      "x": 32,
      "y": 30,
      "w": 48,
      "h": 51
    },
    "the recent stability may indicate that conditions are no longer getting worse": {
      "label": "グラフ右下の横ばい部分",
      "x": 48,
      "y": 48,
      "w": 12,
      "h": 9
    },
    "the prolonged downward trajectory indicates that the organization has endured a sustained period of weak performance": {
      "label": "下降するグラフ",
      "x": 32,
      "y": 30,
      "w": 48,
      "h": 51
    }
  },
  "theme_l2_016": {
    "they look happy": {
      "label": "三人の生徒とカヤック",
      "x": 52,
      "y": 55,
      "w": 88,
      "h": 83
    },
    "another girl is taking a picture": {
      "label": "右側の写真を撮る少女",
      "x": 84,
      "y": 51,
      "w": 17,
      "h": 72
    },
    "they are wearing life jackets": {
      "label": "三人の救命胴衣",
      "x": 53,
      "y": 42,
      "w": 78,
      "h": 34
    },
    "the other girl is standing on the dock and taking photographs": {
      "label": "右側の写真を撮る少女",
      "x": 84,
      "y": 51,
      "w": 17,
      "h": 72
    },
    "one of his companions is carefully launching another kayak from the shallow water near the shore": {
      "label": "左側の少女と黄色いカヤック",
      "x": 34,
      "y": 65,
      "w": 45,
      "h": 69
    },
    "the scene illustrates how outdoor recreation can combine physical exercise exploration photography and an appreciation of the natural environment": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_021": {
    "a girl is taking a picture": {
      "label": "左側の写真を撮る少女",
      "x": 17,
      "y": 61,
      "w": 20,
      "h": 78
    },
    "another girl is using a screen": {
      "label": "右側の少女と操作画面",
      "x": 81,
      "y": 70,
      "w": 38,
      "h": 60
    },
    "a big ray is swimming in the tank": {
      "label": "水槽上部のエイ",
      "x": 45,
      "y": 18,
      "w": 28,
      "h": 32
    },
    "she looks impressed by the size of the animal": {
      "label": "エイを撮る少女と水槽",
      "x": 34,
      "y": 28,
      "w": 53,
      "h": 48
    },
    "her expression suggests that she is captivated by the scale and graceful movement of the animal": {
      "label": "エイを撮る少女と水槽",
      "x": 34,
      "y": 28,
      "w": 53,
      "h": 48
    },
    "the scene illustrates how a recreational visit can also provide opportunities to learn about biodiversity habitats and marine conservation": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_024": {
    "two friends are sitting in a cafe": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    },
    "they look very happy": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    },
    "they are talking together": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    },
    "the two friends are catching up in a cozy cafe": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    },
    "they both look relaxed and pleased to be spending time together": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    },
    "their relaxed posture and warm smiles indicate a comfortable sense of companionship": {
      "label": "カフェで話す二人",
      "x": 45,
      "y": 46,
      "w": 51,
      "h": 66
    }
  },
  "theme_l2_025": {
    "two people are resting in a park": {
      "label": "木陰で休む二人",
      "x": 51,
      "y": 64,
      "w": 50,
      "h": 66
    },
    "he is sitting under a big tree": {
      "label": "男性と頭上の木",
      "x": 48,
      "y": 46,
      "w": 60,
      "h": 92
    },
    "they look relaxed": {
      "label": "木陰で休む二人",
      "x": 51,
      "y": 64,
      "w": 50,
      "h": 66
    },
    "the two friends seem relaxed after walking through the park": {
      "label": "木陰で休む二人",
      "x": 51,
      "y": 64,
      "w": 50,
      "h": 66
    },
    "the enormous branches overhead create a shaded and secluded resting area surrounded by lush vegetation": {
      "label": "頭上の枝と緑の木陰",
      "x": 52,
      "y": 24,
      "w": 96,
      "h": 48
    },
    "the scene illustrates how an outdoor excursion can provide opportunities for physical activity relaxation navigation and appreciation of nature": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_027": {
    "the boy is shooting the ball": {
      "label": "中央の選手と空中のボール",
      "x": 49,
      "y": 38,
      "w": 18,
      "h": 72
    },
    "he is jumping in the air": {
      "label": "中央の選手と空中のボール",
      "x": 49,
      "y": 38,
      "w": 18,
      "h": 72
    },
    "another boy is standing under the basket": {
      "label": "右側のリバウンドを待つ選手",
      "x": 74,
      "y": 58,
      "w": 17,
      "h": 55
    },
    "he is waiting for the ball": {
      "label": "右側のリバウンドを待つ選手",
      "x": 74,
      "y": 58,
      "w": 17,
      "h": 55
    },
    "the female player is maneuvering through a series of cones in order to develop greater agility and ball handling control": {
      "label": "左側の選手とカラーコーン",
      "x": 20,
      "y": 68,
      "w": 35,
      "h": 58
    },
    "his raised hands and bent knees suggest that he is prepared to retrieve the ball immediately after the shot": {
      "label": "右側のリバウンドを待つ選手",
      "x": 74,
      "y": 58,
      "w": 17,
      "h": 55
    }
  },
  "theme_l2_032": {
    "there are clean towels on the table": {
      "label": "テーブル上の白いタオル",
      "x": 40,
      "y": 70,
      "w": 13,
      "h": 15
    },
    "they are working together": {
      "label": "洗濯物を扱う二人",
      "x": 52,
      "y": 40,
      "w": 68,
      "h": 69
    },
    "another load of laundry appears to be drying in the machine behind them": {
      "label": "背後中央の乾燥機",
      "x": 56,
      "y": 32,
      "w": 18,
      "h": 43
    },
    "the pair seem to be sharing the household tasks efficiently": {
      "label": "洗濯物を扱う二人",
      "x": 52,
      "y": 40,
      "w": 68,
      "h": 69
    },
    "the two individuals are carrying out different stages of a routine household chore at a self service laundromat": {
      "label": "洗濯物を扱う二人",
      "x": 52,
      "y": 40,
      "w": 68,
      "h": 69
    },
    "the scene illustrates how even an ordinary household chore can involve planning organization cooperation and attention to detail": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_044": {
    "two people are eating at a restaurant": {
      "label": "食事中の二人とテーブル",
      "x": 46,
      "y": 69,
      "w": 68,
      "h": 61
    },
    "there is some food in front of him": {
      "label": "男性の手前の皿",
      "x": 42,
      "y": 79,
      "w": 14,
      "h": 11
    },
    "the woman is sitting on the right": {
      "label": "右側の女性",
      "x": 70,
      "y": 70,
      "w": 20,
      "h": 60
    },
    "the restaurant is bright and clean": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the warm lighting and wooden furniture make the restaurant look comfortable": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the absence of additional diners keeps the visual structure simple enough for students to focus on furniture objects and positional language": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_064": {
    "the people look serious": {
      "label": "会議参加者の表情",
      "x": 51,
      "y": 28,
      "w": 98,
      "h": 42
    },
    "they are making an emergency plan": {
      "label": "参加者と地図",
      "x": 50,
      "y": 57,
      "w": 100,
      "h": 86
    },
    "red and orange areas show where the danger may be greatest": {
      "label": "地図上の赤とオレンジの危険区域",
      "x": 50,
      "y": 79,
      "w": 34,
      "h": 36
    },
    "the team may be deciding which areas should be evacuated first": {
      "label": "地図上の赤とオレンジの危険区域",
      "x": 50,
      "y": 79,
      "w": 34,
      "h": 36
    },
    "their serious expressions suggest that the situation is very dangerous": {
      "label": "会議参加者の表情",
      "x": 51,
      "y": 28,
      "w": 98,
      "h": 42
    },
    "military and emergency personnel are participating in the briefing so that evacuation procedures can be coordinated efficiently": {
      "label": "右側の制服を着た隊員たち",
      "x": 81,
      "y": 48,
      "w": 37,
      "h": 48
    }
  },
  "theme_l2_072": {
    "the machine may have a problem": {
      "label": "赤く過熱するモーター",
      "x": 30,
      "y": 45,
      "w": 54,
      "h": 68
    },
    "the technician may be trying to find the cause of the overheating": {
      "label": "過熱部をカメラで調べる作業員",
      "x": 62,
      "y": 48,
      "w": 75,
      "h": 90
    },
    "finding the problem early could help prevent a serious breakdown": {
      "label": "赤く過熱するモーター",
      "x": 30,
      "y": 45,
      "w": 54,
      "h": 68
    },
    "if the anomaly were ignored continued overheating could cause components to deteriorate and eventually result in equipment failure": {
      "label": "赤く過熱するモーター",
      "x": 30,
      "y": 45,
      "w": 54,
      "h": 68
    },
    "detecting the problem at an early stage allows preventive maintenance to be carried out before the machinery suffers critical damage": {
      "label": "作業員と熱画像カメラ",
      "x": 78,
      "y": 48,
      "w": 44,
      "h": 96
    },
    "overall the scene provides useful practice in describing thermography thermal anomalies preventive maintenance equipment malfunction industrial safety and fault detection": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_073": {
    "the lights are shining on the water": {
      "label": "川面に映る花火の光",
      "x": 70,
      "y": 66,
      "w": 59,
      "h": 34
    },
    "the city looks bright and beautiful": {
      "label": "対岸の照明された建物",
      "x": 76,
      "y": 48,
      "w": 47,
      "h": 23
    },
    "the large number of spectators suggests that this may be an important public celebration": {
      "label": "手前と橋上の観客",
      "x": 47,
      "y": 73,
      "w": 94,
      "h": 54
    },
    "the riverfront has been transformed into a dazzling pyrotechnic spectacle attended by an enormous concourse of spectators": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "the illuminated towers and domed buildings on the opposite bank contribute to the resplendent atmosphere of the celebration": {
      "label": "対岸の照明された建物",
      "x": 76,
      "y": 48,
      "w": 47,
      "h": 23
    },
    "although the specific occasion cannot be identified from the image alone the scale of the festivities suggests that a significant event is being commemorated": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_080": {
    "the people look worried": {
      "label": "調査員の心配そうな表情",
      "x": 27,
      "y": 25,
      "w": 54,
      "h": 50
    },
    "poor sanitation can create serious health risks for animals": {
      "label": "汚れたケージと中の動物",
      "x": 82,
      "y": 50,
      "w": 36,
      "h": 100
    },
    "the visibly inadequate sanitation may expose the animals to disease stress and prolonged physical discomfort": {
      "label": "汚れたケージと中の動物",
      "x": 82,
      "y": 50,
      "w": 36,
      "h": 100
    },
    "the investigators' grave expressions suggest that they regard the situation as a serious animal welfare concern": {
      "label": "調査員の心配そうな表情",
      "x": 27,
      "y": 25,
      "w": 54,
      "h": 50
    },
    "if neglect were substantiated substantial intervention might be required to remediate the facility and improve the animals' welfare": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "prolonged confinement in such deplorable surroundings could constitute a serious failure to provide adequate care": {
      "label": "汚れたケージと中の動物",
      "x": 82,
      "y": 50,
      "w": 36,
      "h": 100
    }
  },
  "theme_l2_006": {
    "a man dropped his tray": {
      "label": "中央のトレーを落とす男性",
      "x": 51,
      "y": 47,
      "w": 24,
      "h": 73
    },
    "he looks very surprised": {
      "label": "中央の男性の驚いた表情",
      "x": 49,
      "y": 23,
      "w": 11,
      "h": 20
    },
    "a woman is moving her chair": {
      "scope": "unshown",
      "label": "画像内に明確な描写なし"
    },
    "a man is holding his computer": {
      "label": "右奥のノートパソコンを持つ男性",
      "x": 81,
      "y": 40,
      "w": 15,
      "h": 48
    },
    "the scene illustrates how several minor mishaps can occur simultaneously in a congested public space and require cooperation from the people nearby": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_015": {
    "three people are working in the garden": {
      "label": "ベランダで園芸をする三人",
      "x": 60,
      "y": 47,
      "w": 78,
      "h": 94
    },
    "they look happy": {
      "label": "ベランダで園芸をする三人",
      "x": 60,
      "y": 47,
      "w": 78,
      "h": 94
    },
    "she is looking at the leaves": {
      "label": "少女と確認しているトマトの葉",
      "x": 61,
      "y": 24,
      "w": 30,
      "h": 45
    },
    "she is adding fresh soil around the plant": {
      "label": "母親の手元と土の入った鉢",
      "x": 41,
      "y": 65,
      "w": 28,
      "h": 57
    },
    "the scene illustrates how urban residents can practice sustainable gardening even when they have only a limited amount of outdoor space": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_018": {
    "the room is being cleaned": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    },
    "they are working together": {
      "label": "片付けをする三人と室内",
      "x": 50,
      "y": 50,
      "w": 96,
      "h": 92
    },
    "the room is becoming more organized as they work together": {
      "label": "片付けをする三人と室内",
      "x": 50,
      "y": 50,
      "w": 96,
      "h": 92
    },
    "her posture suggests that she is considering both the appearance of the room and the amount of natural light available": {
      "label": "窓辺の母親と鉢植え",
      "x": 37,
      "y": 41,
      "w": 23,
      "h": 62
    },
    "the scene illustrates how an ordinary household task can involve planning cooperation and careful attention to both practicality and appearance": {
      "scope": "scene",
      "label": "場面全体・内容の説明"
    }
  },
  "theme_l2_020": {
    "they are working together": {
      "label": "調べ学習をする三人",
      "x": 50,
      "y": 42,
      "w": 83,
      "h": 70
    },
    "she is checking the table of contents to find the information she needs": {
      "label": "左側の少女と開いた本",
      "x": 19,
      "y": 23,
      "w": 21,
      "h": 34
    },
    "she appears to be preparing an outline for their presentation": {
      "label": "右側の少女と付箋・発表構成案",
      "x": 75,
      "y": 55,
      "w": 37,
      "h": 64
    },
    "her use of both printed and digital materials suggests that the group is drawing on multiple sources": {
      "label": "机上の書籍とデジタル端末",
      "x": 62,
      "y": 74,
      "w": 76,
      "h": 50
    },
    "she seems to be synthesizing information from several sources in order to create a clear and logical structure": {
      "label": "右側の少女と付箋・発表構成案",
      "x": 75,
      "y": 55,
      "w": 37,
      "h": 64
    }
  }
};
  function visualOverride(text,themeId){
    const id=String(themeId).replace(/^theme_(?=\d+$)/,'');
    const exact=inspectedSentenceRegions[id]?.[tokens(text).join(' ')];
    if(exact){if(exact.scope==='unshown')return {conflict:true};if(exact.scope==='scene')return {pin:{x:50,y:50,w:100,h:100},label:exact.label,kind:'scene-wide'};return {pin:exact,label:exact.label,kind:'visual-region'};}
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
