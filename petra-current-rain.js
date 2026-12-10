/* Petra Weather — live precipitation panel, isolated from manual and 24h totals. */
(function(){
 'use strict';if(window.__petraCurrentRainInit)return;window.__petraCurrentRainInit=true;
 var lat=30.3225,lon=35.4733,name='البترا – وادي موسى',busy=false;
 var $=function(id){return document.getElementById(id)};
 function panelInit(){
  var anchor=$('rainfallTotalsPanel');
  var existing=$('petraCurrentRainPanel');
  if(existing){
   if(anchor&&existing.parentNode!==anchor){
    var oldHead=anchor.querySelector('.rainfall-head');
    if(oldHead)oldHead.insertAdjacentElement('afterend',existing);else anchor.insertBefore(existing,anchor.firstChild);
   }
   return;
  }
  var p=document.createElement('section');p.id='petraCurrentRainPanel';p.className='panel pcr-panel';p.setAttribute('data-pw-views','rainfall');
  p.innerHTML='<div class="pcr-head"><div class="pcr-title-wrap"><span class="pcr-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 15.5A4.5 4.5 0 0 0 18 7h-1.2A6 6 0 1 0 5 15.5"/><path d="m8 17-1 3m7-3-1 3m7-3-1 3"/></svg></span><div><p class="pcr-kicker">LIVE PRECIPITATION</p><h2>الأمطار الحالية</h2><p class="pcr-place" id="pcrPlace">البترا – وادي موسى</p></div></div><span class="pcr-live"><i></i> متابعة آلية</span></div><div class="pcr-main"><div class="pcr-rate"><strong id="pcrRate">--</strong><span>ملم/ساعة</span><small>معدل هطول تقديري مكافئ</small></div><div class="pcr-status"><span class="pcr-drop">💧</span><strong id="pcrCondition">جارٍ جلب أحدث البيانات…</strong><small id="pcrDetail">بيانات مستقلة عن سجل الأمطار اليدوي</small></div></div><div class="pcr-metrics"><article><span>هطول آخر 15 دقيقة</span><strong id="pcr15">-- ملم</strong></article><article><span>نوع الهطول</span><strong id="pcrType">--</strong></article><article><span>الفترة المرجعية</span><strong id="pcrInterval">15 دقيقة</strong></article></div><div class="pcr-footer"><span>آخر تحديث: <b id="pcrUpdated">بانتظار البيانات</b></span><span>المصدر: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></span></div><p class="pcr-note" id="pcrNote">تقديرات نموذجية مستقلة، لا تُضاف إلى السجل اليدوي أو أمطار آخر 24 ساعة.</p><button type="button" class="pcr-refresh" id="pcrRefresh">تحديث البيانات الآن</button>';
  if(anchor){
   var head=anchor.querySelector('.rainfall-head');
   if(head)head.insertAdjacentElement('afterend',p);else anchor.insertBefore(p,anchor.firstChild);
  }else{
   var main=document.querySelector('.container>main');if(main)main.appendChild(p);
  }
 }
 function set(id,v){var e=$(id);if(e)e.textContent=v}
 function fmt(v){return Number.isFinite(v)?v.toLocaleString('ar-JO',{minimumFractionDigits:1,maximumFractionDigits:2}):'--'}
 function classify(r){return r<0.1?'لا يوجد هطول في آخر فترة نموذجية':r<2.5?'هطول خفيف':r<10?'هطول متوسط':r<50?'هطول غزير':'هطول غزير جداً'}
 async function load(){
  if(busy)return;busy=true;var b=$('pcrRefresh');if(b)b.disabled=true;
  try{
   var url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=precipitation,rain,showers,snowfall,weather_code&minutely_15=precipitation,rain,snowfall&past_minutely_15=4&forecast_minutely_15=0&timezone=Asia%2FAmman';
   var res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);
   var d=await res.json(),c=d.current||{},amount=Number(c.precipitation),interval=Number(c.interval)||900;
   if(!Number.isFinite(amount)){var a=(d.minutely_15&&d.minutely_15.precipitation)||[];amount=a.length?Number(a[a.length-1]):0}
   amount=Math.max(0,amount);var rate=amount*3600/interval,t=Date.parse(c.time||''),updated=Number.isFinite(t)?new Date(t).toLocaleTimeString('ar-JO',{hour:'2-digit',minute:'2-digit'}):'غير محدد';
   var snow=Number(c.snowfall)>0,type=snow?'ثلوج':Number(c.showers)>0?'زخات مطر':Number(c.rain)>0?'مطر':'لا يوجد نوع هطول نشط';
   set('pcrRate',fmt(rate));set('pcr15',fmt(amount)+' ملم');set('pcrType',type);set('pcrCondition',classify(rate));set('pcrDetail',rate>=.1?'النموذج يشير إلى هطول في الفترة المرجعية':'لا يشير النموذج إلى هطول خلال الفترة المرجعية');set('pcrInterval',Math.round(interval/60)+' دقيقة');set('pcrUpdated',updated);set('pcrPlace',name);
   set('pcrNote','تقدير نموذجي من Open-Meteo للفترة السابقة ('+Math.round(interval/60)+' دقيقة)، وليس قياساً أرضياً مباشراً. في الأردن قد تكون بيانات 15 دقيقة مستوفاة من بيانات النموذج الساعية. لا تُدمج مع السجل اليدوي أو آخر 24 ساعة أو المجموع الموسمي.');
   var p=$('petraCurrentRainPanel');if(p)p.dataset.state=rate>=.1?'rain':'dry';
  }catch(e){set('pcrCondition','البيانات غير متاحة حالياً');set('pcrDetail','تعذّر الاتصال بمصدر البيانات');set('pcrNote','تعذّر تحديث بيانات الهطول اللحظية؛ ستُعاد المحاولة تلقائياً. لم تُضف أي قيمة إلى سجلات الأمطار.')}
  finally{busy=false;if(b)b.disabled=false}
 }
 function changed(e){var x=e&&e.detail;if(x&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon))){lat=Number(x.lat);lon=Number(x.lon);name=x.name||'الموقع المختار';load()}}
 function init(){panelInit();var b=$('pcrRefresh');if(b)b.addEventListener('click',load);window.addEventListener('weatherLocationChanged',changed);load();setInterval(load,10*60*1000);document.addEventListener('visibilitychange',function(){if(!document.hidden)load()});window.addEventListener('online',load)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();