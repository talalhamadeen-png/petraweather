/* Independent, resilient 10-day forecast renderer for Petra Weather.
   Uses the same Open-Meteo source and ECMWF IFS model as the main page.
   Falls back to Open-Meteo best-match only if the selected model is unavailable. */
(function(){
 'use strict';
 if(window.__petraTenDayRepairLoaded)return;
 window.__petraTenDayRepairLoaded=true;

 /* Runtime-enforced horizontal forecast strip: injected after the real renderer starts. */
 var stripStyle=document.createElement('style');
 stripStyle.id='petra-ten-day-runtime-strip-v7';
 stripStyle.textContent=`
 #tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-auto-flow:row!important;align-items:stretch!important;justify-content:stretch!important;gap:12px!important;width:100%!important;min-width:0!important;overflow:visible!important;padding:5px 3px 12px!important;scroll-snap-type:none!important}
 #tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired>.petra-10day-card{position:relative!important;isolation:isolate!important;box-sizing:border-box!important;display:flex!important;flex:initial!important;width:100%!important;min-width:0!important;max-width:none!important;min-height:190px!important;flex-direction:column!important;align-items:center!important;justify-content:space-between!important;gap:7px!important;padding:11px 8px!important;margin:0!important;border:1px solid rgba(197,224,239,.22)!important;border-radius:16px!important;background:linear-gradient(180deg,#173e68,#0b2342)!important;color:#f4f8fb!important;box-shadow:0 5px 14px rgba(7,24,42,.22)!important;text-align:center!important;scroll-snap-align:start!important;font-family:inherit!important;overflow:hidden!important}
 #tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired>.petra-10day-card>*{position:relative!important;z-index:1!important}
 #tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired>.petra-10day-card.is-selected{outline:2px solid #ff941f!important;outline-offset:1px!important;box-shadow:0 0 0 3px rgba(255,148,31,.16),0 6px 16px rgba(0,0,0,.24)!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="sun"]{background:linear-gradient(180deg,#16466f,#0b2544)!important;border-color:#4b83a3!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="partly"]{background:linear-gradient(180deg,#17446c,#102744)!important;border-color:#527b9a!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="cloud"]{background:linear-gradient(180deg,#344d66,#172b43)!important;border-color:#71899b!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="fog"]{background:linear-gradient(180deg,#536779,#263c4f)!important;border-color:#91a6b5!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="rain"][data-rain="light"]{background:linear-gradient(180deg,#3b5f6e,#233d4b)!important;border-color:#5b8696!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="rain"][data-rain="mod"]{background:linear-gradient(180deg,#1f4f86,#12294d)!important;border-color:#3f78b5!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="rain"][data-rain="heavy"]{background:linear-gradient(180deg,#0d1d3d,#050c1d)!important;border-color:#2c5da8!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="snow"]{background:linear-gradient(180deg,#48647d,#203c58)!important;border-color:#91b9d5!important}
 #tenDayForecastPanel .petra-10day-card[data-kind="storm"]{background:linear-gradient(180deg,#293b63,#101a39)!important;border-color:#6d82c5!important}
 #tenDayForecastPanel .petra-10day-card .p10-date{color:#fff!important;font-size:.96rem!important;font-weight:900!important;line-height:1.25!important}
 #tenDayForecastPanel .petra-10day-card .p10-day-date{color:#d0e0ed!important;font-size:.75rem!important;font-weight:800!important}
 #tenDayForecastPanel .petra-10day-card .p10-icon{display:block!important;font-size:2.55rem!important;line-height:1.4!important;margin:2px auto!important;filter:drop-shadow(0 2px 3px #0004)!important}
 #tenDayForecastPanel .petra-10day-card .p10-condition{color:#f1f7fb!important;font-size:.83rem!important;font-weight:900!important;line-height:1.3!important}
 #tenDayForecastPanel .petra-10day-card .p10-temps{display:flex!important;justify-content:center!important;gap:13px!important;width:100%!important;font-size:1.15rem!important;font-weight:900!important}
 #tenDayForecastPanel .petra-10day-card .p10-high{color:#ffb34d!important;font-weight:900!important}
 #tenDayForecastPanel .petra-10day-card .p10-low{color:#83d5ff!important;font-weight:900!important}
 #tenDayForecastPanel .petra-10day-card .p10-rain{display:block!important;width:100%!important;padding:5px 5px!important;border:1px solid rgba(173,216,230,.28)!important;border-radius:9px!important;background:rgba(3,20,39,.38)!important;color:#d8f1ff!important;font-size:.75rem!important;font-weight:900!important}
 @media(max-width:600px){#tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important}#tenDayForecastPanel #dailyForecastBody.petra-days-grid-repaired>.petra-10day-card{flex-basis:auto!important;width:100%!important;min-width:0!important;max-width:none!important;min-height:168px!important;padding:9px 5px!important}#tenDayForecastPanel .petra-10day-card .p10-date{font-size:.88rem!important}#tenDayForecastPanel .petra-10day-card .p10-day-date{font-size:.68rem!important}#tenDayForecastPanel .petra-10day-card .p10-icon{font-size:2rem!important}#tenDayForecastPanel .petra-10day-card .p10-condition{font-size:.72rem!important}#tenDayForecastPanel .petra-10day-card .p10-temps{font-size:.95rem!important;gap:8px!important}#tenDayForecastPanel .petra-10day-card .p10-rain{font-size:.68rem!important;padding:4px 3px!important}}
 `;

 document.head.appendChild(stripStyle);
 var panel=document.getElementById('tenDayForecastPanel');
 var list=document.getElementById('dailyForecastBody');
 var details=document.getElementById('petraSelectedDayDetails');
 var hint=panel&&panel.querySelector('.ten-day-hint');
 if(!panel||!list||!details)return;
 var selected=0, latest=null, timer=null, busy=false;
 var names={0:'صافي',1:'صحو غالباً',2:'غائم جزئياً',3:'غائم',45:'ضباب',48:'ضباب متجمد',51:'رذاذ خفيف',53:'رذاذ متوسط',55:'رذاذ كثيف',56:'رذاذ متجمد',57:'رذاذ متجمد',61:'مطر خفيف',63:'مطر متوسط',65:'مطر غزير',66:'مطر متجمد',67:'مطر متجمد',71:'ثلوج خفيفة',73:'ثلوج متوسطة',75:'ثلوج كثيفة',77:'حبيبات ثلجية',80:'زخات خفيفة',81:'زخات متوسطة',82:'زخات غزيرة',85:'زخات ثلجية خفيفة',86:'زخات ثلجية كثيفة',95:'عواصف رعدية',96:'رعد وبَرَد',99:'رعد وبَرَد كثيف'};
 function icon(c){if(c===0)return '☀️';if(c===1||c===2)return '⛅';if(c===3)return '☁️';if(c===45||c===48)return '🌫️';if(c===95||c===96||c===99)return '⛈️';if([71,73,75,77,85,86].indexOf(c)>=0)return '❄️';if([51,53,55,56,57,61,63,65,66,67,80,81,82].indexOf(c)>=0)return '🌧️';return '🌤️';}
 function weatherKind(c){if(c===0)return 'sun';if(c===1||c===2)return 'partly';if(c===3)return 'cloud';if(c===45||c===48)return 'fog';if([71,73,75,77,85,86].indexOf(c)>=0)return 'snow';if([95,96,99].indexOf(c)>=0)return 'storm';if([51,53,55,56,57,61,63,65,66,67,80,81,82].indexOf(c)>=0)return 'rain';return 'partly';}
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
   var kind=weatherKind(code),mm=Number(d.precipitation_sum[i])||0,rainLevel=mm>=4?'heavy':mm>=1?'mod':'light';
   return '<button type="button" class="petra-10day-card'+(i===selected?' is-selected':'')+'" data-kind="'+kind+'"'+(kind==='rain'?' data-rain="'+rainLevel+'"':'')+' data-day="'+i+'" aria-pressed="'+(i===selected?'true':'false')+'"><span class="p10-date">'+(i===0?'اليوم':i===1?'غداً':day(t))+'</span><span class="p10-day-date">'+date(t)+'</span><span class="p10-icon">'+icon(code)+'</span><span class="p10-condition">'+(names[code]||'متغير')+'</span><span class="p10-temps"><b class="p10-high">'+hi+'°</b><b class="p10-low">'+lo+'°</b></span><span class="p10-rain">💧 '+rain+'%</span></button>';
  }).join('');
  /* Force a three-column grid directly on the live renderer to defeat stale/competing CSS. */
  list.style.setProperty('display','grid','important');
  list.style.setProperty('grid-template-columns','repeat(3,minmax(0,1fr))','important');
  list.style.setProperty('grid-auto-flow','row','important');
  list.style.setProperty('gap','12px','important');
  list.style.setProperty('width','100%','important');
  list.style.setProperty('overflow','visible','important');
  list.style.setProperty('min-width','0','important');
  list.querySelectorAll('.petra-10day-card').forEach(function(card){
   card.style.setProperty('width','100%','important');
   card.style.setProperty('min-width','0','important');
   card.style.setProperty('max-width','none','important');
   card.style.setProperty('min-height','190px','important');
   card.style.setProperty('flex','initial','important');
  });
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
