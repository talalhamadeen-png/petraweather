// Sends newly published official PSD weather / road alerts to subscribed devices.
// Delivery is server-side through OneSignal, so it can reach supported devices while the browser is closed.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const dataPath=path.join(root,'data','psd-alerts.json');
const statePath=path.join(root,'data','last-psd-push.json');
const APP_ID=process.env.ONESIGNAL_APP_ID;
const API_KEY=process.env.ONESIGNAL_REST_API_KEY;
const SITE=process.env.SITE_URL||'https://talalhamadeen-png.github.io/petraweather/';
const MAX_FEED_AGE=8*60*60*1000;

async function logOneSignalAudience(){
  try{
    const r=await fetch('https://api.onesignal.com/apps/'+encodeURIComponent(APP_ID),{
      headers:{authorization:'Key '+API_KEY,accept:'application/json'}
    });
    const raw=await r.text();let app={};try{app=JSON.parse(raw)}catch{}
    if(!r.ok){console.warn('OneSignal audience diagnostic unavailable:',r.status,raw.slice(0,300));return}
    console.log('OneSignal audience diagnostic:',JSON.stringify({
      app_id_matches_website:app.id===APP_ID,
      players:app.players??null,
      messageable_players:app.messageable_players??null,
      site_name:app.name??null,
      chrome_web_origin:app.chrome_web_origin??null,
      chrome_web_default_notification_icon:!!app.chrome_web_default_notification_icon,
      safari_web_id:app.safari_web_id??null,
      web_push_enabled:app.web_push_enabled??null
    }));
  }catch(e){console.warn('OneSignal audience diagnostic failed:',String(e).slice(0,250))}
}
function readJson(file,fallback){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return fallback}}
function keyOf(item){return createHash('sha256').update(String(item.url||'')+'|'+String(item.publishedAt||'')+'|'+String(item.title||'')).digest('hex').slice(0,40)}
function saveState(state){fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n')}
async function send(item){
  const title=String(item.title||'تنبيه جديد من مديرية الأمن العام').slice(0,180);
  const summary=String(item.summary||'').slice(0,700);
  const body=(title+(summary?' — '+summary:'' )).slice(0,900);
  const key=keyOf(item);
  const payload={
    app_id:APP_ID,
    target_channel:'push',
    filters:[{field:'tag',key:'t_psd',relation:'=',value:'1'}],
    headings:{en:'New official public safety alert',ar:'تنبيه جديد من الأمن العام'},
    contents:{en:body,ar:body},
    url:/^https:\/\//i.test(item.url||'')?item.url:SITE,
    web_push_topic:'psd-'+key.slice(0,32),
    ttl:4*60*60,
    data:{type:'official-psd-alert',item_key:key,source:item.source||'Public Security Directorate'}
  };
  const response=await fetch('https://api.onesignal.com/notifications',{
    method:'POST',
    headers:{'content-type':'application/json',authorization:'Key '+API_KEY},
    body:JSON.stringify(payload)
  });
  const raw=await response.text();
  if(!response.ok)throw new Error('OneSignal HTTP '+response.status+': '+raw.slice(0,500));
  let result={};try{result=JSON.parse(raw)}catch{}
  console.log('PSD push accepted',key,'notification',result.id||'accepted; no recipient count returned',result.recipients??'');
}
async function main(){
  if(APP_ID&&API_KEY)await logOneSignalAudience();
  const feed=readJson(dataPath,null);
  if(!feed||feed.ok!==true||!Array.isArray(feed.items))throw new Error('PSD feed is missing or marked unsuccessful.');
  const updated=Date.parse(feed.updatedAt||'');
  if(!Number.isFinite(updated)||Date.now()-updated>MAX_FEED_AGE)throw new Error('PSD feed is stale; refusing to send old data as a new alert.');
  const state=readJson(statePath,{initialized:false,seen:[]});
  const items=feed.items.filter(x=>x&&x.title&&x.url&&Number.isFinite(Date.parse(x.publishedAt||'')))
    .sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
  const firstRun=!state.initialized;
  if(firstRun){
    state.initialized=true;
    state.seen=items.map(keyOf);
    state.initializedAt=new Date().toISOString();
    console.log('Initialized PSD push state without sending historical PSD alerts:',items.length);
  }else{
    const seen=new Set(Array.isArray(state.seen)?state.seen:[]);
    const fresh=items.filter(x=>!seen.has(keyOf(x))&&Date.now()-Date.parse(x.publishedAt)<=4*60*60*1000);
    if(fresh.length&&(!APP_ID||!API_KEY))throw new Error('Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY repository secrets.');
    for(const item of fresh){
      const key=keyOf(item);
      await send(item);
      seen.add(key);
      state.seen=Array.from(seen).slice(-500);
      state.lastSentAt=new Date().toISOString();
      saveState(state);
    }
    console.log('New official PSD alerts processed:',fresh.length);
  }

  // Admin warnings are delivered by the same worker, without a second competing workflow.
  const warnings=readJson(path.join(root,'warnings.json'),{});
  const adminSeen=new Set(Array.isArray(state.adminSeen)?state.adminSeen:[]);
  const active=(Array.isArray(warnings.items)?warnings.items:[]).filter(x=>{
    if(!x||!x.text)return false;
    const at=Date.parse(String(x.at||'')),until=x.until?Date.parse(String(x.until)):Infinity;
    return Number.isFinite(at)&&at<=Date.now()+5*60e3&&Date.now()-at<=48*3600e3&&until>=Date.now();
  });
  for(const item of active){
    if(item.testOnly===true){console.log('Test-only warning handled by Petra Weather Push workflow; skipping duplicate PSD workflow send.');continue;}
    const key=createHash('sha256').update([item.at,item.text,item.url||''].join('|')).digest('hex');
    if(adminSeen.has(key))continue;
    if(!APP_ID||!API_KEY)throw new Error('Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY repository secrets.');
    const title=item.level==='warn'?'تحذير رسمي – فريق طقس البتراء':item.level==='watch'?'تنبيه – فريق طقس البتراء':'إشعار – فريق طقس البتراء';
    const body=String(item.text).slice(0,700);
    const response=await fetch('https://api.onesignal.com/notifications',{
      method:'POST',
      headers:{'content-type':'application/json',authorization:'Key '+API_KEY},
      body:JSON.stringify({
        app_id:APP_ID,target_channel:'push',
        ...(item.audience === 'all'
          ? {included_segments:['Subscribed Users']}
          : {filters:[{field:'tag',key:'t_psd',relation:'=',value:'1'}]}),
        headings:{ar:title,en:title},contents:{ar:body,en:body},
        url:/^https:\/\//i.test(item.url||'')?item.url:SITE,
        web_push_topic:'admin-'+key.slice(0,32),ttl:24*3600,
        data:{type:'petra-admin-warning',item_key:key}
      })
    });
    const raw=await response.text();
    if(!response.ok)throw new Error('OneSignal admin warning HTTP '+response.status+': '+raw.slice(0,400));
    adminSeen.add(key);state.adminSeen=Array.from(adminSeen).slice(-500);
    state.adminLastSentAt=new Date().toISOString();saveState(state);
    let delivery={};
    try{
      const report=await fetch('https://api.onesignal.com/notifications/'+encodeURIComponent((await Promise.resolve(JSON.parse(raw))).id)+'?app_id='+encodeURIComponent(APP_ID),{
        method:'GET',headers:{authorization:'Key '+API_KEY}
      });
      const reportText=await report.text();
      if(report.ok){try{delivery=JSON.parse(reportText)}catch{}}
      else console.log('OneSignal delivery report unavailable:',report.status,reportText.slice(0,250));
    }catch(reportError){console.log('OneSignal delivery report lookup failed:',String(reportError).slice(0,250))}
    console.log('Admin warning push accepted:',key,'notification',JSON.parse(raw).id||'unknown','recipients',delivery.recipients??'not reported','successful',delivery.successful??'not reported','failed',delivery.failed??'not reported','remaining',delivery.remaining??'not reported');
  }
  state.lastCheckedAt=new Date().toISOString();
  saveState(state);
}
main().catch(error=>{console.error(error);process.exit(1)});
