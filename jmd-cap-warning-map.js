/* Petra Weather — official Jordan Meteorological Department CAP warning map */
(function () {
  'use strict';
  var FEED='https://cap-sources.s3.amazonaws.com/jo-meteo-ar/rss.xml';
  var REFRESH_MS=5*60*1000;
  var mapEl=document.getElementById('jmdCapWarningMap');
  if(!mapEl||mapEl.dataset.ready)return;
  mapEl.dataset.ready='1';
  var statusEl=document.getElementById('jmdCapWarningStatus');
  var listEl=document.getElementById('jmdCapWarningItems');
  var updatedEl=document.getElementById('jmdCapWarningUpdated');
  var refreshBtn=document.getElementById('jmdCapWarningRefresh');
  var map=null,layerGroup=null;
  var LEVELS={
    Extreme:{label:'شديد للغاية',color:'#991b1b'},
    Severe:{label:'شديد',color:'#ea580c'},
    Moderate:{label:'متوسط',color:'#eab308'},
    Minor:{label:'منخفض',color:'#16a34a'},
    Unknown:{label:'غير محدد',color:'#64748b'}
  };
  /* حدود توضيحية تقريبية للأردن؛ تُستبدل بمضلعات CAP الدقيقة متى أرفقتها الرسالة. */
  var JORDAN=[
    [33.374,35.572],[33.25,35.705],[33.11,35.82],[32.98,35.87],[32.72,35.9],
    [32.55,36.05],[32.38,36.18],[32.25,36.42],[32.08,36.62],[31.95,36.82],
    [31.85,37.05],[31.7,37.22],[31.55,37.45],[31.4,37.7],[31.25,37.92],
    [31.1,38.12],[30.85,38.3],[30.55,38.5],[30.25,38.65],[29.95,38.8],
    [29.65,38.9],[29.4,38.95],[29.185,38.9],[29.185,36.95],[29.45,36.6],
    [29.57,36],[29.5,35.7],[29.45,35.57],[29.55,35.33],[29.78,35.18],
    [30.05,35.1],[30.42,35.15],[30.8,35.2],[31.18,35.26],[31.52,35.3],
    [31.88,35.35],[32.22,35.4],[32.58,35.45],[32.94,35.5],[33.25,35.55],
    [33.374,35.572]
  ];
  function style(){
    if(document.getElementById('jmd-cap-map-style'))return;
    var s=document.createElement('style');s.id='jmd-cap-map-style';
    s.textContent='#jmdCapWarningPanel{direction:rtl;min-width:0}'+
      '#jmdCapWarningMap{height:clamp(310px,55vw,540px);min-height:290px;border:1px solid #29445d;border-radius:14px;overflow:hidden;background:#dce8ef;z-index:1}'+
      '#jmdCapWarningPanel .jmd-cap-legend{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}'+
      '#jmdCapWarningPanel .jmd-cap-legend span{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border-radius:9px;background:rgba(125,145,165,.12);font-size:.78rem;font-weight:800}'+
      '#jmdCapWarningPanel .jmd-cap-swatch{width:13px;height:13px;border-radius:4px;display:inline-block}'+
      '#jmdCapWarningPanel .jmd-cap-toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}'+
      '#jmdCapWarningPanel .jmd-cap-toolbar button{border:0;border-radius:9px;padding:8px 12px;background:#0e7490;color:#fff;font:inherit;font-weight:800;cursor:pointer}'+
      '#jmdCapWarningPanel .jmd-cap-item{border:1px solid #d5e2ec;border-right:5px solid var(--cap-color,#64748b);border-radius:12px;padding:11px;margin:9px 0;background:#f7fafc;color:#17324b}'+
      '#jmdCapWarningPanel .jmd-cap-item h3{font-size:.96rem;margin:0 0 5px;color:#17324b}'+
      '#jmdCapWarningPanel .jmd-cap-item p{margin:4px 0;color:#40596e;line-height:1.7}'+
      '#jmdCapWarningPanel .jmd-cap-meta{font-size:.75rem;color:#526a7e;margin-top:7px;display:flex;flex-wrap:wrap;gap:6px 12px}'+
      '#jmdCapWarningPanel .jmd-cap-meta a{color:#087eaa;text-decoration:underline;font-weight:800}'+
      '#jmdCapWarningPanel .jmd-cap-source{font-size:.76rem;color:#c1d2e3;line-height:1.7;margin-top:10px}'+
      '#jmdCapWarningPanel .jmd-cap-empty{padding:12px;border-radius:10px;background:rgba(100,116,139,.1);font-weight:700}'+
      '@media(max-width:600px){#jmdCapWarningMap{height:340px;min-height:300px}#jmdCapWarningPanel .jmd-cap-legend{gap:5px}#jmdCapWarningPanel .jmd-cap-legend span{font-size:.72rem;padding:5px 7px}}'+
      'html[data-theme=dark] #jmdCapWarningPanel .jmd-cap-item{background:#10243a;color:#edf6ff;border-color:#29445d}'+
      'html[data-theme=dark] #jmdCapWarningPanel .jmd-cap-item h3{color:#fff}'+
      'html[data-theme=dark] #jmdCapWarningPanel .jmd-cap-item p,html[data-theme=dark] #jmdCapWarningPanel .jmd-cap-meta{color:#c2d2e2}';
    document.head.appendChild(s);
  }
  function loadLeaflet(done){
    if(!document.querySelector('link[href*="leaflet.css"]')){
      var l=document.createElement('link');l.rel='stylesheet';
      l.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(l);
    }
    if(window.L){done();return;}
    /* The radar widget on this page may already be loading Leaflet.
       Poll for the global instead of attaching a load listener too late. */
    var existing=document.querySelector('script[src*="leaflet.js"]');
    if(!existing){
      var sc=document.createElement('script');
      sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      sc.async=true;document.head.appendChild(sc);
    }
    var attempts=0,wait=setInterval(function(){
      attempts++;
      if(window.L){clearInterval(wait);done();return;}
      if(attempts>=150){
        clearInterval(wait);
        statusEl.textContent='تعذر تحميل مكتبة الخريطة. تحقق من اتصال الإنترنت أو أعد تحميل الصفحة.';
      }
    },100);
  }
  function initMap(){
    if(map||!window.L)return;
    map=L.map(mapEl,{scrollWheelZoom:false}).setView([31.25,36.3],7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:12,attribution:'© OpenStreetMap'}).addTo(map);
    layerGroup=L.layerGroup().addTo(map);
    L.polygon(JORDAN,{color:'#64748b',weight:2,fillColor:'#94a3b8',fillOpacity:.04,dashArray:'5 5'}).bindTooltip('حدود الأردن التقريبية').addTo(layerGroup);
    setTimeout(function(){map.invalidateSize();},250);
  }
  function local(node,name){
    var all=node?node.getElementsByTagName('*'):[];
    for(var i=0;i<all.length;i++)if(all[i].localName===name)return all[i];
    return null;
  }
  function val(node,name){var n=local(node,name);return n?(n.textContent||'').trim():'';}
  function first(node,names){for(var i=0;i<names.length;i++){var v=val(node,names[i]);if(v)return v;}return '';}
  function parseDate(v){var n=Date.parse(v||'');return isNaN(n)?0:n;}
  function parseCap(xmlText,item){
    var doc=new DOMParser().parseFromString(xmlText,'application/xml');
    if(doc.querySelector('parsererror'))return null;
    var root=doc.documentElement,info=local(root,'info')||root,areas=Array.prototype.slice.call(info.getElementsByTagName('*')).filter(function(n){return n.localName==='area';});
    var polygons=[],circles=[],areaNames=[];
    areas.forEach(function(a){
      var d=val(a,'areaDesc');if(d)areaNames.push(d);
      Array.prototype.forEach.call(a.getElementsByTagName('*'),function(n){
        if(n.localName==='polygon'){
          var pts=(n.textContent||'').trim().split(/\s+/).map(function(pair){var xy=pair.split(',');return xy.length>=2?[+xy[0],+xy[1]]:null;}).filter(function(p){return p&&isFinite(p[0])&&isFinite(p[1]);});
          if(pts.length>=3)polygons.push(pts);
        }
        if(n.localName==='circle'){
          var v=(n.textContent||'').trim().split(/\s+/),xy=(v[0]||'').split(',');
          if(xy.length===2&&isFinite(+xy[0])&&isFinite(+xy[1])&&isFinite(+v[1]))circles.push({center:[+xy[0],+xy[1]],radius:+v[1]*1000});
        }
      });
    });
    var sent=val(root,'sent'),effective=first(info,['effective','onset'])||sent,expires=val(info,'expires')||val(root,'expires');
    var headline=first(info,['headline','event'])||val(item,'title')||'تحذير جوي رسمي';
    var desc=val(info,'description')||val(item,'description');
    var instruction=val(info,'instruction'),severity=val(info,'severity')||'Unknown';
    var link=val(item,'link');
    var id=val(root,'identifier')||val(item,'guid')||headline+sent;
    var explicitJordan=areaNames.some(function(x){return /الأردن|المملكة الأردنية|Jordan/i.test(x);});
    return {id:id,headline:headline,event:val(info,'event')||headline,description:desc,instruction:instruction,
      severity:severity,sent:sent,effective:effective,expires:expires,areas:areaNames,
      polygons:polygons,circles:circles,link:link,explicitJordan:explicitJordan,hasArea:areas.length>0};
  }
  function parseRssGeometry(item,a){
    if(a.polygons.length||a.circles.length)return;
    var all=item.getElementsByTagName('*');
    for(var i=0;i<all.length;i++){
      var n=all[i],name=n.localName||'';
      if(name==='polygon'||name==='georss:polygon'){
        var pts=(n.textContent||'').trim().split(/\s+/).map(function(pair){var xy=pair.split(',');return xy.length>=2?[+xy[0],+xy[1]]:null;}).filter(function(p){return p&&isFinite(p[0])&&isFinite(p[1]);});
        if(pts.length>=3)a.polygons.push(pts);
      }
      if(name==='box'){
        var q=(n.textContent||'').trim().split(/\s+/).map(Number);
        if(q.length===4&&q.every(isFinite))a.polygons.push([[q[0],q[1]],[q[0],q[3]],[q[2],q[3]],[q[2],q[1]]]);
      }
    }
  }
  async function fetchFeed(){
    var res=await fetch(FEED,{cache:'no-store',mode:'cors'});
    if(!res.ok)throw new Error('HTTP '+res.status);
    var xml=await res.text(),doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw new Error('RSS XML parse error');
    var items=Array.prototype.slice.call(doc.getElementsByTagName('item')),alerts=[];
    for(var i=0;i<items.length;i++){
      var item=items[i],embedded='',alertNode=local(item,'alert');
      if(alertNode)embedded=new XMLSerializer().serializeToString(alertNode);
      var content=first(item,['encoded']);
      if(!embedded&&content&&/<(?:\w+:)?alert[\s>]/i.test(content))embedded=content;
      var link=val(item,'link');
      if(!embedded&&link&&/(\.xml|cap)(?:$|[?#])/i.test(link)){
        try{var rr=await fetch(link,{cache:'no-store',mode:'cors'});if(rr.ok)embedded=await rr.text();}catch(e){}
      }
      var a=embedded?parseCap(embedded,item):null;
      if(!a){
        a={id:val(item,'guid')||link||('rss-'+i),headline:val(item,'title')||'تحذير جوي رسمي',
          event:val(item,'title')||'تحذير جوي رسمي',description:val(item,'description'),instruction:'',
          severity:'Unknown',sent:val(item,'pubDate'),effective:val(item,'pubDate'),expires:'',
          areas:[],polygons:[],circles:[],link:link,explicitJordan:/الأردن|المملكة الأردنية|Jordan/i.test((val(item,'title')+' '+val(item,'description'))),
          hasArea:false};
      }
      parseRssGeometry(item,a);
      var exp=parseDate(a.expires),eff=parseDate(a.effective)||parseDate(a.sent);
      if(exp&&exp<=Date.now())continue;
      if(!exp&&eff&&Date.now()-eff>36*36e5)continue;
      alerts.push(a);
    }
    return alerts;
  }
  function level(a){return LEVELS[a.severity]||LEVELS.Unknown;}
  function areaLabel(a){return a.areas&&a.areas.length?a.areas.join('، '):(a.explicitJordan?'الأردن – تحذير عام':'النطاق الجغرافي غير محدد في الرسالة');}
  function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function popup(a){
    var c=level(a);
    return '<div dir="rtl" style="min-width:190px;font-family:Tajawal,Arial;line-height:1.7;color:#172b3a"><b style="color:'+c.color+'">'+esc(a.headline)+'</b><br><b>الخطورة:</b> '+esc(c.label)+'<br><b>النطاق:</b> '+esc(areaLabel(a))+'<br><b>الجهة:</b> دائرة الأرصاد الجوية الأردنية</div>';
  }
  function draw(alerts){
    if(!map||!layerGroup)return;
    layerGroup.clearLayers();
    L.polygon(JORDAN,{color:'#64748b',weight:2,fillColor:'#94a3b8',fillOpacity:.04,dashArray:'5 5'}).bindTooltip('حدود الأردن التقريبية').addTo(layerGroup);
    alerts.forEach(function(a){
      var c=level(a),plotted=false;
      a.polygons.forEach(function(p){plotted=true;L.polygon(p,{color:c.color,weight:3,fillColor:c.color,fillOpacity:.34}).bindPopup(popup(a)).addTo(layerGroup);});
      a.circles.forEach(function(x){plotted=true;L.circle(x.center,{radius:x.radius,color:c.color,weight:3,fillColor:c.color,fillOpacity:.3}).bindPopup(popup(a)).addTo(layerGroup);});
      if(!plotted&&a.explicitJordan)L.polygon(JORDAN,{color:c.color,weight:3,fillColor:c.color,fillOpacity:.28}).bindPopup(popup(a)).addTo(layerGroup);
    });
    map.fitBounds(L.latLngBounds(JORDAN),{padding:[10,10],maxZoom:7});
  }
  function render(alerts){
    listEl.textContent='';
    if(!alerts.length){var e=document.createElement('div');e.className='jmd-cap-empty';e.textContent='لا توجد تحذيرات جوية سارية في آخر قراءة للقناة الرسمية.';listEl.appendChild(e);return;}
    alerts.forEach(function(a){
      var c=level(a),card=document.createElement('article');card.className='jmd-cap-item';card.style.setProperty('--cap-color',c.color);
      var h=document.createElement('h3');h.textContent=a.headline;card.appendChild(h);
      var p=document.createElement('p');p.textContent=a.description||a.event;card.appendChild(p);
      if(a.instruction){var ins=document.createElement('p');ins.textContent='التعليمات: '+a.instruction;card.appendChild(ins);}
      var meta=document.createElement('div');meta.className='jmd-cap-meta';
      [ 'مستوى الخطورة: '+c.label, 'النطاق: '+areaLabel(a) ].forEach(function(t){var x=document.createElement('span');x.textContent=t;meta.appendChild(x);});
      var dt=parseDate(a.effective)||parseDate(a.sent);if(dt){var d=document.createElement('span');d.textContent='الإصدار: '+new Date(dt).toLocaleString('ar-JO',{timeZone:'Asia/Amman'});meta.appendChild(d);}
      var ex=parseDate(a.expires);if(ex){var x=document.createElement('span');x.textContent='الانتهاء: '+new Date(ex).toLocaleString('ar-JO',{timeZone:'Asia/Amman'});meta.appendChild(x);}
      if(a.link&&/^https:\/\//i.test(a.link)){var l=document.createElement('a');l.href=a.link;l.target='_blank';l.rel='noopener noreferrer';l.textContent='الرسالة الأصلية';meta.appendChild(l);}
      card.appendChild(meta);listEl.appendChild(card);
    });
  }
  async function refresh(){
    refreshBtn.disabled=true;statusEl.textContent='جارٍ الاتصال بقناة التحذيرات الرسمية للأرصاد الأردنية…';
    try{
      var alerts=await fetchFeed();render(alerts);draw(alerts);
      var unknownArea=alerts.some(function(a){return !a.polygons.length&&!a.circles.length&&!a.explicitJordan;});
      statusEl.textContent=alerts.length?'التحذيرات السارية: '+alerts.length+(unknownArea?' — يوجد تحذير لم يرد نطاقه الجغرافي بدقة.':''):'لا توجد تحذيرات جوية سارية بحسب آخر قراءة للقناة الرسمية.';
      updatedEl.textContent=new Date().toLocaleString('ar-JO',{timeZone:'Asia/Amman'});
      if(window.PetraWarningBoxes)window.PetraWarningBoxes.report('jmd',alerts.length?'active':'clear');
      if(window.PetraWeatherNotifications)alerts.forEach(function(a){window.PetraWeatherNotifications.officialAlert(a.headline,a.description||a.event);});
    }catch(e){
      console.error('[JMD CAP warnings]',e);
      statusEl.textContent='تعذر جلب القناة الرسمية الآن. ستتم إعادة المحاولة تلقائياً؛ تحقق من رابط المصدر أدناه.';
      if(window.PetraWarningBoxes)window.PetraWarningBoxes.report('jmd','unknown');
    }finally{refreshBtn.disabled=false;}
  }
  style();loadLeaflet(function(){initMap();refresh();});
  refreshBtn.addEventListener('click',refresh);
  window.setInterval(refresh,REFRESH_MS);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh();});
})();