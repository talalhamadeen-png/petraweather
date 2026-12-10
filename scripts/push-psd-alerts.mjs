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
    ttl:6*60*60,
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
  const feed=readJson(dataPath,null);
  if(!feed||feed.ok!==true||!Array.isArray(feed.items))throw new Error('PSD feed is missing or marked unsuccessful.');
  const updated=Date.parse(feed.updatedAt||'');
  if(!Number.isFinite(updated)||Date.now()-updated>MAX_FEED_AGE)throw new Error('PSD feed is stale; refusing to send old data as a new alert.');
  const state=readJson(statePath,{initialized:false,seen:[]});
  const items=feed.items.filter(x=>x&&x.title&&x.url&&Number.isFinite(Date.parse(x.publishedAt||'')))
    .sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt));
  if(!state.initialized){
    state.initialized=true;
    state.seen=items.map(keyOf);
    state.initializedAt=new Date().toISOString();
    saveState(state);
    console.log('Initialized PSD push state without sending historical alerts:',items.length);
    return;
  }
  const seen=new Set(Array.isArray(state.seen)?state.seen:[]);
  const fresh=items.filter(x=>!seen.has(keyOf(x))&&Date.now()-Date.parse(x.publishedAt)<=7*86400000);
  if(!fresh.length){state.lastCheckedAt=new Date().toISOString();saveState(state);console.log('No new official PSD alerts.');return;}
  if(!APP_ID||!API_KEY)throw new Error('Missing ONESIGNAL_APP_ID or ONESIGNAL_REST_API_KEY repository secrets.');
  for(const item of fresh){
    const key=keyOf(item);
    await send(item);
    seen.add(key);
    state.seen=Array.from(seen).slice(-500);
    state.lastSentAt=new Date().toISOString();
    saveState(state);
  }
  state.lastCheckedAt=new Date().toISOString();
  saveState(state);
  console.log('New official PSD alerts processed:',fresh.length);
}
main().catch(error=>{console.error(error);process.exit(1)});
