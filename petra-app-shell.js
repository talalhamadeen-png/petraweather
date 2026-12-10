/* Petra Weather — five independent dashboard views, Arabic RTL */
(function () {
  'use strict';
  const views = [
    { id: 'home', label: 'الرئيسية', icon: '⌂', desc: 'حالة الطقس الحالية وموقع الرصد' },
    { id: 'forecast', label: 'التوقعات', icon: '◷', desc: 'التوقعات الساعية والعشرة أيام والنماذج' },
    { id: 'radar', label: 'الرادار', icon: '◉', desc: 'صور الأقمار الصناعية ومتابعة السحب' },
    { id: 'rain', label: 'الأمطار', icon: '☂', desc: 'قراءات 24 ساعة والأسبوع والشهر والموسم' },
    { id: 'alerts', label: 'التنبيهات', icon: '⚑', desc: 'تنبيهات الأمن العام والتحذيرات والإشعارات' }
  ];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function init() {
    const body = document.body, container = $('.container');
    if (!container || $('#pwAppSidebar')) return;

    // The requested brand is a consistent light pearl / orange / black interface.
    document.documentElement.setAttribute('data-theme', 'light');
    try { localStorage.setItem('petraTheme', 'light'); } catch (e) {}

    const assign = (selector, list) => $$(selector).forEach(el => el.setAttribute('data-pw-views', list));
    assign('.location-toolbar', 'home');
    assign('#currentWeatherSection', 'home');
    const hourly = $('#hourlyForecast');
    if (hourly && hourly.closest('.panel')) hourly.closest('.panel').setAttribute('data-pw-views', 'forecast');
    assign('#rainfallTotalsPanel', 'rain');
    assign('#tenDayForecastPanel', 'forecast');
    assign('.gfs-live-panel', 'forecast');
    assign('.gfs-forecast-panel', 'forecast radar');
    assign('#windySatellitePanel', 'radar');
    assign('#zoomEarthSatellitePanel', 'radar');
    assign('#sat24StormPanel', 'radar');
    assign('#detailedBulletin', 'home alerts');
    assign('#psdPublicSafetyAlerts', 'alerts');
    assign('#weatherNewsPanel', 'alerts');
    assign('#weatherNotificationPanel', 'alerts');
    assign('.early-warning-box', 'alerts');
    assign('#officialCapWarning', 'alerts');
    // A dynamically created warning / bulletin section is handled by CSS as well.
    const heading = document.createElement('div');
    heading.className = 'pw-view-heading';
    heading.id = 'pwViewHeading';
    heading.innerHTML = '<div><h2 id="pwViewTitle">الرئيسية</h2><p id="pwViewDesc">حالة الطقس في لواء البترا ومحيطها</p></div><span class="pw-view-live"><i></i> بيانات متجددة</span>';
    const main = $('.container > main');
    if (main) main.insertBefore(heading, main.firstChild);

    const sidebar = document.createElement('aside');
    sidebar.id = 'pwAppSidebar';
    sidebar.setAttribute('aria-label', 'التنقل الرئيسي');
    sidebar.innerHTML = '<div class="pw-side-brand"><img src="logo-petra-weather.png" alt=""><span>فريق طقس البتراء<small>منصة الرصد الجوي</small></span></div><nav class="pw-nav-list" aria-label="أقسام الموقع"></nav><div class="pw-side-foot">رصد محلي • لواء البترا</div>';
    const mobile = document.createElement('nav');
    mobile.id = 'pwMobileNav';
    mobile.setAttribute('aria-label', 'التنقل السفلي');
    function makeButton(v, mobileMode) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = mobileMode ? 'pw-mobile-btn' : 'pw-nav-btn';
      b.dataset.view = v.id;
      b.setAttribute('aria-label', v.label);
      b.innerHTML = '<span class="pw-nav-icon" aria-hidden="true">' + v.icon + '</span><span class="pw-nav-label">' + v.label + '</span>';
      b.addEventListener('click', () => setView(v.id));
      return b;
    }
    views.forEach(v => {
      sidebar.querySelector('nav').appendChild(makeButton(v, false));
      mobile.appendChild(makeButton(v, true));
    });
    document.body.appendChild(sidebar);
    document.body.appendChild(mobile);

    function setView(id) {
      const v = views.find(x => x.id === id) || views[0];
      body.dataset.pwView = v.id;
      $$('#pwAppSidebar [data-view],#pwMobileNav [data-view]').forEach(b => {
        if (b.dataset.view === v.id) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      const title = $('#pwViewTitle'), desc = $('#pwViewDesc');
      if (title) title.textContent = v.label;
      if (desc) desc.textContent = v.desc;
      try { sessionStorage.setItem('petraActiveView', v.id); } catch (e) {}
      if (v.id === 'radar') {
        setTimeout(() => window.dispatchEvent(new Event('resize')), 160);
        $$('#windySatellitePanel iframe,#zoomEarthSatellitePanel iframe,#sat24StormPanel iframe').forEach(f => {
          try { if (f.contentWindow) f.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {}
        });
      }
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    let initial = 'home';
    try { const saved = sessionStorage.getItem('petraActiveView'); if (views.some(v => v.id === saved)) initial = saved; } catch (e) {}
    setView(initial);
    document.addEventListener('keydown', e => {
      if (e.altKey && e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        setView(views[Number(e.key) - 1].id);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();