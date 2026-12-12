/* Petra Weather ECMWF Center | v1.0
 * Regional point-grid analysis powered by Open-Meteo's ECMWF IFS forecast.
 * This is model guidance, not an official warning product.
 */
(function () {
  'use strict';
  var root = document.getElementById('petraEcmwfCenter');
  if (!root || root.dataset.initialized === '1') return;
  root.dataset.initialized = '1';
  var points = [
    { name:'وادي موسى', lat:30.3225, lon:35.4733 },
    { name:'الطيبة', lat:30.235, lon:35.55 },
    { name:'الراجف', lat:30.18, lon:35.57 },
    { name:'بصيرا', lat:30.73, lon:35.61 },
    { name:'الشوبك', lat:30.52, lon:35.57 },
    { name:'القادسية', lat:30.39, lon:35.54 },
    { name:'المنشية', lat:30.28, lon:35.49 },
    { name:'أم صيحون', lat:30.35, lon:35.45 },
    { name:'دلاغة', lat:30.11, lon:35.45 },
    { name:'وادي عربة', lat:30.15, lon:35.20 }
  ];
  var fields = {
    temperature_2m:{label:'درجة الحرارة',unit:'°م',decimals:1,color:function(v){return ramp(v,-5,35);}},
    precipitation:{label:'الهطول',unit:'ملم/ساعة',decimals:1,color:function(v){return ramp(v,0,8);}},
    snowfall:{label:'تساقط الثلوج',unit:'سم/ساعة',decimals:1,color:function(v){return ramp(v,0,3);}},
    wind_speed_10m:{label:'سرعة الرياح',unit:'كم/س',decimals:0,color:function(v){return ramp(v,0,80);}},
    precipitation_probability:{label:'احتمال الهطول',unit:'%',decimals:0,color:function(v){return ramp(v,0,100);}},
    cloud_cover:{label:'الغطاء السحابي',unit:'%',decimals:0,color:function(v){return ramp(v,0,100);}}
  };
  var map, markers=[], rows=[], times=[], currentHour=0, busy=false;
  var mapNode=document.getElementById('petraEcmwfMap');
  var statusNode=document.getElementById('petraEcmwfStatus');
  var metricNode=document.getElementById('petraEcmwfMetric');
  var hourNode=document.getElementById('petraEcmwfHour');
  var hourLabel=document.getElementById('petraEcmwfHourLabel');
  var refreshNode=document.getElementById('petraEcmwfRefresh');
  var tableNode=document.getElementById('petraEcmwfTable');
  function ramp(v,min,max){
    var t=Math.max(0,Math.min(1,(Number(v)-min)/(max-min||1)));
    var stops=[[35,181,211],[73,190,126],[247,204,65],[239,119,56],[197,48,74]];
    var p=t*(stops.length-1),i=Math.floor(p),f=p-i,a=stops[i],b=stops[Math.min(i+1,stops.length-1)];
    return 'rgb('+[0,1,2].map(function(k){return Math.round(a[k]+(b[k]-a[k])*f);}).join(',')+')';
  }
  function fmtTime(s){
    return new Date(s).toLocaleString('ar-JO',{timeZone:'Asia/Amman',weekday:'short',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',hour12:true});
  }
  function loadLeaflet(done){
    if(window.L){done();return;}
    if(!document.querySelector('link[data-petra-ecmwf]')){
      var css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.dataset.petraEcmwf='1';document.head.appendChild(css);
    }
    var old=document.querySelector('script[data-petra-ecmwf]');
    if(old){old.addEventListener('load',done,{once:true});return;}
    var script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.dataset.petraEcmwf='1';script.onload=done;
    script.onerror=function(){statusNode.textContent='تعذر تحميل مكتبة الخريطة. تحقق من الاتصال بالإنترنت.';};
    document.head.appendChild(script);
  }
  function initMap(){
    if(map||!window.L)return;
    map=L.map(mapNode,{scrollWheelZoom:false}).setView([30.34,35.48],9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:16,attribution:'© OpenStreetMap'}).addTo(map);
    loadData();setTimeout(function(){map.invalidateSize();},300);
  }
  function endpoint(){
    var lat=points.map(function(p){return p.lat;}).join(','),lon=points.map(function(p){return p.lon;}).join(',');
    return 'https://api.open-meteo.com/v1/forecast?latitude='+encodeURIComponent(lat)+'&longitude='+encodeURIComponent(lon)+
      '&models=ecmwf_ifs&hourly=temperature_2m,precipitation,snowfall,wind_speed_10m,precipitation_probability,cloud_cover&forecast_days=3&timezone=Asia%2FAmman';
  }
  function loadData(){
    if(busy)return;busy=true;refreshNode.disabled=true;statusNode.textContent='جارٍ تحميل توقعات ECMWF IFS للمواقع المختارة حول لواء البترا…';
    fetch(endpoint(),{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();})
    .then(function(data){
      rows=Array.isArray(data)?data:[data];
      if(!rows.length||!rows[0].hourly||!rows[0].hourly.time)throw new Error('بيانات غير مكتملة');
      times=rows[0].hourly.time;hourNode.max=String(Math.min(72,times.length-1));
      currentHour=Math.min(Number(hourNode.value)||0,Number(hourNode.max));hourNode.value=String(currentHour);render();
      statusNode.textContent='تم جلب بيانات ECMWF IFS لـ '+Math.min(rows.length,points.length)+' مواقع. آخر جلب: '+new Date().toLocaleTimeString('ar-JO',{hour:'2-digit',minute:'2-digit'});
    }).catch(function(err){statusNode.textContent='تعذر جلب بيانات النموذج حالياً. '+(err.message||'')+' — حاول التحديث لاحقاً.';})
    .finally(function(){busy=false;refreshNode.disabled=false;});
  }
  function render(){
    if(!map||!rows.length)return;
    markers.forEach(function(m){m.remove();});markers=[];
    var key=metricNode.value,meta=fields[key],values=[];
    rows.forEach(function(row,i){
      var arr=row.hourly&&row.hourly[key],val=arr&&arr[currentHour];
      if(val===null||val===undefined||!isFinite(Number(val)))return;
      val=Number(val);values.push(val);var p=points[i]||{name:'موقع',lat:row.latitude,lon:row.longitude};
      var marker=L.circleMarker([p.lat,p.lon],{radius:10,color:'#17324d',weight:1.5,fillColor:meta.color(val),fillOpacity:0.88}).addTo(map);
      marker.bindPopup('<strong>'+p.name+'</strong><br>'+meta.label+': <b>'+val.toFixed(meta.decimals)+' '+meta.unit+'</b><br>'+fmtTime(times[currentHour]));
      markers.push(marker);
    });
    hourLabel.textContent=times[currentHour]?fmtTime(times[currentHour]):'—';
    var sorted=values.slice().sort(function(a,b){return a-b;}),avg=values.length?values.reduce(function(a,b){return a+b;},0)/values.length:null;
    document.getElementById('petraEcmwfSummary').textContent=avg===null?'لا تتوفر قيم لهذه الساعة.':'متوسط النقاط المعروضة: '+avg.toFixed(meta.decimals)+' '+meta.unit+' | الأدنى: '+sorted[0].toFixed(meta.decimals)+' | الأعلى: '+sorted[sorted.length-1].toFixed(meta.decimals);
    tableNode.innerHTML='';
    points.forEach(function(p,i){
      var row=rows[i],a=row&&row.hourly&&row.hourly[key],v=a&&a[currentHour];if(v===null||v===undefined||!isFinite(Number(v)))return;
      var tr=document.createElement('tr');[p.name,Number(v).toFixed(meta.decimals)+' '+meta.unit].forEach(function(t){var td=document.createElement('td');td.textContent=t;tr.appendChild(td);});tableNode.appendChild(tr);
    });
  }
  metricNode.addEventListener('change',render);
  hourNode.addEventListener('input',function(){currentHour=Number(hourNode.value);render();});
  refreshNode.addEventListener('click',loadData);
  loadLeaflet(initMap);
})();