/* Petra Weather — responsive five-view navigation for desktop and mobile. */
(function(){
 'use strict';
 const views=[
  {id:'home',label:'الرئيسية',desc:'ملخص حالة الطقس في لواء البترا',icon:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'},
  {id:'forecast',label:'التوقعات',desc:'التوقعات الساعية والعشرة أيام والنماذج العددية',icon:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h3m-3 3h7"/>'},
  {id:'radar',label:'الرادار',desc:'صور الأقمار الصناعية وحركة السحب والعواصف',icon:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 19 5M12 3v2M21 12h-2"/>'},
  {id:'rainfall',label:'الأمطار',desc:'سجل الهطول والكميات الأسبوعية والشهرية والتراكمي',icon:'<path d="M20 15.5A4.5 4.5 0 0 0 18 7h-1.2A6 6 0 1 0 5 15.5"/><path d="m8 17-1 3m7-3-1 3m7-3-1 3"/>'},
  {id:'alerts',label:'التنبيهات',desc:'مؤشرات الطقس والتنبيهات المعروضة في الموقع',icon:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10 20h4"/>'}
 ];
 const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
 function assign(selector,list){$$(selector).forEach(el=>el.setAttribute('data-pw-views',list));}
 function makeButton(v,desktop){
  const b=document.createElement('button');b.type='button';b.className=desktop?'pw-nav-btn':'pw-mobile-btn';b.dataset.view=v.id;
  b.setAttribute('role','tab');b.setAttribute('aria-controls','pwMainContent');b.setAttribute('aria-label',v.label);
  b.innerHTML=(desktop?'<span class="pw-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">':'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">')+v.icon+(desktop?'</svg></span><span class="pw-nav-label">'+v.label+'</span>':'</svg><span>'+v.label+'</span>');
  b.addEventListener('click',()=>setView(v.id));return b;
 }
 let body,main,nav,side;
 function setView(id){
  const v=views.find(x=>x.id===id)||views[0];if(!body||!main)return;
  body.dataset.pwView=v.id;
  [nav,side].filter(Boolean).forEach(n=>n.querySelectorAll('[data-view]').forEach(b=>{
   const active=b.dataset.view===v.id;b.setAttribute('aria-selected',active?'true':'false');b.tabIndex=active?0:-1;
   if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }));
  main.setAttribute('aria-labelledby','pwViewTitle');
  $$('[data-pw-views]').forEach(el=>{
   const visible=(el.getAttribute('data-pw-views')||'').split(/\s+/).includes(v.id);
   el.setAttribute('aria-hidden',visible?'false':'true');
  });
  const title=$('#pwViewTitle'),desc=$('#pwViewDesc');
  if(title)title.textContent=v.label;if(desc)desc.textContent=v.desc;
  try{sessionStorage.setItem('petraActiveView',v.id)}catch(e){}
  if(v.id==='radar')window.setTimeout(()=>window.dispatchEvent(new Event('resize')),180);
  if(v.id==='rainfall'&&window.refreshRainfallTotals)window.refreshRainfallTotals();
  window.scrollTo({top:0,behavior:window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
 function init(){
  body=document.body;const container=$('.container');main=$('.container>main');
  if(!container||!main)return;
  main.id='pwMainContent';main.setAttribute('role','tabpanel');
  document.documentElement.setAttribute('data-theme','light');try{localStorage.setItem('petraTheme','light')}catch(e){}
  const bulletin=$('.bulletin-warning-grid');if(bulletin)bulletin.classList.add('pw-bulletin-grid');
  Array.from(main.children).forEach(el=>{if(!el.classList.contains('pw-view-heading'))el.setAttribute('data-pw-views','home')});
  const aside=$('.container>aside');if(aside)Array.from(aside.children).forEach(el=>el.setAttribute('data-pw-views','home'));
  if(bulletin){bulletin.setAttribute('data-pw-views','home alerts');Array.from(bulletin.children).forEach(el=>el.setAttribute('data-pw-views','home'));}
  // The safety-alert card lives inside the shared bulletin grid; override its home default.
  assign('#psdPublicSafetyAlerts','alerts');
  assign('#detailedBulletin','home');assign('#psdPublicSafetyAlerts','alerts');assign('#weatherNewsPanel','alerts');
  assign('#officialCapWarning','alerts');assign('#officialWeatherWarnings','alerts');assign('#weatherAlertsPanel','alerts');
  assign('.notification-subscribe-panel','alerts');assign('.psd-alert-panel','alerts');assign('#weatherNotificationPanel','alerts');
  assign('.early-warning-box','alerts');assign('.alert-indicators-panel','alerts');
  assign('.location-toolbar','home');assign('#currentWeatherSection','home');
  const hourly=$('#hourlyForecast');if(hourly&&hourly.closest('.panel'))hourly.closest('.panel').setAttribute('data-pw-views','forecast');
  assign('.forecast-panel','forecast');assign('#tenDayForecastPanel','forecast');assign('.gfs-live-panel','forecast');
  assign('#windySatellitePanel','radar');assign('#zoomEarthSatellitePanel','radar');assign('#sat24StormPanel','radar');
  assign('#petraRainViewerPanel','radar');assign('#petraLightningMapPanel','radar');assign('.radar-panel','radar');
  assign('#rainfallTotalsPanel','rainfall');assign('#petraCurrentRainPanel','rainfall');assign('.rainfall-panel','rainfall');
  if(aside)aside.style.display='contents';
  const social=$('.social-footer-box');if(social)social.setAttribute('data-pw-views','home alerts');
  let heading=$('#pwViewHeading');
  if(!heading){heading=document.createElement('div');heading.className='pw-view-heading';heading.id='pwViewHeading';
   heading.innerHTML='<div><h2 id="pwViewTitle">الرئيسية</h2><p id="pwViewDesc">ملخص حالة الطقس في لواء البترا</p></div><span class="pw-view-mark">فريق طقس البتراء</span>';
   main.insertBefore(heading,main.firstChild);
  }
  nav=$('#pwMobileNav');
  if(!nav){nav=document.createElement('nav');nav.id='pwMobileNav';nav.setAttribute('aria-label','التنقل الرئيسي');nav.setAttribute('role','tablist');views.forEach(v=>nav.appendChild(makeButton(v,false)));document.body.appendChild(nav);}
  side=$('#pwAppSidebar');
  if(!side){side=document.createElement('nav');side.id='pwAppSidebar';side.setAttribute('aria-label','القائمة الرئيسية');side.setAttribute('role','tablist');
   const brand=document.createElement('div');brand.className='pw-side-brand';brand.innerHTML='<span>🌦️</span><div>فريق طقس البتراء<small>منصة الرصد الجوي</small></div>';side.appendChild(brand);
   const list=document.createElement('div');list.className='pw-nav-list';views.forEach(v=>list.appendChild(makeButton(v,true)));side.appendChild(list);
   const foot=document.createElement('div');foot.className='pw-side-foot';foot.textContent='لواء البترا · الأردن';side.appendChild(foot);document.body.appendChild(side);
  }
  [nav,side].filter(Boolean).forEach(n=>n.addEventListener('keydown',e=>{
   const current=views.findIndex(v=>v.id===body.dataset.pwView);let next=current;
   if(e.key==='ArrowRight')next=(current+1)%views.length;else if(e.key==='ArrowLeft')next=(current-1+views.length)%views.length;
   else if(e.key==='Home')next=0;else if(e.key==='End')next=views.length-1;else return;
   e.preventDefault();setView(views[next].id);const target=n.querySelector('[data-view="'+views[next].id+'"]');if(target)target.focus();
  }));
  document.addEventListener('keydown',e=>{if(e.altKey&&e.key>='1'&&e.key<='5'){e.preventDefault();setView(views[Number(e.key)-1].id)}});
  let initial='home';try{const saved=sessionStorage.getItem('petraActiveView');if(views.some(v=>v.id===saved))initial=saved}catch(e){}
  setView(initial);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();