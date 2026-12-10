// Send new official Public Security Directorate and admin-published warnings to subscribed devices.
// Runs in GitHub Actions; credentials stay in repository Actions secrets, never in the browser.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const APP_ID=process.env.ONESIGNAL_APP_ID,KEY=process.env.ONESIGNAL_REST_API_KEY;
const SITE=process.env.SITE_URL||'https://talalhamadeen-png.github.io/petraweather/';
const DRY=process.env.DRY_RUN==='1';
const statePath=path.join(root,'data','official-alerts-state.json');
const now=Date.now(),MAX_AGE=48*3600*1000;
let state={};try{state=JSON.parse(fs.readFileSync(statePath,'utf8'))}catch{}
const read=p=>{try{return JSON.parse(fs.readFileSync(path.join(root,p),'utf8'))}catch{return null}};
const warnings=read('warnings.json')||{},psd=read('data/psd-alerts.json')||{};
const candidates=[];
for(const x of Array.isArray(warnings.items)?warnings.items:[]){
 const at=Date.parse(String(x.at||'')),until=x.until?Date.parse(String(x.until)):Infinity;
 if(!x||!x.text||!Number.isFinite(at)||at>now+5*60e3||now-at>MAX_AGE||until<now)continue;
 const title=x.level==='warn'?'تحذير رسمي – فريق طقس البتراء':x.level==='watch'?'تنبيه – فريق طقس البتراء':'إشعار – فريق طقس البتراء';
 const key='admin:'+crypto.createHash('sha256').update([x.at,x.text,x.url||''].join('|')).digest('hex');
 candidates.push({key,title,body:String(x.text).slice(0,220),url:x.url||SITE,at});
}
for(const x of Array.isArray(psd.items)?psd.items:[]){
 const at=Date.parse(String(x.publishedAt||''));if(!x||!x.title||!Number.isFinite(at)||at>now+5*60e3||now-at>MAX_AGE)continue;
 const key='psd:'+crypto.createHash('sha256').update([x.url||'',x.publishedAt||'',x.title].join('|')).digest('hex');
 candidates.push({key,title:'🚨 تنبيه من مديرية الأمن العام',body:String(x.title).slice(0,220),url:x.url||'https://www.psd.gov.jo/ar-jo/',at});
}
async function send(x){
 const payload={app_id:APP_ID,target_channel:'push',filters:[{field:'tag',key:'t_psd',relation:'=',value:'1'}],
  headings:{ar:x.title,en:x.title},contents:{ar:x.body,en:x.body},url:x.url,
  web_push_topic:x.key.slice(0,64),ttl:24*3600};
 if(DRY){console.log('[dry-run]',x.title,x.body);return true}
 const r=await fetch('https://api.onesignal.com/notifications',{method:'POST',headers:{'content-type':'application/json',authorization:'Key '+KEY},body:JSON.stringify(payload)});
 const txt=await r.text();if(!r.ok){console.error('OneSignal error',r.status,txt);return false}
 let j={};try{j=JSON.parse(txt)}catch{}
 if(!j.id){console.log('No subscribed recipients for',x.key,txt.slice(0,160));return false}
 console.log('Sent',x.key,'recipients',j.recipients??'unknown');return true;
}
async function main(){
 if(!DRY&&(!APP_ID||!KEY)){console.error('Missing ONESIGNAL_APP_ID / ONESIGNAL_REST_API_KEY Actions secrets.');process.exit(1)}
 let sent=0;
 for(const x of candidates.sort((a,b)=>a.at-b.at)){
  if(state[x.key])continue;
  if(await send(x)){state[x.key]=now;sent++}
 }
 for(const k of Object.keys(state))if(now-state[k]>30*864e5)delete state[k];
 fs.mkdirSync(path.dirname(statePath),{recursive:true});
 fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');
 console.log('Official alerts checked:',candidates.length,'sent:',sent);
}
main().catch(e=>{console.error(e);process.exit(1)});
