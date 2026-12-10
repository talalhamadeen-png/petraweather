(function(){
  const mapNode = document.getElementById('openRainForecastMap');
  if (!mapNode || mapNode.dataset.initialized === '1') return;
  mapNode.dataset.initialized = '1';
  const statusNode = document.getElementById('openRainForecastStatus');
  const modeNode = document.getElementById('openRainForecastMode');
  const refreshNode = document.getElementById('openRainForecastRefresh');
  let map, markers = [], forecastRows = [], loaded = false;

  // Approximate Jordan outline used only to keep sample forecast points within Jordan.
  const jordanOutline = [
    [29.18,34.96],[29.36,35.05],[29.55,35.12],[29.78,35.02],[30.05,35.10],
    [30.32,35.20],[30.55,35.36],[30.78,35.50],[31.02,35.58],[31.25,35.60],
    [31.50,35.62],[31.72,35.66],[31.90,35.70],[32.10,35.78],[32.30,35.84],
    [32.50,35.88],[32.72,35.94],[32.95,36.00],[33.10,36.10],[33.35,36.25],
    [33.38,37.00],[33.35,38.00],[33.30,39.00],[32.70,39.25],[31.80,39.20],
    [31.00,39.15],[30.30,39.05],[29.60,38.80],[29.20,38.30],[29.18,36.80]
  ];
  function inside(lat, lon) {
    let hit = false;
    for (let i=0,j=jordanOutline.length-1;i<j;j=i++) {
      const a=jordanOutline[i], b=jordanOutline[j];
      const cross=((a[1]>lon)!==(b[1]>lon)) &&
        (lat < (b[0]-a[0])*(lon-a[1])/(b[1]-a[1]+1e-12)+a[0]);
      if(cross) hit=!hit;
    }
    return hit;
  }
  function makePoints(){
    const pts=[];
    for(let lat=29.35;lat<=33.25;lat+=0.42){
      for(let lon=35.05;lon<=39.0;lon+=0.48){
        const la=Number(lat.toFixed(3)), lo=Number(lon.toFixed(3));
        if(inside(la,lo)) pts.push({lat:la,lon:lo});
      }
    }
    // Add key areas to improve coverage density in the south and highlands.
    [[30.32,35.48],[30.74,35.60],[31.18,35.70],[31.95,35.93],[32.55,35.85],[32.07,36.09],[29.53,35.01],[30.19,36.17],[31.72,36.15]].forEach(([lat,lon])=>{
      if(!pts.some(p=>Math.abs(p.lat-lat)<0.08&&Math.abs(p.lon-lon)<0.08)) pts.push({lat,lon});
    });
    return pts;
  }
  const points=makePoints();
  function color(v){
    if(v < 0.5) return '#b9e7ff';
    if(v < 2) return '#3b9ddd';
    if(v < 5) return '#2365d8';
    if(v < 10) return '#7739b5';
    return '#c32775';
  }
  function getValue(row, mode){
    const rain = row.hourly && row.hourly.precipitation ? row.hourly.precipitation : [];
    if(mode==='total24') return rain.slice(0,24).reduce((sum,v)=>sum+(Number(v)||0),0);
    const index = Number(mode.slice(1));
    return Number(rain[Math.min(index, rain.length-1)] || 0);
  }
  function render(){
    const mode=modeNode.value;
    markers.forEach(m=>m.remove()); markers=[];
    forecastRows.forEach((row,i)=>{
      if(!row || !row.hourly) return;
      const value=getValue(row,mode);
      const marker=L.circleMarker([row.latitude,row.longitude],{
        radius: mode==='total24' ? 10 : 9,
        color: color(value), fillColor: color(value), fillOpacity:0.78,
        weight:1.2, opacity:0.95
      }).addTo(map);
      const label=mode==='total24'?'إجمالي 24 ساعة':'توقع الساعة المحددة';
      marker.bindTooltip('<strong>'+label+'</strong><br>'+value.toFixed(1)+' ملم<br>('+row.latitude.toFixed(2)+', '+row.longitude.toFixed(2)+')');
      markers.push(marker);
    });
    const unit=mode==='total24'?'ملم خلال 24 ساعة':'ملم في الساعة المحددة';
    statusNode.textContent='تم تحميل التوقعات لـ '+forecastRows.length+' نقطة تقريبية داخل الأردن. القيم المعروضة: '+unit+'. آخر تحديث: '+new Date().toLocaleTimeString('ar-JO',{hour:'2-digit',minute:'2-digit'});
  }
  function loadLeaflet(){
    if(window.L){initMap();return;}
    if(!document.querySelector('link[data-open-rain-leaflet]')){
      const css=document.createElement('link'); css.rel='stylesheet'; css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.dataset.openRainLeaflet='1'; document.head.appendChild(css);
    }
    const existing=document.querySelector('script[data-open-rain-leaflet]');
    if(existing){existing.addEventListener('load',initMap,{once:true});return;}
    const script=document.createElement('script'); script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; script.dataset.openRainLeaflet='1'; script.onload=initMap;
    script.onerror=()=>{statusNode.textContent='تعذر تحميل مكتبة الخريطة. افحص الاتصال بالإنترنت أو افتح صفحة الموقع عبر HTTPS.';};
    document.head.appendChild(script);
  }
  function initMap(){
    if(map) return;
    if(!window.L){statusNode.textContent='تعذر تحميل مكتبة الخريطة.';return;}
    map=L.map(mapNode,{scrollWheelZoom:false}).setView([31.25,36.25],7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:18, attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    loadData();
    setTimeout(()=>map.invalidateSize(),250);
  }
  async function loadData(){
    statusNode.textContent='جارٍ جلب توقعات الهطول من Open‑Meteo…';
    refreshNode.disabled=true;
    try{
      const lats=points.map(p=>p.lat).join(',');
      const lons=points.map(p=>p.lon).join(',');
      const url='https://api.open-meteo.com/v1/forecast?latitude='+encodeURIComponent(lats)+'&longitude='+encodeURIComponent(lons)+'&hourly=precipitation&forecast_days=2&timezone=Asia%2FAmman';
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok) throw new Error('HTTP '+response.status);
      const data=await response.json();
      forecastRows=Array.isArray(data)?data:[data];
      if(!forecastRows.length || !forecastRows[0].hourly) throw new Error('No forecast data');
      loaded=true; render();
    }catch(err){
      statusNode.textContent='تعذر تحميل بيانات توقعات الأمطار الآن. جرّب زر تحديث البيانات لاحقًا.';
    }finally{refreshNode.disabled=false;}
  }
  modeNode.addEventListener('change',()=>{if(loaded)render();});
  refreshNode.addEventListener('click',()=>{if(map)loadData();else loadLeaflet();});
  loadLeaflet();
})();
