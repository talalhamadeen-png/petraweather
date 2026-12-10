/* الإصدار 5.3.0 | رسوم التراكم الموسمي وسجل كميات الأمطار اليومية اليدوية فقط.
   تستمع لحدث petra:rain الذي يطلقه حساب الأمطار في الصفحة، وتبني الرسوم بـ SVG بلا أي مكتبة. */
(function () {
  'use strict';
  /* منع تشغيل وحدة الرسوم أكثر من مرة إذا تكرر تحميل الملف أو حقنه. */
  if (window.__petraRainfallInitialized) return;
  window.__petraRainfallInitialized = true;
  var NS = 'http://www.w3.org/2000/svg', uid = 0, viz = null;
  function $(id) { return document.getElementById(id); }
  function num(n, d) { return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }) : '--'; }
  function sv(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function txt(parent, x, y, s, cls, anchor) { var t = sv('text', { x: x, y: y, 'class': cls || 'rf-ax', 'text-anchor': anchor || 'middle' }, parent); t.textContent = s; return t; }
  function niceMax(v) { var s = [1, 2, 4, 6, 10, 20, 40, 60, 100, 200, 400]; for (var i = 0; i < s.length; i++) if (v <= s[i]) return s[i]; return Math.ceil(v / 100) * 100; }
  function hourLabel(h) { return (h < 10 ? '0' : '') + h + ':00'; }
  function dayLabel(d) { var p = d.split('-'); return +p[2] + '/' + +p[1]; }
  function el(tag, cls, t) { var e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; return e; }

  function defs(s, id) {
    var d = sv('defs', {}, s), g = sv('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, d);
    sv('stop', { offset: '0', 'stop-color': '#333333' }, g); sv('stop', { offset: '1', 'stop-color': '#000000' }, g);
    var a = sv('linearGradient', { id: id + 'a', x1: 0, y1: 0, x2: 0, y2: 1 }, d);
    sv('stop', { offset: '0', 'stop-color': '#111111', 'stop-opacity': '.22' }, a); sv('stop', { offset: '1', 'stop-color': '#111111', 'stop-opacity': '0' }, a);
  }
  function frame(w, h, label) { var s = sv('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': label, 'class': 'rf-svg' }); return s; }

  /* أعمدة */
  function bars(vals, labels, opt) {
    var W = 340, H = opt.h || 150, pl = 34, pr = 6, pt = 10, pb = 22, id = 'rfg' + (++uid);
    var s = frame(W, H, opt.aria); defs(s, id);
    var mx = Math.max.apply(null, vals.concat([0])), top = niceMax(Math.max(mx, 1)), ih = H - pt - pb, n = vals.length, step = (W - pl - pr) / n, bw = Math.max(3, step * 0.66);
    [0, 0.5, 1].forEach(function (f) { var y = pt + ih - ih * f; sv('line', { x1: pl, x2: W - pr, y1: y, y2: y, 'class': 'rf-grid' }, s); txt(s, pl - 6, y + 4, num(top * f, f === 0.5 && top < 2 ? 1 : (top % 1 ? 1 : 0)), 'rf-ax', 'end'); });
    var hi = mx > 0 ? vals.indexOf(mx) : -1;
    vals.forEach(function (v, i) {
      var x = pl + i * step + (step - bw) / 2, bh = v > 0 ? Math.max(2, v / top * ih) : 2;
      var r = sv('rect', { x: x, y: pt + ih - bh, width: bw, height: bh, rx: Math.min(3, bw / 2), 'class': 'rf-bar' + (v === 0 ? ' z' : '') + (i === hi ? ' hi' : ''), fill: v === 0 ? '' : (i === hi ? '' : 'url(#' + id + ')') }, s);
      var t = sv('title', {}, r); t.textContent = labels[i].tip + ': ' + num(v) + ' ملم';
      if (labels[i].show) txt(s, x + bw / 2, H - 6, labels[i].s);
    });
    return s;
  }
  /* منحنى التراكم */
  function curve(points, base, aria) {
    var W = 340, H = 150, pl = 34, pr = 10, pt = 14, pb = 22, id = 'rfc' + (++uid);
    var s = frame(W, H, aria); defs(s, id);
    var mx = Math.max.apply(null, points.map(function (p) { return p.cum; })), top = niceMax(Math.max(mx * 1.1, 2)), ih = H - pt - pb, iw = W - pl - pr, n = points.length;
    [0, 0.5, 1].forEach(function (f) { var y = pt + ih - ih * f; sv('line', { x1: pl, x2: W - pr, y1: y, y2: y, 'class': 'rf-grid' }, s); txt(s, pl - 6, y + 4, num(top * f, 0), 'rf-ax', 'end'); });
    function X(i) { return pl + (n === 1 ? iw / 2 : i / (n - 1) * iw); } function Y(v) { return pt + ih - v / top * ih; }
    var d = points.map(function (p, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.cum).toFixed(1); }).join(' ');
    sv('path', { d: d + ' L' + X(n - 1).toFixed(1) + ' ' + (pt + ih) + ' L' + X(0).toFixed(1) + ' ' + (pt + ih) + ' Z', fill: 'url(#' + id + 'a)' }, s);
    sv('path', { d: d, 'class': 'rf-line', fill: 'none' }, s);
    sv('circle', { cx: X(0), cy: Y(points[0].cum), r: 4, 'class': 'rf-dot0' }, s);
    sv('circle', { cx: X(n - 1), cy: Y(points[n - 1].cum), r: 5, 'class': 'rf-dot1' }, s);
    txt(s, X(0), H - 6, dayLabel(points[0].d), 'rf-ax', 'start'); txt(s, X(n - 1), H - 6, dayLabel(points[n - 1].d), 'rf-ax', 'end');
    return s;
  }
  /* مقياس حلقي */
  function ring(pct, aria) {
    var S = 150, r = 58, c = 2 * Math.PI * r, f = Math.min(1, pct / 100), s = frame(S, S, aria);
    sv('circle', { cx: S / 2, cy: S / 2, r: r, 'class': 'rf-ring-bg', fill: 'none' }, s);
    sv('circle', { cx: S / 2, cy: S / 2, r: r, 'class': 'rf-ring' + (pct >= 100 ? ' over' : ''), fill: 'none', 'stroke-dasharray': (c * f).toFixed(1) + ' ' + c.toFixed(1), transform: 'rotate(-90 ' + S / 2 + ' ' + S / 2 + ')' }, s);
    txt(s, S / 2, S / 2 + 4, num(pct) + '%', 'rf-big', 'middle'); txt(s, S / 2, S / 2 + 24, 'من المعدل', 'rf-ax', 'middle');
    return s;
  }
  function card(title, chip, chart, cap, cls) {
    var c = el('div', 'rf-card ' + (cls || '')), h = el('div', 'rf-h'); h.appendChild(el('span', 'rf-t', title)); if (chip) h.appendChild(el('span', 'rf-chip', chip));
    c.appendChild(h); c.appendChild(chart); if (cap) c.appendChild(el('p', 'rf-cap', cap)); return c;
  }
  function ensure() {
    var panel = $('rainfallTotalsPanel'); if (!panel) return null;
    if (viz && panel.contains(viz)) return viz;
    var stats = panel.querySelector('.rainfall-stats'); if (!stats) return null;
    /* Keep exactly one chart container even if an older script version injected duplicates. */
    var containers = Array.prototype.slice.call(panel.querySelectorAll('.rf-viz'));
    viz = containers.shift() || null;
    containers.forEach(function (node) { node.remove(); });
    if (!viz) { viz = el('div', 'rf-viz'); stats.insertAdjacentElement('afterend', viz); }
    viz.id = 'petraRainfallCharts'; viz.setAttribute('aria-live', 'polite');
    return viz;
  }
  function render(d) {
    var v = ensure(); if (!v) return; v.textContent = '';
    if (!d || !d.ok) { v.appendChild(el('p', 'rf-cap', 'تعذّر تحميل بيانات الرسوم الآن، وسيُعاد المحاولة تلقائياً.')); return; }
    v.appendChild(card('نسبة المعدل الموسمي', null, ring(d.pct, 'المتراكم ' + num(d.cum) + ' ملم من معدل ' + num(d.avg) + ' ملم، أي ' + num(d.pct) + ' بالمئة'), 'متراكم ' + num(d.cum) + ' ملم من ' + num(d.avg) + ' ملم', 'rf-gauge'));
    v.appendChild(card('مصدر كميات الأمطار', 'تسجيلات يدوية', el('p', 'rf-cap', 'تُعرض القراءات التي يدخلها مشرف الموقع فقط، وتُضاف الإضافات اليدوية الجديدة إلى المجموع التراكمي.'), 'تجنّب إدخال الهطول نفسه في سجلين مختلفين حتى لا يتكرر احتسابه.', 'rf-manual'));
    var tot14 = d.last14.reduce(function (a, x) { return a + x.mm; }, 0);
    var dl = d.last14.map(function (x, i) { return { s: dayLabel(x.d), show: i % 2 === (d.last14.length - 1) % 2, tip: dayLabel(x.d) }; });
    v.appendChild(card('التسجيلات اليومية · آخر 14 يوماً', num(tot14) + ' ملم', bars(d.last14.map(function (x) { return x.mm; }), dl, { aria: 'مجموع القراءات اليومية اليدوية لآخر 14 يوماً: ' + num(tot14) + ' ملم' }), d.todayRecorded ? 'قراءة اليوم: ' + num(d.todayMm) + ' ملم' : 'لم تُدخل قراءة يومية لهذا اليوم.', 'rf-daily'));
    var week = Array.isArray(d.last7) ? d.last7 : d.last14.slice(-7);
    var weekTotal = week.reduce(function (a, x) { return a + x.mm; }, 0);
    var wl = week.map(function (x) { return { s: dayLabel(x.d), show: true, tip: dayLabel(x.d) }; });
    v.appendChild(card('كميات أمطار الأسبوع', num(weekTotal) + ' ملم', bars(week.map(function (x) { return x.mm; }), wl, { aria: 'مجموع أمطار الأيام السبعة الأخيرة: ' + num(weekTotal) + ' ملم', h: 158 }), 'إجمالي التسجيلات اليدوية خلال الأيام السبعة الأخيرة.', 'rf-weekly'));
    var months = Array.isArray(d.monthlyTotals) ? d.monthlyTotals : [];
    var monthTotal = months.length ? months[months.length - 1].mm : 0;
    var ml = months.map(function (x) { var p = x.month.split('-'); return { s: p[1] + '/' + p[0].slice(2), show: true, tip: x.month }; });
    v.appendChild(card('كميات أمطار الأشهر الستة الأخيرة', num(monthTotal) + ' ملم هذا الشهر', bars(months.map(function (x) { return x.mm; }), ml, { aria: 'كميات الأمطار الشهرية لآخر ستة أشهر', h: 158 }), 'توزيع مجموع القراءات اليدوية على الأشهر، مع إبراز الشهر الحالي.', 'rf-monthly'));
    var logBox = el('div', 'rf-log-list');
    (Array.isArray(d.logs) ? d.logs : []).slice(0, 8).forEach(function (x) {
      var row = el('div', 'rf-log-row'), info = el('span', 'rf-log-info');
      info.appendChild(el('strong', null, x.type === '24h' ? 'إضافة 24 ساعة' : 'تسجيل يومي'));
      info.appendChild(el('small', null, (x.date || '') + (x.note ? ' · ' + x.note : '')));
      row.appendChild(info); row.appendChild(el('b', 'rf-log-mm', num(x.mm) + ' ملم')); logBox.appendChild(row);
    });
    if (!logBox.childNodes.length) logBox.appendChild(el('p', 'rf-cap', 'لا توجد تسجيلات أمطار حتى الآن.'));
    v.appendChild(card('سجل تسجيلات الأمطار', (d.logs || []).length + ' عملية', logBox, 'آخر التسجيلات اليدوية المسجلة في النظام.', 'rf-logs'));
    v.appendChild(card('منحنى التراكم الموسمي', '+' + num(d.added) + ' ملم', curve(d.curve, d.baselineMm, 'منحنى المجموع التراكمي من ' + num(d.baselineMm) + ' إلى ' + num(d.cum) + ' ملم'), 'يبدأ من ' + num(d.baselineMm) + ' ملم (' + d.baseLabel + ') وينتهي عند ' + num(d.cum) + ' ملم', 'rf-cumulative'));
  }
  document.addEventListener('petra:rain', function (e) { render(e.detail); });
  function boot() { if (window.__petraRainLast) render(window.__petraRainLast); }
  if (document.readyState !== 'loading') boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
