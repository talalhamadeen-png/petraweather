/* Petra Weather — live precipitation panel, isolated from manual and 24h totals. */
(function(){
 'use strict';if(window.__petraCurrentRainInit)return;window.__petraCurrentRainInit=true;
 var lat=30.3225,lon=35.4733,name='البترا – وادي موسى',busy=false;
 var $=function(id){return document.getElementById(id)};
 function panelInit(){
  var anchor=$('currentWeatherSection')||$('rainfallTotalsPanel');
  var existing=$('petraCurrentRainPanel');
  if(existing){
   // Keep live model precipitation as a sibling card, never nested inside the manual totals panel.
   if(anchor&&existing.previousElementSibling!==anchor)anchor.insertAdjacentElement('afterend',existing);
   return;
  }
  var p=document.createElement('section');p.id='petraCurrentRainPanel';p.className='panel pcr-panel';p.setAttribute('data-pw-views','rainfall');
  p.innerHTML='<div class="pcr-head"><div class="pcr-title-wrap"><span class="pcr-icon" aria-hidden="true">🌧️</span><div><p class="pcr-kicker">PETRA WEATHER STATION · LIVE</p><h2>الأمطار الحالية</h2><p class="pcr-place" id="pcrPlace">البترا – وادي موسى</p></div></div><span class="pcr-live"><i></i> رصد مباشر</span></div><div class="pcr-screen"><div class="pcr-screen-cell pcr-rate"><span class="pcr-screen-label">معدل الهطول الحالي</span><strong id="pcrRate">--</strong><span class="pcr-unit">ملم / ساعة</span><small>معدل مكافئ محسوب من الفترة المرجعية</small></div><div class="pcr-screen-cell pcr-status"><span class="pcr-screen-label">حالة الأجواء</span><span class="pcr-drop">🌧️</span><strong id="pcrCondition">جارٍ جلب أحدث البيانات…</strong><small id="pcrDetail">بانتظار قراءة المصدر</small></div><div class="pcr-screen-cell pcr-last15"><span class="pcr-screen-label">هطول آخر 15 دقيقة</span><strong id="pcr15">--</strong><span class="pcr-unit">ملم</span></div><div class="pcr-screen-cell pcr-kind"><span class="pcr-screen-label">نوع الهطول</span><strong id="pcrType">--</strong></div><div class="pcr-screen-cell pcr-period"><span class="pcr-screen-label">الفترة المرجعية</span><strong id="pcrInterval">15 دقيقة</strong></div><div class="pcr-screen-cell pcr-updated"><span class="pcr-screen-label">آخر تحديث</span><strong id="pcrUpdated">بانتظار البيانات</strong></div></div><div class="pcr-footer"><span>الموقع: <b id="pcrStation">لواء البترا</b></span><span>المصدر: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></span></div><p class="pcr-note" id="pcrNote">هذه قراءة نموذجية وليست قياساً أرضياً مباشراً، ولا تُدمج مع سجل الأمطار اليدوي أو المجموع الموسمي.</p><button type="button" class="pcr-refresh" id="pcrRefresh">↻ تحديث البيانات الآن</button>';
  if(anchor){
   anchor.insertAdjacentElement('afterend',p);
  }else{
   var main=document.querySelector('.container>main');if(main)main.appendChild(p);
  }
 }
 function digitalMarkup(value){
  var raw=String(value).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/٫/g,'.').replace(/٬/g,',');
  var out='';
  for(var i=0;i<raw.length;i++){
   var ch=raw[i];
   if(/[0-9]/.test(ch)){
    var map={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgecd','7':'abc','8':'abcdefg','9':'abfgcd'};
    out+='<span class="pcr-digit" aria-label="'+ch+'">'+['a','b','c','d','e','f','g'].map(function(seg){return '<i class="seg seg-'+seg+(map[ch].indexOf(seg)>=0?' on':'')+'"></i>'}).join('')+'</span>';
   }else if(ch==='.')out+='<span class="pcr-decimal"></span>';
   else if(ch===',')out+='<span class="pcr-separator">,</span>';
   else out+='<span class="pcr-number-extra">'+ch+'</span>';
  }
  return out;
 }
 function set(id,v){var e=$(id);if(!e)return;if(id==='pcrRate'||id==='pcr15'){e.innerHTML=digitalMarkup(v);e.setAttribute('aria-label',String(v));}else e.textContent=v;}
 function fmt(v){return Number.isFinite(v)?v.toLocaleString('ar-JO',{minimumFractionDigits:1,maximumFractionDigits:2}):'--'}
 function classify(r,code){if(Number(code)>=95)return 'عواصف رعدية';if(Number(code)>=71&&Number(code)<=86)return 'أجواء ثلجية';if(Number(code)>=51&&Number(code)<=67||Number(code)>=80&&Number(code)<=82)return r<2.5?'هطول مطري خفيف':r<10?'هطول مطري متوسط':'هطول مطري غزير';if(r>=.1)return r<2.5?'هطول خفيف':'هطول متوسط إلى غزير';if(Number(code)===0)return 'سماء صافية';if(Number(code)<=3)return 'غائم جزئياً إلى كلياً';if(Number(code)===45||Number(code)===48)return 'ضباب أو شبورة';return 'لا يوجد هطول حالياً'}
 function weatherState(code,rate,snow){if(Number(code)>=95)return 'storm';if(snow||Number(code)>=71&&Number(code)<=86)return 'snow';if(rate>=.1||Number(code)>=51&&Number(code)<=67||Number(code)>=80&&Number(code)<=82)return 'rain';if(Number(code)===45||Number(code)===48)return 'fog';if(Number(code)>=1&&Number(code)<=3)return 'cloudy';return 'clear'}
 async function load(){
  if(busy)return;busy=true;var b=$('pcrRefresh');if(b)b.disabled=true;
  try{
   var url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=precipitation,rain,showers,snowfall,weather_code&minutely_15=precipitation,rain,snowfall&past_minutely_15=4&forecast_minutely_15=0&timezone=Asia%2FAmman';
   var res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('HTTP '+res.status);
   var d=await res.json(),c=d.current||{},amount=Number(c.precipitation),interval=Number(c.interval)||900;
   if(!Number.isFinite(amount)){var a=(d.minutely_15&&d.minutely_15.precipitation)||[];amount=a.length?Number(a[a.length-1]):0}
   amount=Math.max(0,amount);var rate=amount*3600/interval,t=Date.parse(c.time||''),updated=Number.isFinite(t)?new Date(t).toLocaleTimeString('ar-JO',{hour:'2-digit',minute:'2-digit'}):'غير محدد';
   var snow=Number(c.snowfall)>0,type=snow?'ثلوج':Number(c.showers)>0?'زخات مطر':Number(c.rain)>0?'مطر':'لا يوجد نوع هطول نشط';
   var code=Number(c.weather_code)||0,state=weatherState(code,rate,snow);set('pcrRate',fmt(rate));set('pcr15',fmt(amount));set('pcrType',type);set('pcrCondition',classify(rate,code));set('pcrDetail',rate>=.1?'النموذج يشير إلى هطول في الفترة المرجعية':'لا يشير النموذج إلى هطول خلال الفترة المرجعية');set('pcrInterval',Math.round(interval/60)+' دقيقة');set('pcrUpdated',updated);set('pcrPlace',name);set('pcrStation',name);
   set('pcrNote','تقدير نموذجي من Open-Meteo للفترة السابقة ('+Math.round(interval/60)+' دقيقة)، وليس قياساً أرضياً مباشراً. في الأردن قد تكون بيانات 15 دقيقة مستوفاة من بيانات النموذج الساعية. لا تُدمج مع السجل اليدوي أو آخر 24 ساعة أو المجموع الموسمي.');
   var p=$('petraCurrentRainPanel');if(p){p.dataset.state=state;var icon=p.querySelector('.pcr-drop');if(icon)icon.textContent=state==='storm'?'⛈️':state==='snow'?'❄️':state==='rain'?'🌧️':state==='fog'?'🌫️':state==='cloudy'?'☁️':'☀️';}
  }catch(e){var panel=$('petraCurrentRainPanel');if(panel)panel.dataset.state='offline';set('pcrCondition','البيانات غير متاحة حالياً');set('pcrDetail','تعذّر الاتصال بمصدر البيانات');set('pcrNote','تعذّر تحديث بيانات الهطول اللحظية؛ ستُعاد المحاولة تلقائياً. لم تُضف أي قيمة إلى سجلات الأمطار.')}
  finally{busy=false;if(b)b.disabled=false}
 }
 function changed(e){var x=e&&e.detail;if(x&&Number.isFinite(Number(x.lat))&&Number.isFinite(Number(x.lon))){lat=Number(x.lat);lon=Number(x.lon);name=x.name||'الموقع المختار';load()}}
 function init(){panelInit();var b=$('pcrRefresh');if(b)b.addEventListener('click',load);window.addEventListener('weatherLocationChanged',changed);load();setInterval(load,10*60*1000);document.addEventListener('visibilitychange',function(){if(!document.hidden)load()});window.addEventListener('online',load)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();