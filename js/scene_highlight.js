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
  function resolve(text,pins,themeId,key='',explicit=null){
    const words=tokens(text);
    if(!words.length)return null;
    if(explicit?.scope==='scene'||explicit?.scope==='unshown')return {pin:{x:50,y:50,w:100,h:100},label:explicit.label||(explicit.scope==='unshown'?'画像内に明確な描写なし':'場面全体'),kind:explicit.scope==='unshown'?'not-depicted':'scene-wide'};
    if(valid(explicit))return {pin:explicit,label:explicit.label||'登録範囲',kind:'registered'};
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
