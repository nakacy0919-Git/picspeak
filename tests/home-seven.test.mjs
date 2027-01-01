import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const home=read('play.html'), gateCode=read('js/picseek-gate.js'),toolCode=read('js/home-seven.js');
const ticket='picspeak.picseek.preview.ticket.v1';

class Element{
 constructor(){this.listeners=new Map();this.nodes=new Map();this.attrs=new Map();this.open=false;this.hidden=false;this.value='';this.textContent='';this.focusCount=0;this.children=[];this.classList={contains:()=>false,remove:()=>{}};}
 addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn)}
 dispatch(type,extra={}){for(const fn of this.listeners.get(type)||[])fn({target:this,preventDefault(){},...extra})}
 click(){this.dispatch('click')}
 querySelector(sel){if(!this.nodes.has(sel))this.nodes.set(sel,new Element());return this.nodes.get(sel)}
 focus(){this.focusCount++}
 select(){}
 append(el){this.children.push(el)}
 setAttribute(k,v){this.attrs.set(k,v);if(k==='open')this.open=true;}
 removeAttribute(k){this.attrs.delete(k);if(k==='open')this.open=false;}
 hasAttribute(k){return this.attrs.has(k)}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatch('close')}
}
function harness(direct=false,stored=null,code=gateCode){
 const nodes=new Map(),root=new Element(),body=new Element(),nav=[],store=new Map(),now=100000;
 if(stored!==null)store.set(ticket,stored);
 if(direct)root.setAttribute('data-picseek-page','');
 root.locked=direct;root.classList.remove=x=>{if(x==='picseek-locked')root.locked=false};
 const document={documentElement:root,body,getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)},createElement(){return new Element()}};
 const location={assign(url){nav.push(['assign',url])},replace(url){nav.push(['replace',url])}};
 const sessionStorage={getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),setItem:(k,v)=>store.set(k,v)};
 const window={};
 const context={document,location,sessionStorage,window,Date:class extends Date{static now(){return now}}};
 vm.runInNewContext(code,context);
 return {document,root,body,nav,store,nodes,now,window};
}
test('home has seven mode cards in approved order and existing IDs only once',()=>{
 const chunk=home.split('class="grid ps-seven-grid')[1].split('</div>\n                      </div>')[0];
 const labels=[...chunk.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(m=>m[0]);
 assert.equal(labels.length,7);
 for(const [i,name] of ['SNAPSHOT','STORY','PIC FLASH','ORAL QUEST','MOSAIC','DETECTIVE','PIC'].entries()) assert.ok(labels[i].includes(name));
 for(const id of ['ps-quick-start','ps-quick-status','ps-daily-card','ps-daily-start','ps-weekly-card','ps-weekly-start','ps-progress-home','ps-passport-open','ps-record-open','ps-picseek-open'])assert.equal(home.split('id="'+id+'"').length-1,1,id);
 assert.match(home,/id="history-modal"[\s\S]*?id="ps-quick-status"[\s\S]*?id="ps-progress-home"[\s\S]*?id="history-list"/);
 const css=read('css/home-seven.css');
 assert.match(css,/repeat\(12,minmax\(0,1fr\)\)/);
 assert.match(css,/nth-child\(-n\+3\)\{grid-column:span 4\}/);
 assert.match(css,/nth-child\(n\+4\)\{grid-column:span 3\}/);
});
test('home PIN rejects incorrect values, accepts 9999 and routes alone',()=>{
 const h=harness();
 const trigger=h.document.getElementById('ps-picseek-open'),dialog=h.body.children[0],input=dialog.querySelector('input'),form=dialog.querySelector('form');
 assert.equal(dialog.open,false);trigger.click();assert.equal(dialog.open,true);
 input.value='1234';form.dispatch('submit');assert.equal(dialog.open,true);assert.equal(h.nav.length,0);assert.equal(dialog.querySelector('.ps-gate-error').textContent,'パスワードが違います。');
 input.value='9999';form.dispatch('submit');assert.equal(dialog.open,false);assert.deepEqual(h.nav,[['assign','picseek.html']]);assert.equal(h.store.get(ticket),String(h.now));
});
test('direct URL stays locked until valid PIN, then permits play',()=>{
 const h=harness(true);
 const dialog=h.body.children[0],input=dialog.querySelector('input'),form=dialog.querySelector('form');
 assert.ok(h.root.locked&&dialog.open);
 input.value='0000';form.dispatch('submit');assert.ok(h.root.locked&&dialog.open);
 input.value='9999';form.dispatch('submit');assert.equal(h.root.locked,false);assert.equal(dialog.open,false);assert.equal(h.nav.length,0);
});
test('one-time ticket transfers only a current authorized launch; expired ticket is rejected',()=>{
 let h=harness(true,'99000');assert.equal(h.root.locked,false);assert.equal(h.store.has(ticket),false);assert.equal(h.body.children.length,0);
 h=harness(true,'1');assert.equal(h.root.locked,true);assert.equal(h.body.children[0].open,true);assert.equal(h.store.has(ticket),false);
});
test('gate cancel preserves home and direct cancel returns to PicSpeak',()=>{
 let h=harness(),dialog=h.body.children[0];h.document.getElementById('ps-picseek-open').click();dialog.querySelector('.ps-gate-cancel').click();assert.equal(dialog.open,false);assert.equal(h.nav.length,0);
 h=harness(true);dialog=h.body.children[0];dialog.querySelector('.ps-gate-cancel').click();assert.deepEqual(h.nav,[['replace','play.html']]);
});
test('compact challenge toolbar reuses real detail nodes and history button',()=>{
 const h=harness(false,null,toolCode),$=id=>h.document.getElementById(id);
 $('ps-daily-open').click();assert.equal($('ps-challenge-dialog').open,true);assert.equal($('ps-daily-detail').hidden,false);assert.equal($('ps-weekly-detail').hidden,true);
 $('ps-weekly-open').click();assert.equal($('ps-weekly-detail').hidden,false);assert.equal($('ps-daily-detail').hidden,true);
 h.window.PicSpeakHomeTools.openChallenge('daily');assert.equal($('ps-daily-detail').hidden,false);
 $('ps-challenge-close').click();assert.equal($('ps-challenge-dialog').open,false);
 let count=0;$('btn-open-history').addEventListener('click',()=>count++);$('ps-record-open').click();assert.equal(count,1);
 $('ps-daily-card').hidden=true;assert.equal(h.window.PicSpeakHomeTools.openChallenge('daily'),false);
});
