/* Dynamic weather scene for Petra Weather visual theme. No forecast data is changed. */
(function(){
 'use strict';
 function apply(){
  var section=document.getElementById('currentWeatherSection');
  var condition=document.getElementById('currentCondition');
  if(!section||!condition)return;
  var t=(condition.textContent||'').toLowerCase(),scene='cloudy';
  if(/ثلج|ثلوج|جليد|انجماد/.test(t))scene='snow';
  else if(/عاصف|رعد|برق/.test(t))scene='storm';
  else if(/مطر|هطول|زخات|رذاذ/.test(t))scene='rain';
  else if(/ضباب|شبورة/.test(t))scene='fog';
  else if(/صافي|مشمس/.test(t))scene='clear';
  else if(/جزئي/.test(t))scene='partly';
  section.dataset.scene=scene;
  var h=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Amman'})).getHours();
  section.dataset.day=(h>=6&&h<18)?'1':'0';
 }
 function init(){
  apply();
  var c=document.getElementById('currentCondition'),s=document.getElementById('weatherSummary');
  if(c)new MutationObserver(apply).observe(c,{childList:true,subtree:true,characterData:true});
  if(s)new MutationObserver(apply).observe(s,{childList:true,subtree:true,characterData:true});
  setInterval(apply,60000);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();