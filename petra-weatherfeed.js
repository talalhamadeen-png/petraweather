/* Petra Weather — local WeatherFeed-style event stream.
   Reuses the site's existing Open-Meteo/CAMS alert engine and thresholds.
   Forecast guidance only: it does not pretend to be a live radar nowcast. */
(function(){
 'use strict';
 if(window.__petraWeatherFeedInit)return;window.__petraWeatherFeedInit=true;
 var lat=30.3225,lon=35.4733,place='البترا – وادي موسى',busy=false,timer=null;
 var $=function(id){return document.getElementById(id)};
 function addStyle(){
  if($('petraWeatherFeedStyle'))return;
  var s=document.createElement('style');s.id='petraWeatherFeedStyle';
  s.textContent='#petraWeatherFeed{direction:rtl;margin:0 0 18px;padding:0;overflow:hidden;border:1px solid rgba(148,163,184,.28);border-radius:18px;background:var(--card,rgba(255,255,255,.88));box-shadow:0 8px 24px rgba(15,35,55,.08);color:var(--text,#172b3a)}'+
  '#petraWeatherFeed .pwf-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:14px 16px;background:linear-gradient(110deg,#102f50,#155b79);color:#fff}'+
  '#petraWeatherFeed .pwf-title{margin:0;font-size:1.15rem;font-weight:900;color:#fff}'+
  '#petraWeatherFeed .pwf-sub{font-size:.78rem;color:#d7eafa;margin-top:3px}'+
  '#petraWeatherFeed .pwf-refresh{border:1px solid #ffffff70;border-radius:10px;padding:8px 12px;background:#ffffff18;color:#fff;font:inherit;font-size:.8rem;font-weight:800;cursor:pointer}'+
  '#petraWeatherFeed .pwf-body{padding:13px 14px}'+
  '#petraWeatherFeed .pwf-summary{padding:11px 13px;border-radius:12px;background:rgba(22,138,173,.09);border:1px solid rgba(22,138,173,.2);font-weight:850;line-height:1.7;margin-bottom:11px}'+
  '#petraWeatherFeed .pwf-list{display:grid;gap:9px}'+
  '#petraWeatherFeed .pwf-item{padding:12px 13px;border:1px solid var(--border,rgba(148,163,184,.3));border-right:5px solid var(--pwf-color,#168aad);border-radius:13px;background:rgba(148,163,184,.055)}'+
  '#petraWeatherFeed .pwf-item.pwf-active{border:2px solid #dc2626;border-right:6px solid #dc2626;animation:pwfRedPulse 1.15s ease-in-out infinite}'+
  '@keyframes pwfRedPulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.08);background:rgba(220,38,38,.045)}50%{box-shadow:0 0 0 5px rgba(220,38,38,.19);background:rgba(220,38,38,.13)}}'+
  '@media(prefers-reduced-motion:reduce){#petraWeatherFeed .pwf-item.pwf-active{animation:none!important;border-color:#dc2626!important;background:rgba(220,38,38,.12)!important}}'+
  '#petraWeatherFeed .pwf-item-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:5px}'+
  '#petraWeatherFeed .pwf-item-title{font-weight:900;font-size:.96rem}'+
  '#petraWeatherFeed .pwf-state{font-size:.72rem;font-weight:900;padding:3px 9px;border-radius:20px;background:var(--pwf-color);color:#fff}'+
  '#petraWeatherFeed .pwf-detail{font-size:.88rem;line-height:1.8;font-weight:700}'+
  '#petraWeatherFeed .pwf-time{font-size:.77rem;color:var(--gray,#607080);margin-top:5px;font-weight:800}'+
  '#petraWeatherFeed .pwf-empty{padding:14px;border:1px dashed var(--border,rgba(148,163,184,.4));border-radius:12px;text-align:center;font-weight:800}'+
  '#petraWeatherFeed .pwf-foot{padding:0 14px 13px;font-size:.7rem;line-height:1.7;color:var(--gray,#607080)}'+
  '#petraWeatherFeed .pwf-foot a{color:inherit;font-weight:900;text-decoration:underline}'+
  'html[data-theme=dark] #petraWeatherFeed{background:#101d2c;color:#f1f5f9;border-color:#334155}'+
  'html[data-theme=dark] #petraWeatherFeed .pwf-item{background:#152438;border-color:#334155}'+
  'html[data-theme=dark] #petraWeatherFeed .pwf-time,html[data-theme=dark] #petraWeatherFeed .pwf-foot{color:#c2d0df}';
  document.head.appendChild(s);
 }
 function node(tag,cls,txt){var n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
 function ensurePanel(){
  if($('petraWeatherFeed'))return;
  var p=document.createElement('section');p.id='petraWeatherFeed';p.className='panel';p.setAttribute('data-pw-views','home alerts');p.setAttribute('aria-live','polite');
  var head=node('div','pwf-head');var wrap=node('div','');wrap.appendChild(node('h2','pwf-title','🌦️ الموجز الجوي – WeatherFeed'));wrap.appendChild(node('div','pwf-sub','متابعة تلقائية للحالات الجوية المتوقعة في لواء البترا'));head.appendChild(wrap);
  var btn=node('button','pwf-refresh','↻ تحديث الآن');btn.type='button';btn.id='pwfRefresh';head.appendChild(btn);p.appendChild(head);
  var body=node('div','pwf-body');body.appendChild(node('div','pwf-summary','جارٍ تحليل أحدث بيانات الطقس…')).id='pwfSummary';body.appendChild(node('div','pwf-list','')).id='pwfList';p.appendChild(body);
  p.appendChild(node('div','pwf-foot','آخر تحديث: <span id="pwfUpdated">بانتظار البيانات</span>')); 
  var foot=p.querySelector('.pwf-foot');foot.textContent='آخر تحديث: ';foot.appendChild(node('span','','بانتظار البيانات')).id='pwfUpdated';
  foot.appendChild(document.createTextNode(' · هذه توقعات نموذجية وليست رصداً رادارياً مباشراً أو تحذيراً رسمياً.'));
  var anchor=$('currentWeatherSection')||$('petraCurrentRainPanel')||$('rainfallTotalsPanel');
  if(anchor&&anchor.parentNode)anchor.insertAdjacentElement('afterend',p);
  else{var main=document.querySelector('.container>main');if(main)main.insertBefore(p,main.firstChild);else document.body.appendChild(p)}
  btn.addEventListener('click',load);
 }
 function render(result){
  var summary=$('pwfSummary'),list=$('pwfList');if(!summary||!list)return;
  list.textContent='';
  var events=(result.events||[]).slice().sort(function(a,b){return (a.start||0)-(b.start||0)});
  var active=events.filter(function(e){return e.level==='active'}).length;
  summary.textContent=events.length?(active?'توجد '+active+' حالة جوية مؤثرة حالياً':'توجد '+events.length+' مؤشرات جوية متوقعة خلال الساعات القادمة')+' · '+place:'لا تظهر حالياً مؤشرات تستدعي إصدار تنبيه جوي وفق حدود النظام المعتمدة · '+place;
  var colors={active:'#dc2626',watch:'#d97706'};
  events.forEach(function(ev){
   var item=node('article','pwf-item'+(ev.level==='active'?' pwf-active':''));item.style.setProperty('--pwf-color',colors[ev.level]||'#168aad');
   var top=node('div','pwf-item-top');top.appendChild(node('div','pwf-item-title',ev.title||'تطور جوي'));
   top.appendChild(node('span','pwf-state',ev.level==='active'?'مؤثر الآن':'متوقع'));item.appendChild(top);
   item.appendChild(node('div','pwf-detail',ev.detail||'توجد إشارة جوية في التوقعات.'));
   item.appendChild(node('div','pwf-time','الفترة المتوقعة: '+(ev.when||'خلال الساعات القادمة')));
   list.appendChild(item);
  });
  if(!events.length)list.appendChild(node('div','pwf-empty','لا توجد تنبيهات أمطار أو رياح أو ضباب أو ثلوج أو سيول حالياً.'));
  var u=$('pwfUpdated');if(u)u.textContent=new Date().toLocaleString('ar-JO',{timeZone:'Asia/Amman',hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});
 }
 async function load(){
  if(busy)return;busy=true;var b=$('pwfRefresh');if(b)b.disabled=true;
  try{
   if(!window.PetraAlertsCore)throw new Error('محرك التنبيهات غير محمّل');
   var data=await window.PetraAlertsCore.fetchData(lat,lon);
   var result=window.PetraAlertsCore.evaluate(data,Date.now());
   render(result);
  }catch(e){
   var s=$('pwfSummary'),l=$('pwfList');if(s)s.textContent='تعذّر تحديث الموجز الجوي حالياً؛ ستتم إعادة المحاولة تلقائياً.';
   if(l){l.textContent='';l.appendChild(node('div','pwf-empty','لم يتم استلام بيانات جديدة. لا تعتبر هذه الحالة دليلاً على خلو المنطقة من الخطر.'))}
  }finally{busy=false;if(b)b.disabled=false}
 }
 function onLocation(e){var d=e&&e.detail;if(d&&Number.isFinite(Number(d.lat))&&Number.isFinite(Number(d.lon))){lat=Number(d.lat);lon=Number(d.lon);place=d.name||'الموقع المحدد';var p=$('petraWeatherFeed');if(p){var sub=p.querySelector('.pwf-sub');if(sub)sub.textContent='متابعة تلقائية للحالة الجوية في '+place}load()}}
 function init(){addStyle();ensurePanel();load();timer=setInterval(load,10*60*1000);window.addEventListener('weatherLocationChanged',onLocation);document.addEventListener('visibilitychange',function(){if(!document.hidden)load()});window.addEventListener('online',load)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();