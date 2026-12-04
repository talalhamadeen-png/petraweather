/* الإصدار 5.2.0 | تحذيرات سلطة إقليم البترا + النشرة المفصلة للواء البترا - تقرأ من ملف warnings.json */
(function () {
  'use strict';
  /* مسار هذا الملف: تُحمَّل منه ملفات الإضافات المجاورة (يعمل من الجذر ومن مجلد المعاينة) */
  var SELF_SRC = (document.currentScript && document.currentScript.src) || '';
  var DIR = SELF_SRC ? SELF_SRC.slice(0, SELF_SRC.lastIndexOf('/') + 1) : '';
  var ROOT = DIR.replace(/preview\/$/, ''); /* بيانات الموقع المشتركة (warnings.json) في الجذر حتى لو شُغّلت المعاينة من preview/ */
  var LEVELS = {
    info:  { label: 'معلومة', color: '#0ea5e9', ink: '#04121f' },
    watch: { label: 'تنبيه',  color: '#f59e0b', ink: '#1a1000' },
    warn:  { label: 'تحذير',  color: '#dc2626', ink: '#ffffff' }
  };
  var REFRESH_MS = 5 * 60 * 1000;
  var MAX_AGE = 5 * 60 * 60 * 1000; /* لا يُعرض أي تحذير مضى على نشره أكثر من 5 ساعات */
  var FS_MIN = 17, FS_MAX = 34, FS_DEF = 22;
  var warnSec = null, bulSec = null;

  function css() {
    if (document.getElementById('pw-style')) return;
    var st = document.createElement('style');
    st.id = 'pw-style';
    st.textContent =
      '#pwSection{margin:0 0 18px;direction:rtl}' +
      '#pwSection[hidden],#bulSection[hidden]{display:none}' +
      '#pwSection .pw-title{font-size:17px;font-weight:800;margin:0 0 10px;color:var(--text,#e7edf5)}' +
      '#pwSection .pw-item{background:var(--card,#111722);color:var(--text,#e7edf5);border:1px solid var(--border,rgba(148,163,184,.25));border-right:5px solid var(--pw-c,#fbbf24);border-radius:14px;padding:14px 16px;margin-bottom:10px}' +
      '#pwSection .pw-badge{display:inline-block;font-size:12px;font-weight:800;padding:3px 12px;border-radius:20px;color:#111;background:var(--pw-c,#fbbf24);margin-bottom:8px}' +
      '#pwSection .pw-text{font-size:15px;line-height:1.9;white-space:pre-wrap;word-break:break-word}' +
      '#pwSection .pw-meta{font-size:12px;opacity:.75;margin-top:8px;display:flex;flex-wrap:wrap;gap:6px 14px}' +
      '#pwSection .pw-meta a{color:inherit;font-weight:700;text-decoration:underline}' +
      '#pwSection .pw-note{font-size:11.5px;opacity:.7;margin:2px 0 0}' +
      /* النشرة المفصلة */
      '#bulSection{margin:0 0 20px;direction:rtl}' +
      '#bulSection .bul-box{background:linear-gradient(160deg,#0b3b3f 0%,#0f2f3d 100%);color:#e8fffb;border:1px solid #14b8a6;border-radius:18px;overflow:hidden;box-shadow:0 10px 28px rgba(20,184,166,.18);font-family:Tajawal,system-ui,Tahoma,sans-serif}' +
      '#bulSection .bul-head{background:linear-gradient(90deg,#0f766e,#155e75);padding:13px 18px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
      '#bulSection .bul-title{font-size:23px;font-weight:700;color:#fff;margin:0;line-height:1.5}' +
      '#bulSection .bul-date{font-size:14px;color:#fff;margin-right:auto}' +
      '#bulSection .bul-body{padding:18px 18px 8px;font-size:var(--bul-fs,22px)!important;line-height:2.1;position:relative}\n' +
      '#bulSection .bul-body *{font-size:inherit}' +
      '#bulSection .bul-box,#bulSection .bul-body,#bulSection .bul-p,#bulSection .bul-tx{color:#e8fffb!important}' +
      '#bulSection .bul-p{margin:0 0 12px;white-space:pre-line;word-break:break-word}' +
      '#bulSection .bul-h{font-size:1.12em!important;font-weight:700;color:#5eead4;margin:16px 0 6px;padding-bottom:4px;border-bottom:1px dashed rgba(94,234,212,.4)}' +
      '#bulSection .bul-li{display:flex;gap:10px;margin:0 0 6px;align-items:flex-start}' +
      '#bulSection .bul-mk{color:#5eead4;font-weight:700;min-width:1.4em;text-align:center;flex:none}' +
      '#bulSection .bul-li span.bul-tx{flex:1;word-break:break-word;white-space:pre-line}' +
      '#bulSection .bul-fs{display:flex;gap:6px}' +
      '#bulSection .bul-fs button{min-width:42px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;font-size:17px;font-weight:700;cursor:pointer;font-family:inherit;line-height:1}' +
      '#bulSection .bul-foot{padding:0 18px 14px;font-size:14px;color:#99f6e4;opacity:.85}';
    document.head.appendChild(st);
  }

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  // يقبل 2026-11-09T18:00 (بتوقيت الأردن +03:00) أو تاريخاً كاملاً بمنطقته الزمنية
  function toMs(v) {
    if (!v) return 0;
    var s = String(v).trim();
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) s += '+03:00';
    var t = Date.parse(s);
    return isNaN(t) ? 0 : t;
  }

  function fmt(ms) {
    try {
      return new Date(ms).toLocaleString('ar-JO', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true, timeZone: 'Asia/Amman' });
    } catch (e) { return ''; }
  }

  function ago(ms) {
    var m = Math.max(1, Math.round((Date.now() - ms) / 60000));
    return m < 60 ? 'قبل ' + m + ' دقيقة' : 'قبل ' + Math.floor(m / 60) + ' ساعة' + (m % 60 >= 10 ? ' و' + (m % 60) + ' دقيقة' : '');
  }
  function safeUrl(u) { return typeof u === 'string' && /^https:\/\//i.test(u) ? u : ''; }

  function ensureSections() {
    warnSec = document.getElementById('pwSection');
    bulSec = document.getElementById('bulSection');
    if (warnSec && bulSec) return;
    var host = document.querySelector('.container') || document.body;
    if (!warnSec) {
      warnSec = document.createElement('section');
      warnSec.id = 'pwSection';
      warnSec.hidden = true;
      warnSec.setAttribute('aria-live', 'polite');
      host.insertBefore(warnSec, host.firstChild);
    }
    if (!bulSec) {
      bulSec = document.createElement('section');
      bulSec.id = 'bulSection';
      bulSec.hidden = true;
      warnSec.parentNode.insertBefore(bulSec, warnSec.nextSibling);
    }
  }

  function renderWarnings(items) {
    var now = Date.now();
    var list = (items || []).filter(function (it) {
      if (!it || !it.text) return false;
      var at = toMs(it.at);
      if (!at || now - at > MAX_AGE) return false; /* بدون وقت نشر أو أقدم من 5 ساعات: يُخفى */
      var u = toMs(it.until);
      return !u || u > now;
    });
    warnSec.textContent = '';
    if (!list.length) { warnSec.hidden = true; return; }
    warnSec.appendChild(el('h2', 'pw-title', '⚠️ تحذيرات سلطة إقليم البترا (حالة الجو)'));
    list.forEach(function (it) {
      var lvl = LEVELS[it.level] ? it.level : 'info';
      var card = el('div', 'pw-item');
      card.style.setProperty('--pw-c', LEVELS[lvl].color);
      var bd = el('span', 'pw-badge', LEVELS[lvl].label);
      bd.style.color = LEVELS[lvl].ink;
      card.appendChild(bd);
      card.appendChild(el('div', 'pw-text', String(it.text)));
      var meta = el('div', 'pw-meta');
      var at = toMs(it.at);
      if (at) meta.appendChild(el('span', null, 'نُشر: ' + fmt(at) + ' (' + ago(at) + ')'));
      var un = Math.min(toMs(it.until) || Infinity, at + MAX_AGE);
      if (isFinite(un)) meta.appendChild(el('span', null, 'يُخفى تلقائياً: ' + fmt(un)));
      var u = safeUrl(it.url);
      if (u) {
        var a = el('a', null, 'المنشور الأصلي على فيسبوك');
        a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer';
        meta.appendChild(a);
      }
      if (meta.childNodes.length) card.appendChild(meta);
      warnSec.appendChild(card);
    });
    warnSec.appendChild(el('p', 'pw-note', 'التحذيرات منقولة عن الصفحة الرسمية لسلطة إقليم البترا، وتخص حالة الجو فقط.'));
    warnSec.hidden = false;
  }

  /* تحويل نص النشرة إلى عناصر منسّقة: عناوين فرعية وقوائم وفقرات */
  var BULLET = /^(?:[-–•*▪●◦‣✔✅🔹🔸▶◀➤←]|\d+[.)\-])\s*/u;
  function buildBody(text) {
    var body = el('div', 'bul-body');
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var para = [];
    function flush() {
      if (para.length) { body.appendChild(el('p', 'bul-p', para.join('\n'))); para = []; }
    }
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { flush(); return; }
      var m = line.match(BULLET);
      if (m && line.length > m[0].length) {
        flush();
        var row = el('div', 'bul-li');
        var mk = m[0].trim();
        var isNum = /^\d/.test(mk);
        row.appendChild(el('span', 'bul-mk', isNum ? mk : '•'));
        row.appendChild(el('span', 'bul-tx', line.slice(m[0].length)));
        body.appendChild(row);
        return;
      }
      var wrapped = line.match(/^\*\*(.+)\*\*$/) || line.match(/^#{1,4}\s+(.+)$/);
      if (wrapped) { flush(); body.appendChild(el('div', 'bul-h', wrapped[1].trim())); return; }
      if (line.length <= 70 && /[:：]$/.test(line)) { flush(); body.appendChild(el('div', 'bul-h', line)); return; }
      para.push(line);
    });
    flush();
    return body;
  }

  function getFs() {
    try { var v = parseInt(localStorage.getItem('bulFs'), 10); if (v >= FS_MIN && v <= FS_MAX) return v; } catch (e) {}
    return FS_DEF;
  }
  function setFs(v) { try { localStorage.setItem('bulFs', String(v)); } catch (e) {} }

  function renderBulletin(b) {
    bulSec.textContent = '';
    var un = b ? toMs(b.until) : 0;
    if (!b || !b.text || (un && un <= Date.now())) { bulSec.hidden = true; return; }
    var box = el('div', 'bul-box');
    var head = el('div', 'bul-head');
    head.appendChild(el('h2', 'bul-title', '📋 ' + (b.title || 'النشرة المفصلة للواء البترا')));
    var at = toMs(b.at);
    if (at) head.appendChild(el('span', 'bul-date', fmt(at)));
    box.appendChild(head);
    var fs = getFs();
    var body = buildBody(b.text);
    body.style.setProperty('--bul-fs', fs + 'px');
    var ctl = el('div', 'bul-fs');
    var bigger = el('button', null, 'أ+'); bigger.type = 'button'; bigger.setAttribute('aria-label', 'تكبير الخط');
    var smaller = el('button', null, 'أ-'); smaller.type = 'button'; smaller.setAttribute('aria-label', 'تصغير الخط');
    function apply(delta) {
      fs = Math.max(FS_MIN, Math.min(FS_MAX, fs + delta));
      body.style.setProperty('--bul-fs', fs + 'px');
      setFs(fs);
    }
    bigger.addEventListener('click', function () { apply(2); });
    smaller.addEventListener('click', function () { apply(-2); });
    ctl.appendChild(smaller); ctl.appendChild(bigger);
    head.appendChild(ctl);
    box.appendChild(body);
    if (un) box.appendChild(el('div', 'bul-foot', 'ساريّة حتى: ' + fmt(un)));
    bulSec.appendChild(box);
    bulSec.hidden = false;
  }

  var NAV = [['pwSection','التحذيرات'],['bulSection','النشرة المفصلة'],['detailedBulletin','النشرة الجوية'],['currentWeatherSection','الطقس الآن'],['rainfallTotalsPanel','الأمطار'],['tenDayForecastPanel','10 أيام'],['windySatellitePanel','الأقمار']];
  /* ===== الشريط العلوي: شعار، تاريخ ووقت، موقع، إشعارات، وضع ليلي/نهاري ===== */
  var SVG = {
    loc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-5.2-7-11a7 7 0 0 1 14 0c0 5.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  };
  function mkBtn(cls, label, html, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label); b.title = label;
    b.innerHTML = html; b.addEventListener('click', fn);
    return b;
  }
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('petraTheme', t); } catch (e) {}
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'light' ? '#eaf1f8' : '#0b1220');
    var b = document.getElementById('pwTheme');
    if (b) { b.innerHTML = t === 'light' ? SVG.moon : SVG.sun; b.setAttribute('aria-pressed', t === 'light' ? 'true' : 'false'); }
    clearContrast();
    if (t === 'light') setTimeout(fixContrast, 60);
  }
  function buildBar() {
    var bar = el('div', 'pw-bar');
    var brand = el('div', 'pw-brand');
    var logo = document.querySelector('header img');
    if (logo && logo.src) { var im = document.createElement('img'); im.src = logo.src; im.alt = ''; im.width = 36; im.height = 36; brand.appendChild(im); }
    brand.appendChild(el('span', null, 'فريق طقس البتراء'));
    bar.appendChild(brand);
    var when = el('div', 'pw-when'); when.id = 'pwClock'; bar.appendChild(when);
    var src = document.getElementById('currentLocationName');
    var loc = mkBtn('pw-loc', 'تغيير الموقع', SVG.loc + '<span id="pwLocName"></span>', function () {
      var t = document.querySelector('.location-toolbar');
      if (!t) return;
      t.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var i = t.querySelector('input');
      if (i) setTimeout(function () { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } }, 350);
    });
    bar.appendChild(loc);
    bar.appendChild(mkBtn('pw-ico', 'إعدادات الإشعارات', SVG.bell, function () {
      var p = document.getElementById('weatherNotificationPanel');
      if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    var th = mkBtn('pw-ico', 'تبديل الوضع الليلي والنهاري', SVG.sun, function () { applyTheme(currentTheme() === 'light' ? 'dark' : 'light'); });
    th.id = 'pwTheme'; bar.appendChild(th);
    function syncLoc() { var n = loc.querySelector('span'); if (n) n.textContent = src ? src.textContent.trim() : ''; if (!src) loc.hidden = true; }
    function tick() {
      try { when.textContent = new Date().toLocaleString('ar-JO-u-nu-latn', { timeZone: 'Asia/Amman', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }); } catch (e) {}
    }
    syncLoc(); tick(); setInterval(tick, 30000);
    if (src && 'MutationObserver' in window) new MutationObserver(syncLoc).observe(src, { childList: true, characterData: true, subtree: true });
    applyTheme(currentTheme());
    return bar;
  }

  function refreshNav() {
    var host = document.querySelector('.container');
    if (!host) return;
    var nav = document.getElementById('pwNav');
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'pwNav';
      nav.setAttribute('aria-label', 'التنقل السريع');
      host.insertBefore(nav, host.firstChild);
      nav.appendChild(buildBar());
      nav.appendChild(el('div', 'pw-chips'));
    }
    var chips = nav.querySelector('.pw-chips');
    chips.textContent = '';
    NAV.forEach(function (x) {
      var t = document.getElementById(x[0]);
      if (!t || t.hidden) return;
      var a = el('a', null, x[1]);
      a.href = '#' + x[0];
      a.addEventListener('click', function (e) {
        e.preventDefault();
        t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      chips.appendChild(a);
    });
    chips.hidden = !chips.childNodes.length;
  }

  /* نصوص أصغر من 12.5px تُرفع إلى 12.5px للقراءة المريحة على الهاتف */
  var FLOOR = 12.5, floorTimer = 0;
  function floorText() {
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var e = all[i], tg = e.tagName;
      if (tg === 'SCRIPT' || tg === 'STYLE' || tg === 'SVG' || tg === 'path' || e.closest && e.closest('svg')) continue;
      var has = false;
      for (var k = 0; k < e.childNodes.length; k++) { var n = e.childNodes[k]; if (n.nodeType === 3 && n.textContent.trim().length > 1) { has = true; break; } }
      if (!has) continue;
      var fs = parseFloat(getComputedStyle(e).fontSize);
      if (fs && fs < FLOOR) e.style.setProperty('font-size', FLOOR + 'px', 'important');
    }
  }
  /* مجموعة الحركة (better-design, MIT): استجابة ضغط فورية للأزرار والروابط الزرّية */
  var UI_SEL = 'button, .gps-btn, .notification-primary, .notification-secondary, .direct-link-btn, .gfs-open-link, .social-btn, #searchLocationBtn, .psd-alert-links a, #pwNav a, #bulSection .bul-fs button';
  function annotateUi() {
    var els = document.querySelectorAll(UI_SEL);
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.classList.contains('ui-press')) continue;
      var pos = getComputedStyle(e).position;
      if (pos === 'absolute' || pos === 'fixed' || pos === 'sticky') continue; /* لا نغيّر تموضع العناصر المثبّتة */
      if (e.closest && e.closest('[id*="onesignal"],[class*="onesignal"]')) continue;
      e.classList.add('ui-press', 'ui-press--on-dark', 'ui-focus');
    }
  }
  function loadKit() {
    var v = Math.floor(Date.now() / 300000);
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = DIR + 'ui-kit.css?v=' + v;
    document.head.appendChild(l);
    var s = document.createElement('script');
    s.src = DIR + 'ui-kit.js?v=' + v;
    s.onload = function () { try { if (window.BetterUI) window.BetterUI.init(document); } catch (e) {} };
    document.head.appendChild(s);
    var s2 = document.createElement('script');
    s2.src = DIR + 'petra-indicators.js?v=' + v;
    document.head.appendChild(s2);
    var s3 = document.createElement('script');
    s3.src = DIR + 'petra-rainfall.js?v=' + v;
    document.head.appendChild(s3);
  }
  /* مصحّح التباين للوضع النهاري: يقدّر لون الخلفية الفعلي ويعكس لون النص إذا قل التباين عن 4.5 */
  function pc(s) { var m = s && s.match(/rgba?\(([^)]+)\)/); if (!m) return null; var a = m[1].split(',').map(parseFloat); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; }
  function lum(c) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function effBg(e, base) {
    var layers = [], n = e;
    while (n && n.nodeType === 1) {
      if (n === document.body || n === document.documentElement) break; /* خلفية الصفحة نفسها نقيسها بلون الأساس */
      var cs = getComputedStyle(n), bi = cs.backgroundImage;
      if (bi && bi !== 'none') {
        if (/url\(/.test(bi)) return null; /* صورة خلفية: لا نقدّر */
        var ms = bi.match(/rgba?\([^)]+\)/g) || [];
        if (ms.length) {
          var r = 0, g = 0, b = 0, a = 0, k = 0;
          ms.forEach(function (x) { var c = pc(x); if (c) { r += c.r; g += c.g; b += c.b; a += c.a; k++; } });
          if (k) { var al = a / k; layers.push({ r: r / k, g: g / k, b: b / k, a: al }); if (al >= 0.95) break; }
        }
      }
      var c = pc(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 0.95) break; }
      n = n.parentElement;
    }
    var cur = { r: base.r, g: base.g, b: base.b };
    for (var i = layers.length - 1; i >= 0; i--) { var l = layers[i]; cur = { r: l.r * l.a + cur.r * (1 - l.a), g: l.g * l.a + cur.g * (1 - l.a), b: l.b * l.a + cur.b * (1 - l.a) }; }
    return cur;
  }
  function clearContrast() {
    var f = document.querySelectorAll('[data-pwc]');
    for (var i = 0; i < f.length; i++) { f[i].style.removeProperty('color'); f[i].removeAttribute('data-pwc'); }
  }
  function fixContrast() {
    if (currentTheme() !== 'light') return;
    var base = { r: 234, g: 241, b: 248 };
    var all = document.querySelectorAll('.container *');
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.hasAttribute('data-pwc')) continue;
      if (e.closest && e.closest('svg')) continue; /* رسوم SVG تُلوَّن بالخصائص fill/stroke */
      var has = false;
      for (var k = 0; k < e.childNodes.length; k++) { var nd = e.childNodes[k]; if (nd.nodeType === 3 && nd.textContent.trim().length > 1) { has = true; break; } }
      if (!has) continue;
      var cs = getComputedStyle(e);
      if (cs.display === 'none') continue;
      var fg = pc(cs.color); if (!fg) continue;
      var bg = effBg(e, base); if (!bg) continue;
      var fs = parseFloat(cs.fontSize), need = (fs >= 18.6 || (fs >= 14 && parseInt(cs.fontWeight, 10) >= 700)) ? 3 : 4.5;
      if (ratio(fg, bg) >= need) continue;
      var dark = { r: 15, g: 23, b: 42 }, light = { r: 248, g: 250, b: 252 };
      e.style.setProperty('color', ratio(dark, bg) >= ratio(light, bg) ? '#0f172a' : '#f8fafc', 'important');
      e.setAttribute('data-pwc', '1');
    }
  }
  function polishUi() { floorText(); annotateUi(); fixContrast(); }
  function scheduleFloor() { clearTimeout(floorTimer); floorTimer = setTimeout(polishUi, 700); }

  /* تمييز القسم الظاهر في شريط التنقل */
  function watchNav() {
    if (!('IntersectionObserver' in window)) return;
    var links = document.querySelectorAll('#pwNav a');
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        for (var i = 0; i < links.length; i++) {
          var on = links[i].getAttribute('href') === '#' + en.target.id;
          links[i].classList.toggle('on', on);
          if (on) links[i].setAttribute('aria-current', 'true'); else links[i].removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-20% 0px -65% 0px' });
    for (var i = 0; i < links.length; i++) { var t = document.getElementById(links[i].getAttribute('href').slice(1)); if (t) io.observe(t); }
  }

  function load() {
    fetch(ROOT + 'warnings.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        ensureSections();
        renderWarnings(d && Array.isArray(d.items) ? d.items : []);
        renderBulletin(d && d.bulletin ? d.bulletin : null);
        refreshNav();
        watchNav();
      })
      .catch(function () { /* عند أي خطأ: تبقى الصفحة كما هي */ });
  }

  function start() {
    css(); loadKit(); load(); setInterval(load, REFRESH_MS);
    scheduleFloor();
    if ('MutationObserver' in window) new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) for (var k = 0; k < recs[i].addedNodes.length; k++) if (recs[i].addedNodes[k].nodeType === 1) { scheduleFloor(); return; }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
