/* Compact home toolbar; preserve the existing Quick Start, challenge and history logic. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const dialog=$('ps-challenge-dialog'),daily=$('ps-daily-card'),weekly=$('ps-weekly-card');
 const dailyOpen=$('ps-daily-open'),weeklyOpen=$('ps-weekly-open');
 if(!dialog||!daily||!weekly||!dailyOpen||!weeklyOpen)return;
 let returnFocus=null;
 function closeChallenge(){
   if(!dialog.open)return;
   if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');
 }
 function openChallenge(which){
   const isDaily=which==='daily';
   if((isDaily?daily:weekly).hidden)return false;
   returnFocus=isDaily?dailyOpen:weeklyOpen;
   $('ps-daily-detail').hidden=!isDaily;
   $('ps-weekly-detail').hidden=isDaily;
   $('ps-challenge-dialog-title').textContent=isDaily?'DAILY CHALLENGE':'WEEKLY CHALLENGE';
   if(!dialog.open){
     if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
   }
   $('ps-challenge-close').focus();
   return true;
 }
 function syncAvailability(){dailyOpen.hidden=daily.hidden;weeklyOpen.hidden=weekly.hidden;}
 dailyOpen.addEventListener('click',()=>openChallenge('daily'));
 weeklyOpen.addEventListener('click',()=>openChallenge('weekly'));
 $('ps-challenge-close').addEventListener('click',closeChallenge);
 dialog.addEventListener('click',e=>{if(e.target===dialog)closeChallenge();});
 dialog.addEventListener('close',()=>{if(returnFocus&&document.getElementById('view-start')?.classList.contains('hidden')===false)returnFocus.focus();});
 $('ps-record-open')?.addEventListener('click',()=>$('btn-open-history')?.click());
 if(typeof MutationObserver!=='undefined'){
   const observer=new MutationObserver(syncAvailability);
   observer.observe(daily,{attributes:true,attributeFilter:['hidden']});
   observer.observe(weekly,{attributes:true,attributeFilter:['hidden']});
 }
 syncAvailability();
 window.PicSpeakHomeTools={openChallenge,closeChallenge};
})();
