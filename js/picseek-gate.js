/* PicSeek static development preview gate. This is not real access control:
   client code, the PIN and lesson assets are readable on a public static host. */
(function(){
 'use strict';
 const root=document.documentElement, direct=root.hasAttribute('data-picseek-page');
 const trigger=document.getElementById('ps-picseek-open');
 const key='picspeak.picseek.preview.ticket.v1';
 if(!direct&&!trigger)return;
 function consumeTicket(){
   try{
     const raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);
     const stamp=Number(raw),age=Date.now()-stamp;
     return raw!==null&&Number.isFinite(stamp)&&age>=0&&age<60000;
   }catch(_){return false;}
 }
 if(direct&&consumeTicket()){root.classList.remove('picseek-locked');return;}
 const dialog=document.createElement('dialog');
 dialog.id='picseek-preview-gate';
 dialog.setAttribute('aria-labelledby','ps-gate-title');
 dialog.innerHTML='<form class="ps-gate-shell" novalidate><img class="ps-gate-art" src="assets/home/picseek.webp" alt="" aria-hidden="true"><h2 id="ps-gate-title">PICSEEK</h2><p class="ps-gate-copy">開発中のプレビューです。<br>4桁のパスワードを入力してください。</p><label for="ps-gate-pin">パスワード</label><input id="ps-gate-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="4" aria-describedby="ps-gate-error"><p id="ps-gate-error" class="ps-gate-error" role="alert" aria-live="polite"></p><div class="ps-gate-actions"><button type="button" class="ps-gate-cancel">戻る</button><button type="submit" class="ps-gate-enter">ゲームを開く →</button></div></form>';
 document.body.append(dialog);
 const form=dialog.querySelector('form'),input=dialog.querySelector('input'),error=dialog.querySelector('.ps-gate-error');
 function reset(){input.value='';input.removeAttribute('aria-invalid');error.textContent='';}
 function close(){
   if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
 }
 function cancel(){
   reset();
   if(direct)location.replace('play.html');else{close();trigger.focus();}
 }
 function show(){
   reset();
   if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
   input.focus();
 }
 input.addEventListener('input',()=>{
   input.value=input.value.replace(/[^0-9]/g,'').slice(0,4);
   input.removeAttribute('aria-invalid');error.textContent='';
 });
 form.addEventListener('submit',e=>{
   e.preventDefault();
   if(input.value!=='9999'){
     input.setAttribute('aria-invalid','true');error.textContent='パスワードが違います。';input.select();input.focus();return;
   }
   reset();
   if(direct){root.classList.remove('picseek-locked');close();document.getElementById('start')?.focus();return;}
   // Transfer a one-time, short-lived ticket only within the current tab.
   try{sessionStorage.setItem(key,String(Date.now()));}catch(_){}
   close();location.assign('picseek.html');
 });
 dialog.querySelector('.ps-gate-cancel').addEventListener('click',cancel);
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 dialog.addEventListener('click',e=>{if(e.target===dialog&&!direct)cancel();});
 if(direct)show();else trigger.addEventListener('click',show);
})();
