/* Accessible four-view app navigation. Existing weather modules and element IDs stay intact. */
(function(){'use strict';
 const views=[
  {id:'home',label:'الرئيسية',icon:'⌂',desc:'الرصد الحالي والأمطار والنشرة'},
  {id:'forecast',label:'التوقعات',icon:'◷',desc:'التوقعات الساعية والعشرة أيام والنماذج'},
  {id:'radar',label:'الرادار',icon:'◉',desc:'الخرائط الفضائية ومراقبة السحب'},
  {id:'alerts',label:'التنبيهات',icon:'⚑',desc:'التحذيرات والأخبار والإشعارات'}
 ];
 const $=(s,r=document)=>r.querySelector(s);
 const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
 function init(){
  const body=document.body,container=$('.container');if(!container||$('#pwAppSidebar'))return;
  // Respect an explicit saved preference; otherwise open in the requested pearl/light palette.
  try{if(!localStorage.getItem('petraTheme'))document.documentElement.setAttribute('data-theme','light')}catch(e){}
  const assign=(selector,viewsList)=>$$(selector).forEach(el=>el.setAttribute('data-pw-views',viewsList));
  assign('.bulletin-warning-grid','home alerts');
  assign('#weatherNotificationPanel','home alerts');
  assign('.location-toolbar','home');assign('#currentWeatherSection','home');
  assign('#hourlyForecast','home');const hourly=$('#hourlyForecast');if(hourly&&hourly.closest('.panel'))hourly.closest('.panel').setAttribute('data-pw-views','home forecast');
  assign('#rainfallTotalsPanel','home');assign('.early-warning-box','alerts');
  assign('#tenDayForecastPanel','forecast');assign('.gfs-live-panel','forecast');
  assign('#windySatellitePanel','radar');assign('#zoomEarthSatellitePanel','radar');assign('#sat24StormPanel','radar');
  // Group all radar/model map containers in the secondary column without changing their IDs.
  const aside=$('.container > aside');if(aside)aside.setAttribute('data-pw-views','forecast radar');
  // Main forecast widgets and the public safety feed remain reachable in their dedicated views.
  const header=document.createElement('div');header.className='pw-view-heading';header.id='pwViewHeading';
  header.innerHTML='<div><h2 id="pwViewTitle">الرصد الحالي</h2><p id="pwViewDesc">حالة الطقس في البتراء ومحيطها</p></div>';
  const main=$('.container > main');if(main)main.insertBefore(header,main.firstChild);
  const sidebar=document.createElement('aside');sidebar.id='pwAppSidebar';sidebar.setAttribute('aria-label','التنقل الرئيسي');
  sidebar.innerHTML='<div class="pw-side-brand"><img src="logo-petra-weather.png" alt=""><span>فريق طقس البتراء<small>منصة الرصد الجوي</small></span></div><nav class="pw-nav-list" aria-label="أقسام الموقع"></nav><div class="pw-side-foot">رصد محلي • بيانات متجددة</div>';
  const mobile=document.createElement('nav');mobile.id='pwMobileNav';mobile.setAttribute('aria-label','التنقل السفلي');
  function button(v,mobileMode){const b=document.createElement('button');b.type='button';b.className=mobileMode?'pw-mobile-btn':'pw-nav-btn';b.dataset.view=v.id;b.innerHTML='<span class="pw-nav-icon" aria-hidden="true">'+v.icon+'</span><span>'+v.label+'</span>';b.addEventListener('click',()=>setView(v.id));return b;}
  views.forEach(v=>{sidebar.querySelector('nav').appendChild(button(v,false));mobile.appendChild(button(v,true));});
  document.body.appendChild(sidebar);document.body.appendChild(mobile);
  function setView(id){const v=views.find(x=>x.id===id)||views[0];body.dataset.pwView=v.id;
   $$('#pwAppSidebar [data-view],#pwMobileNav [data-view]').forEach(b=>{if(b.dataset.view===v.id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
   const title=$('#pwViewTitle'),desc=$('#pwViewDesc');if(title)title.textContent=v.label;if(desc)desc.textContent=v.desc;
   try{sessionStorage.setItem('petraActiveView',v.id)}catch(e){}
   if(v.id==='radar'){setTimeout(()=>window.dispatchEvent(new Event('resize')),120);$$('#windySatellitePanel iframe,#zoomEarthSatellitePanel iframe,#sat24StormPanel iframe').forEach(f=>{if(f.contentWindow)try{f.contentWindow.dispatchEvent(new Event('resize'))}catch(e){}})}
   window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  let initial='home';try{const saved=sessionStorage.getItem('petraActiveView');if(views.some(v=>v.id===saved))initial=saved}catch(e){}
  setView(initial);
  // Keep the existing location and notification shortcuts useful from the app shell.
  document.addEventListener('keydown',e=>{if(e.altKey&&e.key>='1'&&e.key<='4'){e.preventDefault();setView(views[Number(e.key)-1].id)}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
