/* Independent, resilient 10-day forecast renderer for Petra Weather.
   Uses the same Open-Meteo source and ECMWF IFS model as the main page.
   Falls back to Open-Meteo best-match only if the selected model is unavailable. */
(function(){
 'use strict';
 if(window.__petraTenDayRepairLoaded)return;
 window.__petraTenDayRepairLoaded=true;
 var panel=document.getElementById('tenDayForecastPanel');
 var list=document.getElementById('dailyForecastBody');
 var details=document.getElementById('petraSelectedDayDetails');
 var hint=panel&&panel.querySelector('.ten-day-hint');
 if(!panel||!list||!details)return;
 var selected=0, latest=null, timer=null, busy=false;
 var names={0:'صافي',1:'صحو غالباً',2:'غائم جزئياً',3:'غائم',45:'ضباب',48:'ضباب متجمد',51:'رذاذ خفيف',53:'رذاذ متوسط',55:'رذاذ كثيف',56:'رذاذ متجمد',57:'رذاذ متجمد',61:'مطر خفيف',63:'مطر متوسط',65:'مطر غزير',66:'مطر متجمد',67:'مطر متجمد',71:'ثلوج خفيفة',73:'ثلوج متوسطة',75:'ثلوج كثيفة',77:'حبيبات ثلجية',80:'زخات خفيفة',81:'زخات متوسطة',82:'زخات غزيرة',85:'زخات ثلجية خفيفة',86:'زخات ثلجية كثيفة',95:'عواصف رعدية',96:'رعد وبَرَد',99:'رعد وبَرَد كثيف'};
 function icon(c){if(c===0)return '☀️';if(c===1||c===2)return '⛅';if(c===3)return '☁️';if(c===45||c===48)return '🌫️';if(c===95||c===96||c===99)return '⛈️';if([71,73,75,77,85,86].indexOf(c)>=0)return '❄️';if([51,53,55,56,57,61,63,65,66,67,80,81,82].indexOf(c)>=0)return '🌧️';return '🌤️';}
 function day(t){return new Date(t+'T12:00:00+03:00').toLocaleDateString('ar-JO',{timeZone:'Asia/Amman',weekday:'long'});}
 function date(t){return new Date(t+'T12:00:00+03:00').toLocaleDateString('ar-JO',{timeZone:'Asia/Amman',day:'numeric',month:'short'});}
 function dir(v){var a=['شمالية','شمالية شرقية','شرقية','جنوبية شرقية','جنوبية','جنوبية غربية','غربية','شمالية غربية'];return a[Math.round((((Number(v)||0)%360)+360)%360/45)%8];}
 function n(v){var x=Number(v);return Number.isFinite(x)?Math.round(x):'—';}
 function valid(d){return d&&Array.isArray(d.time)&&d.time.length>=10&&['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max','precipitation_sum','wind_speed_10m_max','wind_direction_10m_dominant'].every(function(k){return Array.isArray(d[k])&&d[k].length>=10;});}
 function coords(){var p=window.__petraLast||{};return {lat:Number.isFinite(Number(p.lat))?Number(p.lat):30.3225,lon:Number.isFinite(Number(p.lon))?Number(p.lon):35.4733};}
 async function request(lat,lon,model){
  var q=new URLSearchParams({latitude:String(lat),longitude:String(lon),daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant',timezone:'Asia/Amman',forecast_days:'10'});
  if(model)q.set('models',model);
  var ctl=typeof AbortController!=='undefined'?new AbortController():null;
  var timeout=ctl?setTimeout(function(){ctl.abort();},15000):null;
  try{var r=await fetch('https://api.open-meteo.com/v1/forecast?'+q.toString(),{cache:'no-store',signal:ctl?ctl.signal:undefined});if(!r.ok)throw new Error('HTTP '+r.status);var j=await r.json();if(!valid(j.daily))throw new Error('بيانات الأيام العشرة غير مكتملة');return j.daily;}
  finally{if(timeout)clearTimeout(timeout);}
 }
 function render(d){
  latest=d;selected=Math.min(selected,9);
  list.className='petra-days-grid petra-days-grid-repaired';
  list.innerHTML=d.time.slice(0,10).map(function(t,i){
   var code=n(d.weather_code[i]),hi=n(d.temperature_2m_max[i]),lo=n(d.temperature_2m_min[i]),rain=n(d.precipitation_probability_max[i]);
   return '<button type="button" class="petra-10day-card'+(i===selected?' is-selected':'')+'" data-day="'+i+'" aria-pressed="'+(i===selected?'true':'false')+'"><span class="p10-date">'+(i===0?'اليوم':i===1?'غداً':day(t))+'</span><span class="p10-day-date">'+date(t)+'</span><span class="p10-icon">'+icon(code)+'</span><span class="p10-condition">'+(names[code]||'متغير')+'</span><span class="p10-temps"><b class="p10-high">'+hi+'°</b><b class="p10-low">'+lo+'°</b></span><span class="p10-rain">💧 '+rain+'%</span></button>';
  }).join('');
  showDetails();
  if(hint)hint.textContent='توقعات محدثة لعشرة أيام متتالية · اختر يوماً لعرض تفاصيله.';
 }
 function showDetails(){
  if(!latest||!details)return;
  var i=selected,t=latest.time[i],code=n(latest.weather_code[i]);
  details.innerHTML='<div class="p10-detail-head"><span>'+icon(code)+'</span><div><b>'+(names[code]||'حالة جوية متغيرة')+'</b><small>'+(i===0?'اليوم':day(t))+' · '+date(t)+'</small></div></div><div class="p10-detail-grid"><div><small>العظمى</small><b class="p10-high">'+n(latest.temperature_2m_max[i])+'° م</b></div><div><small>الصغرى</small><b class="p10-low">'+n(latest.temperature_2m_min[i])+'° م</b></div><div><small>احتمال الهطول</small><b>💧 '+n(latest.precipitation_probability_max[i])+'%</b></div><div><small>كمية الهطول المتوقعة</small><b>'+Number(latest.precipitation_sum[i]||0).toFixed(1)+' ملم</b></div><div><small>سرعة الرياح القصوى</small><b>'+n(latest.wind_speed_10m_max[i])+' كم/س</b></div><div><small>اتجاه الرياح</small><b>'+dir(latest.wind_direction_10m_dominant[i])+'</b></div></div>';
  list.querySelectorAll('.petra-10day-card').forEach(function(b){var on=Number(b.dataset.day)===selected;b.classList.toggle('is-selected',on);b.setAttribute('aria-pressed',on?'true':'false');});
 }
 list.addEventListener('click',function(e){var b=e.target.closest('.petra-10day-card');if(!b)return;selected=Number(b.dataset.day);showDetails();});
 async function load(){
  if(busy)return;busy=true;
  var p=coords();
  try{
   var d;
   try{d=await request(p.lat,p.lon,'ecmwf_ifs');}
   catch(first){d=await request(p.lat,p.lon,'');}
   render(d);
  }catch(e){
   if(hint)hint.textContent='تعذّر تحديث توقعات الأيام العشرة الآن؛ نُبقي آخر بيانات صالحة دون عرض توقعات غير مؤكدة.';
   if(!latest&&list)list.innerHTML='<div class="petra-days-loading">تعذّر تحميل توقعات الأيام العشرة. يرجى إعادة المحاولة لاحقاً.</div>';
   console.warn('Petra 10-day forecast repair:',e);
  }finally{busy=false;}
 }
 window.addEventListener('petraWeatherData',function(){setTimeout(load,250);});
 load();
 timer=setInterval(load,15*60*1000);
})();
