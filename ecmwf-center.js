/* ECMWF Petra continuous weather field v2 */
(function(){
'use strict';
var root=document.getElementById('petraEcmwfCenter');if(!root||root.dataset.initialized==='1')return;root.dataset.initialized='1';
var B={s:12.5,n:42.5,w:22,e:56.5},NY=19,NX=23,G=[],R=[],T=[],H=0,M=null,O=null,busy=false,playTimer=null;
for(var y=0;y<NY;y++)for(var x=0;x<NX;x++)G.push({lat:B.s+(B.n-B.s)*y/(NY-1),lon:B.w+(B.e-B.w)*x/(NX-1)});
var P=G;
var F={precipitation:{label:'الهطول الساعي',unit:'ملم/ساعة',min:0,max:8},accumulation_24:{label:'تراكم 24 ساعة',unit:'ملم',min:0,max:35,h:24},accumulation_48:{label:'تراكم 48 ساعة',unit:'ملم',min:0,max:60,h:48},accumulation_72:{label:'تراكم 72 ساعة',unit:'ملم',min:0,max:85,h:72},precipitation_probability:{label:'احتمال الهطول',unit:'%',min:0,max:100},snowfall:{label:'تساقط الثلوج',unit:'سم/ساعة',min:0,max:3},temperature_2m:{label:'درجة الحرارة',unit:'°م',min:-5,max:35},wind_speed_10m:{label:'سرعة الرياح',unit:'كم/س',min:0,max:80},cloud_cover:{label:'الغطاء السحابي',unit:'%',min:0,max:100}};
var $=function(id){return document.getElementById(id)},mapNode=$('petraEcmwfMap'),metric=$('petraEcmwfMetric'),slider=$('petraEcmwfHour'),timeLabel=$('petraEcmwfHourLabel'),status=$('petraEcmwfStatus'),refresh=$('petraEcmwfRefresh'),summary=$('petraEcmwfSummary'),tbody=$('petraEcmwfTable'),hourly=$('petraEcmwfHourly'),rainSummary=$('petraEcmwfRainSummary');
function time(s){return new Date(s).toLocaleString('ar-JO',{timeZone:'Asia/Amman',weekday:'short',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',hour12:true})}
function val(i,key,h){var meta=F[key],a=R[i]&&R[i].hourly&&(meta.h?R[i].hourly.precipitation:R[i].hourly[key]);if(!a)return null;if(!meta.h)return a[h]==null?null:Number(a[h]);var z=0,ok=false;for(var j=h;j<Math.min(h+meta.h,a.length);j++)if(a[j]!=null){z+=Number(a[j]);ok=true}return ok?z:null}
function weatherColor(v,key){
var stops;
if(key==='precipitation'||key.indexOf('accumulation_')===0)stops=[[0,[0,0,0]],[.08,[45,190,110]],[.22,[20,150,225]],[.42,[20,80,210]],[.62,[255,220,0]],[.8,[255,125,0]],[.93,[225,35,35]],[1,[145,25,150]]];
else if(key==='temperature_2m')stops=[[0,[35,75,190]],[.22,[35,170,220]],[.42,[70,200,140]],[.62,[245,220,75]],[.8,[245,125,45]],[1,[190,35,45]]];
else if(key==='snowfall')stops=[[0,[0,0,0]],[.12,[190,230,255]],[.45,[90,175,245]],[.75,[90,90,220]],[1,[245,245,255]]];
else if(key==='cloud_cover')stops=[[0,[0,0,0]],[.2,[160,175,190]],[.55,[105,120,140]],[1,[35,45,65]]];
else if(key==='wind_speed_10m')stops=[[0,[0,0,0]],[.2,[70,210,180]],[.45,[30,160,210]],[.7,[70,90,210]],[1,[170,65,180]]];
else stops=[[0,[0,0,0]],[.2,[60,190,120]],[.45,[245,220,65]],[.7,[245,125,45]],[1,[205,35,50]]];
var t=Math.max(0,Math.min(1,(v-F[key].min)/(F[key].max-F[key].min||1))),i=0;
while(i<stops.length-2&&t>stops[i+1][0])i++;
var a=stops[i],b=stops[i+1],f=(t-a[0])/(b[0]-a[0]||1);
return a[1].map((q,k)=>Math.round(q+(b[1][k]-q)*f))
}
function url(){return 'https://api.open-meteo.com/v1/forecast?latitude='+P.map(p=>p.lat.toFixed(3)).join(',')+'&longitude='+P.map(p=>p.lon.toFixed(3)).join(',')+'&models=ecmwf_ifs&hourly=precipitation,precipitation_probability,snowfall,temperature_2m,wind_speed_10m,cloud_cover&forecast_days=7&timezone=Asia%2FAmman'}
function init(){if(M||!window.L)return;M=L.map(mapNode,{scrollWheelZoom:false}).setView([32.2,36.5],5);L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager_nolabels/{z}/{x}/{y}{r}.png',{maxZoom:16,attribution:'© OpenStreetMap © CARTO'}).addTo(M);M.fitBounds([[B.s,B.w],[B.n,B.e]]);addMapLabels();load();setTimeout(()=>M.invalidateSize(),300)}
function load(){if(busy)return;busy=true;refresh.disabled=true;status.textContent='جارٍ تحميل شبكة توقعات ECMWF الإقليمية…';fetch(url(),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(d=>{R=Array.isArray(d)?d:[d];if(R.length!==P.length||!R[0].hourly)throw Error('بيانات الشبكة غير مكتملة');T=R[0].hourly.time;slider.max=String(Math.min(72,T.length-73));H=Math.min(+slider.value||0,+slider.max);slider.value=H;render();status.textContent='تم تحميل شبكة توقعات ECMWF IFS ('+(NY*NX)+' نقطة شبكية إقليمية).'}).catch(e=>status.textContent='تعذر تحميل بيانات ECMWF: '+e.message).finally(()=>{busy=false;refresh.disabled=false})}
function raster(key){var meta=F[key],w=520,h=420,c=document.createElement('canvas');c.width=w;c.height=h;var ctx=c.getContext('2d'),im=ctx.createImageData(w,h),v=G.map((_,i)=>val(i,key,H));for(var py=0;py<h;py++)for(var px=0;px<w;px++){var mercN=Math.log(Math.tan(Math.PI/4+B.n*Math.PI/360)),mercS=Math.log(Math.tan(Math.PI/4+B.s*Math.PI/360)),my=mercN-(mercN-mercS)*py/(h-1),lat=(2*Math.atan(Math.exp(my))-Math.PI/2)*180/Math.PI,lon=B.w+(B.e-B.w)*px/(w-1),sum=0,ws=0,exact=null;for(var j=0;j<G.length;j++){if(v[j]==null)continue;var dx=(lon-G[j].lon)*Math.cos(lat*Math.PI/180),dy=lat-G[j].lat,d=dx*dx+dy*dy;if(d<1e-7){exact=v[j];break}var wt=1/Math.pow(d,1.65);sum+=v[j]*wt;ws+=wt}var z=exact==null?(ws?sum/ws:null):exact;if(z==null)continue;var k=(py*w+px)*4,col=weatherColor(z,key),alpha;
if(key==='precipitation'||key.indexOf('accumulation_')===0||key==='snowfall')alpha=z<(key==='snowfall'?.03:.08)?0:Math.round(95+125*Math.min(1,z/(meta.max*.65||1)));
else if(key==='cloud_cover')alpha=Math.round(25+145*Math.min(1,z/100));
else alpha=Math.round(55+150*Math.min(1,Math.max(0,(z-meta.min)/(meta.max-meta.min||1))));
im.data[k]=col[0];im.data[k+1]=col[1];im.data[k+2]=col[2];im.data[k+3]=alpha}ctx.putImageData(im,0,0);return c.toDataURL('image/png')}
function addMapLabels(){var labels=[['مصر',26.5,29.4],['فلسطين',31.7,34.35],['الأردن',31.0,37.0],['السعودية',23.0,44.2],['سوريا',35.0,38.4],['لبنان',34.1,35.2],['البحر المتوسط',35.5,29.8]];labels.forEach(function(a){L.marker([a[1],a[2]],{interactive:false,icon:L.divIcon({className:'ecmwf-country-label',html:'<span>'+a[0]+'</span>',iconSize:null})}).addTo(M)})}
function render(){if(!M||!R.length)return;var key=metric.value,m=F[key],img=raster(key);if(O)O.setUrl(img);else O=L.imageOverlay(img,[[B.s,B.w],[B.n,B.e]],{opacity:.83,interactive:false}).addTo(M);timeLabel.textContent=time(T[H]);var lg=$('petraEcmwfLegend');lg.innerHTML='<span>'+m.min+' '+m.unit+'</span><div class="ecmwf-gradient"></div><span>'+m.max+' '+m.unit+'</span>';var caption=$('petraEcmwfMapCaption');if(caption)caption.textContent=m.label+' · '+time(T[H]);}
metric.addEventListener('change',render);slider.addEventListener('input',()=>{H=+slider.value;render()});refresh.addEventListener('click',load);
var play=$('petraEcmwfPlay');if(play)play.addEventListener('click',function(){if(playTimer){clearInterval(playTimer);playTimer=null;play.textContent='▶ تشغيل التوقعات';return}play.textContent='Ⅱ إيقاف الحركة';playTimer=setInterval(function(){H=(H+1)%(Math.min(72,T.length-73)+1);slider.value=H;render()},850)});
if(window.L)init();else{var css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css);var sc=document.createElement('script');sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';sc.onload=init;sc.onerror=()=>status.textContent='تعذر تحميل مكتبة الخريطة';document.head.appendChild(sc)}
})();