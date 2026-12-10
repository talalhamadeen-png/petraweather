// Sends newly published Petra Weather admin warnings to all subscribed OneSignal devices.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const warnings=JSON.parse(fs.readFileSync(path.join(root,'warnings.json'),'utf8'));
const statePath=path.join(root,'data','manual-warning-push-state.json');
const APP_ID=process.env.ONESIGNAL_APP_ID,KEY=process.env.ONESIGNAL_REST_API_KEY;
const SITE='https://talalhamadeen-png.github.io/petraweather/';
const state=(()=>{try{return JSON.parse(fs.readFileSync(statePath,'utf8'))}catch(e){return {sent:{}}}})();
state.sent=state.sent||{};
function toMs(v){if(!v)return 0;let s=String(v);if(!/(Z|[+-]\d{2}:?\d{2})$/i.test(s))s+='+03:00';const n=Date.parse(s);return Number.isFinite(n)?n:0}
async function send(item,key){
 const level=item.level==='warn'?'تحذير عاجل':item.level==='watch'?'تنبيه جوي':'معلومة جوية';
 const text=String(item.text||'').replace(/\s+/g,' ').trim().slice(0,380);
 const payload={
  app_id:APP_ID,target_channel:'push',included_segments:['Subscribed Users'],
  headings:{ar:'فريق طقس البتراء · '+level,en:'Petra Weather · '+level},
  contents:{ar:text,en:text},url:item.url||SITE,
  web_push_topic:'admin-'+key.slice(0,24),ttl:6*3600
 };
 const r=await fetch('https://api.onesignal.com/notifications',{method:'POST',headers:{'content-type':'application/json',authorization:'Key '+KEY},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
 const body=await r.text();let data={};try{data=JSON.parse(body)}catch(e){}
 if(!r.ok||!data.id)throw new Error('OneSignal '+r.status+': '+body.slice(0,500));
 console.log('Sent admin warning push',key,'recipients',data.recipients??'unknown');
}
async function main(){
 if(!APP_ID||!KEY)throw new Error('Missing ONESIGNAL_APP_ID / ONESIGNAL_REST_API_KEY GitHub Actions secrets.');
 const now=Date.now(),items=Array.isArray(warnings.items)?warnings.items:[];
 const active=items.filter(x=>x&&x.text&&now-toMs(x.at)<=5*3600000&&(!x.until||toMs(x.until)>now));
 let sent=0;
 for(const item of active){
  const key=createHash('sha256').update([item.level||'info',item.text,item.at||'',item.until||''].join('|')).digest('hex');
  if(state.sent[key])continue;
  await send(item,key);
  state.sent[key]=now;sent++;
 }
 const keys=Object.keys(state.sent).sort((a,b)=>state.sent[b]-state.sent[a]);
 for(const k of keys.slice(100))delete state.sent[k];
 fs.mkdirSync(path.dirname(statePath),{recursive:true});
 fs.writeFileSync(statePath,JSON.stringify(state,null,1)+'\n');
 console.log('Manual warning push complete:',sent,'new notifications');
}
main().catch(e=>{console.error(e);process.exit(1)});