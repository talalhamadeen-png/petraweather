/* الإصدار 5.2.0 | مؤشرات الطقس الإضافية: تُضاف بطاقاتها إلى بطاقة الطقس الحالي.
   معظمها من طلب الطقس الأصلي نفسه، أما UV والرؤية الأفقية فمن طلب Open-Meteo مستقل
   (فإذا فشل لا يتأثر عرض الطقس الأصلي). */
(function () {
  'use strict';
  var ITEMS = [
    ['currentFeels', 'المحسوسة'], ['currentGust', 'هبّات الرياح'], ['currentPressure', 'الضغط الجوي'],
    ['currentCloud', 'الغيوم'], ['currentRainProb', 'فرصة الأمطار اليوم'], ['currentRainNow', 'الهطول الآن'],
    ['currentVisibility', 'الرؤية الأفقية'], ['currentUV', 'مؤشر UV']
  ];
  var cache = { key: '', at: 0, data: null };

  function ensure() {
    var card = document.getElementById('currentWeatherSection');
    if (!card) return false;
    var box = card.querySelector(':scope > .w-extras');
    if (!box) { box = document.createElement('div'); box.className = 'w-extras'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'مؤشرات الطقس الإضافية'); card.appendChild(box); }
    ITEMS.forEach(function (it) {
      if (document.getElementById(it[0])) return;
      var d = document.createElement('div'); d.className = 'w-item w-extra';
      var s = document.createElement('span'); s.textContent = it[1];
      var st = document.createElement('strong'); st.id = it[0]; st.textContent = '--';
      d.appendChild(s); d.appendChild(st); box.appendChild(d);
    });
    return true;
  }
  function put(id, txt) { var e = document.getElementById(id); if (e) e.textContent = txt; }
  function n(v, f) { return (v === null || v === undefined || isNaN(Number(v))) ? null : Number(v).toFixed(f || 0); }
  function uvLabel(v) { return v < 3 ? 'منخفض' : v < 6 ? 'معتدل' : v < 8 ? 'مرتفع' : v < 11 ? 'مرتفع جداً' : 'شديد جداً'; }

  function extra(lat, lon) {
    var key = lat + ',' + lon;
    if (cache.key === key && Date.now() - cache.at < 10 * 60 * 1000 && cache.data) return Promise.resolve(cache.data);
    return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=uv_index,visibility&timezone=Asia%2FAmman')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { cache = { key: key, at: Date.now(), data: j.current || {} }; return cache.data; });
  }

  window.PetraIndicators = {
    update: function (data, lat, lon) {
      if (!ensure() || !data || !data.current) return;
      var c = data.current, d = data.daily || {};
      var v;
      if ((v = n(c.apparent_temperature)) !== null) put('currentFeels', v + '° م');
      if ((v = n(c.wind_gusts_10m)) !== null) put('currentGust', v + ' كم/س');
      if ((v = n(c.pressure_msl)) !== null) put('currentPressure', v + ' hPa');
      if ((v = n(c.cloud_cover)) !== null) put('currentCloud', v + '%');
      var pp = d.precipitation_probability_max && d.precipitation_probability_max[0];
      if ((v = n(pp)) !== null) put('currentRainProb', v + '%');
      if ((v = n(c.precipitation, 1)) !== null) put('currentRainNow', v + ' ملم');
      extra(lat, lon).then(function (e) {
        var u = n(e.uv_index, 1), vis = n(e.visibility !== null && e.visibility !== undefined ? e.visibility / 1000 : null, 1);
        put('currentUV', u !== null ? u + ' · ' + uvLabel(Number(u)) : 'غير متاح');
        put('currentVisibility', vis !== null ? vis + ' كم' : 'غير متاحة');
      }).catch(function () { put('currentUV', 'غير متاح'); put('currentVisibility', 'غير متاحة'); });
    }
  };
  function boot() { ensure(); var L = window.__petraLast; if (L) window.PetraIndicators.update(L.data, L.lat, L.lon); }
  if (document.readyState !== 'loading') boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
