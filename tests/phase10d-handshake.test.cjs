const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('bridge/copeak-lms-bridge.js','utf8');
const assignment='11111111-1111-1111-1111-111111111111',origin='https://classroom.example';
function fixture(hasOpener){
 const messages=[],listeners={},notices=[];let intervals=0,requests=0,storageReads=0;
 const opener={postMessage:(msg,to)=>messages.push({msg,to})};
 const window={opener:hasOpener?opener:null,addEventListener:(k,fn)=>listeners[k]=fn,setInterval:()=>++intervals,clearInterval(){},setTimeout(){}};
 const document={createElement:()=>({setAttribute(){},style:{},replaceChildren(t){notices.push(t);}}),createTextNode:t=>t,body:{append(){}}};
 const location={pathname:'/play',hash:'#copeak_assignment='+assignment+'&copeak_origin='+encodeURIComponent(origin)+'&copeak_mode=snapshot&copeak_content=theme_l2_024&copeak_level=elementary&copeak_time=30'};
 vm.runInNewContext(source,{window,document,location,URLSearchParams,console,sessionStorage:{getItem(){storageReads++;return null;},setItem(){},removeItem(){}},navigator:{onLine:true},fetch:()=>{requests++;throw Error('no real requests');}});
 return {messages,listeners,notices,opener,get intervals(){return intervals},get requests(){return requests},get storageReads(){return storageReads}};
}
test('copied assignment URL without opener does not poll or read storage',()=>{const f=fixture(false);assert.equal(f.intervals,0);assert.equal(f.requests,0);assert.equal(f.storageReads,0);assert.match(f.notices.join(' '),/課題を再起動/);});
test('wrong origin, wrong source, wrong assignment and invalid token never acknowledge or submit',()=>{
 const f=fixture(true),valid={type:'copeak-picspeak-launch',assignment_id:assignment,token:'a'.repeat(64)};
 for(const e of [{origin:'https://other.example',source:f.opener,data:valid},{origin,source:{},data:valid},{origin,source:f.opener,data:{...valid,assignment_id:'wrong'}},{origin,source:f.opener,data:{...valid,token:'invalid'}}])f.listeners.message(e);
 assert.equal(f.messages.length,1);assert.equal(f.messages[0].msg.type,'copeak-picspeak-ready');assert.equal(f.messages[0].to,origin);assert.equal(f.requests,0);
});
