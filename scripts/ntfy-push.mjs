// Petra Weather OneSignal push integration. Uses the existing PetraAlertsCore rules and Open-Meteo inputs.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const SITE=process.env.SITE_URL||'https://talalhamadeen-png.github.io/petraweather/';
const event=process.env.GITHUB_EVENT_NAME||'';
const before=process.env.BEFORE_SHA||'';
const current=process.env.CURRENT_SHA||'';
const statePath=path.join(root,'data','ntfy-state.json'); // preserve existing cooldown history
const state={weather:{},...readJson(statePath,{})};
const require=createRequire(import.meta.url);
globalThis.self=globalThis;
require(path.join(root,'petra-alerts-core.js'));
const core=globalThis.PetraAlertsCore;
if(!core||typeof core.evaluate!=='function')throw new Error('PetraAlertsCore.evaluate is unavailable.');

function readJson(file,fallback){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return fallback}}
function previous(pathname){
  try{if(!before||/^0+$/.test(before))return {};return JSON.parse(execFileSync('git',['show',before+':'+pathname],{encoding:'utf8'}))}
  catch{return {}}
}
async function notify(title,body,priority=3,tags='partly_sunny'){
  await sendOneSignal(title,body);
}
async function sendOneSignal(title,body){
  const appId=process.env.ONESIGNAL_APP_ID;
  const apiKey=process.env.ONESIGNAL_REST_API_KEY;
  if(!appId||!apiKey)throw new Error('OneSignal credentials are missing. Configure ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY.');
  const r=await fetch('https://api.onesignal.com/notifications',{method:'POST',headers:{
    'Authorization':'Key '+apiKey,'Content-Type':'application/json'
  },body:JSON.stringify({
    app_id:appId,
    included_segments:['Subscribed Users'],
    headings:{ar:title,en:'Petra Weather Alert'},
    contents:{ar:String(body).slice(0,3500),en:String(body).slice(0,3500)},
    url:SITE
  })});
  const raw=await r.text();
  let data;try{data=JSON.parse(raw)}catch{data={raw}};
  if(!r.ok)throw new Error('OneSignal HTTP '+r.status+': '+raw.slice(0,500));
  if(data.errors){
    const msg=JSON.stringify(data.errors);
    if(/All included players are not subscribed|No subscribed users|not subscribed/i.test(msg)){
      console.log('OneSignal is configured, but there are currently no subscribed browser devices. Skipping test delivery until a device completes Web Push opt-in.');
      return {skipped:true,reason:'no_subscribed_devices'};
    }
    throw new Error('OneSignal rejected notification: '+msg);
  }
  console.log('OneSignal notification accepted:',JSON.stringify({id:data.id,recipients:data.recipients,errors:data.errors||null}));
  return data;
}
function isFuture(until){return !until||Date.parse(until)>Date.now()}
async function adminChanges(){
  if(event!=='push'||!before||!current||/^0+$/.test(before))return;
  const oldW=previous('warnings.json'),newW=readJson(path.join(root,'warnings.json'),{});
  const oldMap=new Map((oldW.items||[]).map(x=>[String(x.at||x.id||x.text),x]));
  const fresh=(newW.items||[]).filter(x=>x&&String(x.text||'').trim()&&isFuture(x.until)).filter(x=>{
    const old=oldMap.get(String(x.at||x.id||x.text));
    return !old||String(old.text||'')!==String(x.text||'')||String(old.level||'')!==String(x.level||'');
  });
  for(const x of fresh){
    const severe=x.level==='warn';
    await notify(severe?'⚠️ تحذير جوي – فريق طقس البترا':'تنبيه جوي – فريق طقس البترا',x.text,severe?5:4,severe?'warning,cloud_with_rain':'cloud_with_rain');
  }
  const oldB=oldW.bulletin||{},newB=newW.bulletin||{};
  if(String(newB.text||'').trim()&&(String(oldB.text||'')!==String(newB.text||'')||String(oldB.at||'')!==String(newB.at||''))){
    await notify('📰 نشرة جوية جديدة – فريق طقس البترا',newB.text,3,'newspaper');
  }
  const oldR=previous('rainfall.json'),newR=readJson(path.join(root,'rainfall.json'),{});
  const oldDaily=new Map((oldR.manualDaily||[]).map(x=>[String(x.date),x]));
  const daily=(newR.manualDaily||[]).filter(x=>x&&x.date&&Number.isFinite(Number(x.mm))).filter(x=>{
    const o=oldDaily.get(String(x.date));return !o||Number(o.mm)!==Number(x.mm);
  });
  const old24=new Map((oldR.manual24hEntries||[]).map(x=>[String(x.id||x.at),x]));
  const recent=(newR.manual24hEntries||[]).filter(x=>x&&Number.isFinite(Number(x.mm))).filter(x=>{
    const o=old24.get(String(x.id||x.at));return !o||Number(o.mm)!==Number(x.mm)||String(o.note||'')!==String(x.note||'');
  });
  if(daily.length||recent.length){
    const lines=[...daily.map(x=>'قراءة يومية '+x.date+': '+Number(x.mm)+' ملم'),...recent.map(x=>'إضافة آخر 24 ساعة: '+Number(x.mm)+' ملم'+(x.note?' — '+x.note:''))];
    await notify('🌧️ تحديث كميات الأمطار – لواء البترا',lines.join('\n'),3,'rain');
  }
}
const chunk=(a,n)=>a.length?[a.slice(0,n),...chunk(a.slice(n),n)]:[];
async function getJSON(url){
  let last;
  for(let i=0;i<3;i++){try{const r=await fetch(url,{headers:{'user-agent':'PetraWeatherNtfy/1.0'}});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){last=e;await new Promise(r=>setTimeout(r,1000*(i+1)))}}
  throw last;
}
async function forecastChecks(){
  const zones=readJson(path.join(root,'data','zones.json'),[]);
  if(!Array.isArray(zones)||!zones.length)throw new Error('data/zones.json is missing or empty.');
  const now=Date.now();
  for(const part of chunk(zones,40)){
    const lat=part.map(z=>z.lat).join(','),lon=part.map(z=>z.lon).join(',');
    const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+
      '&current=temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m,precipitation'+
      '&hourly=temperature_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,visibility,snowfall,cape'+
      '&forecast_days=3&past_hours=2&timezone=Asia%2FAmman';
    const raw=await getJSON(url),items=Array.isArray(raw)?raw:[raw];
    for(let i=0;i<part.length;i++){
      const zone=part[i],fc=items[i];if(!fc||!fc.hourly)continue;
      let result;try{result=core.evaluate({fc,aq:null},now)}catch(e){console.warn('evaluate failed',zone.name,e.message);continue}
      for(const ev of result.events||[]){
        const key=zone.id+'|'+ev.id,last=Number(state.weather[key]||0);
        if(now-last<6*36e5)continue;
        const severe=['flood','heavyrain','storm','snow'].includes(ev.id);
        await notify(ev.title||'تنبيه جوي – طقس البترا',zone.name+': '+ev.detail+' — '+ev.when,severe?5:4,severe?'warning,cloud_with_rain':'partly_sunny');
        state.weather[key]=now;
      }
    }
  }
}
async function main(){
  if(process.env.SEND_TEST==='true'||(event==='push'&&!state.testSentAt)){
    await notify('اختبار إشعارات طقس البترا','نجح الربط بين GitHub وموقع طقس البترا وتطبيق ntfy على هاتفك. 🌧️',4,'white_check_mark');
    state.testSentAt=Date.now();
  }
  if(event==='push')await adminChanges();
  if(event==='schedule')await forecastChecks();
  fs.mkdirSync(path.dirname(statePath),{recursive:true});
  fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');
  console.log('OneSignal weather push job completed.');
}
main().catch(e=>{console.error(e);process.exit(1)});
