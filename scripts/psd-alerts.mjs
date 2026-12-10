// Petra Weather — official PSD weather / road alerts collector and OneSignal push queue.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const outPath=path.join(root,'data','psd-alerts.json');
const statePath=path.join(root,'data','psd-state.json');
const oldOutPath=outPath;
const APP_ID=process.env.ONESIGNAL_APP_ID;
const REST_KEY=process.env.ONESIGNAL_REST_API_KEY;
const SITE='https://talalhamadeen-png.github.io/petraweather/';
const OFFICIAL_PAGES=[
 'https://www.psd.gov.jo/ar-jo/المحتوى/أرشيف-الأخبار/',
 'https://www.psd.gov.jo/ar-jo/'
];
const YOUTUBE_FEED='https://www.youtube.com/feeds/videos.xml?channel_id=UC8ZAFYtDb0QXMcCf4m1hjvA';
const KEYWORDS=/الطقس|أحوال جوية|الأحوال الجوية|منخفض جوي|كتلة هوائية|ثلوج|ثلج|صقيع|انجماد|أمطار|مطر|سيول|سيل|ضباب|غبار|أتربة|رياح|عاصفة|رعدية|انزلاق|تحذير|الطرق|الطريق|طريق|إغلاق|اغلاق|فتح الطرق|حركة السير|تحويلات|الصحراوي|الظروف الجوية|شتاء آمن|الدلالة والإرشاد|الدفاع المدني/;
const NOW=Date.now();
const AR='٠١٢٣٤٥٦٧٨٩';
const latin=s=>String(s||'').replace(/[٠-٩]/g,d=>AR.indexOf(d));
const decode=s=>String(s||'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n));
const strip=s=>decode(String(s||'').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
function parseDate(txt){
 const t=latin(txt);
 let m=t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T،,]+(\d{1,2}):(\d{2}))?/),y,mo,d,h=12,mi=0;
 if(m){y=+m[1];mo=+m[2];d=+m[3];if(m[4]){h=+m[4];mi=+m[5]}}
 else{m=t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T،,]+(\d{1,2}):(\d{2}))?/);if(!m)return null;d=+m[1];mo=+m[2];y=+m[3];if(m[4]){h=+m[4];mi=+m[5]}}
 if(mo<1||mo>12||d<1||d>31||y<2020||h>23||mi>59)return null;
 const ms=Date.parse(y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')+'T'+String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0')+':00+03:00');
 return Number.isFinite(ms)?ms:null;
}
async function get(url,tries=3){
 let last;
 for(let i=0;i<tries;i++){
  try{
   const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0 (compatible; PetraWeatherPSD/2.0; +https://talalhamadeen-png.github.io/petraweather/)','accept-language':'ar,en;q=0.8','accept':'text/html,application/atom+xml,application/xml;q=0.9,*/*;q=0.8'},signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw new Error('HTTP '+r.status);
   return await r.text();
  }catch(e){last=e;await new Promise(resolve=>setTimeout(resolve,900*(i+1)))}
 }
 throw last;
}
function articleDate(html){
 const patterns=[
  /property=["']article:published_time["'][^>]*content=["']([^"']+)/i,
  /name=["']datePublished["'][^>]*content=["']([^"']+)/i,
  /itemprop=["']datePublished["'][^>]*content=["']([^"']+)/i,
  /<time[^>]*datetime=["']([^"']+)/i,
  /"datePublished"\s*:\s*"([^"]+)/i
 ];
 for(const p of patterns){const m=html.match(p);if(m){const t=Date.parse(decode(m[1]));if(Number.isFinite(t))return t}}
 const d=parseDate(strip(html.slice(0,18000)));return d||null;
}
function extractPsdLinks(html,base){
 const out=[],re=/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))){
  const title=strip(m[2]);if(title.length<12||title.length>300||!KEYWORDS.test(title))continue;
  let url;try{url=new URL(decode(m[1]),base).href}catch(e){continue}
  if(new URL(url).hostname!=='www.psd.gov.jo'&&new URL(url).hostname!=='psd.gov.jo')continue;
  if(/\/المحتوى\/أرشيف-الأخبار\/?(\?|$)/.test(url))continue;
  const around=html.slice(Math.max(0,m.index-260),Math.min(html.length,m.index+m[0].length+520));
  out.push({title,url,summary:strip(around).replace(title,'').slice(0,420),publishedAt:parseDate(strip(around)),source:'psd'});
 }
 return out;
}
function extractYoutube(xml){
 const out=[],re=/<entry>([\s\S]*?)<\/entry>/gi;let m;
 while((m=re.exec(xml))){
  const x=m[1],title=decode((x.match(/<title>([\s\S]*?)<\/title>/i)||[])[1]||'').trim();
  const href=(x.match(/<link\b[^>]*href=["']([^"']+)["']/i)||[])[1]||'';
  const published=(x.match(/<published>([^<]+)<\/published>/i)||[])[1]||'';
  const description=decode((x.match(/<media:description>([\s\S]*?)<\/media:description>/i)||[])[1]||'').replace(/<!\[CDATA\[|\]\]>/g,'').trim();
  const ms=Date.parse(published);
  if(!title||!href||!Number.isFinite(ms)||!KEYWORDS.test(title+' '+description))continue;
  out.push({title,url:href,publishedAt:ms,summary:description.slice(0,420),source:'youtube'});
 }
 return out;
}
async function sendPush(item){
 if(!APP_ID||!REST_KEY)return false;
 const body=(item.title+' '+(item.summary||'')).trim().slice(0,300);
 const topic='psd-'+createHash('sha1').update(item.url).digest('hex').slice(0,20);
 const payload={
  app_id:APP_ID,target_channel:'push',included_segments:['Subscribed Users'],
  headings:{ar:'تنبيه رسمي من مديرية الأمن العام',en:'Official Public Security alert'},
  contents:{ar:body,en:body},url:item.url||SITE,web_push_topic:topic,ttl:86400
 };
 const r=await fetch('https://api.onesignal.com/notifications',{method:'POST',headers:{'content-type':'application/json',authorization:'Key '+REST_KEY},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
 const text=await r.text();let data={};try{data=JSON.parse(text)}catch(e){}
 if(!r.ok||!data.id){console.warn('PSD OneSignal push failed',r.status,text.slice(0,500));return false}
 console.log('PSD push sent',item.title,'recipients',data.recipients??'unknown');return true;
}
async function main(){
 let state={};try{state=JSON.parse(fs.readFileSync(statePath,'utf8'))}catch(e){}
 let previous={};try{previous=JSON.parse(fs.readFileSync(oldOutPath,'utf8'))}catch(e){}
 state.seen=state.seen||{};state.pendingPush=state.pendingPush||{};
 const lastChecked=Number(state.lastCheckedAt)||Date.parse(previous.updatedAt)||0;
 const debug={sources:[],errors:[],officialPageItems:0,youtubeItems:0};
 let all=[];
 for(const page of OFFICIAL_PAGES){
  try{const html=await get(page);const found=extractPsdLinks(html,page);all=all.concat(found);debug.sources.push({name:'PSD website',url:page,count:found.length})}
  catch(e){debug.errors.push('PSD '+page+': '+String(e.message||e))}
 }
 try{const xml=await get(YOUTUBE_FEED);const found=extractYoutube(xml);all=all.concat(found);debug.youtubeItems=found.length;debug.sources.push({name:'Official PSD YouTube',url:YOUTUBE_FEED,count:found.length})}
 catch(e){debug.errors.push('Official PSD YouTube: '+String(e.message||e))}
 debug.officialPageItems=all.length-debug.youtubeItems;
 if(!debug.sources.length){
  console.error('No official PSD source could be fetched. Keeping last successful data.');
  console.error(JSON.stringify(debug));process.exit(1);
 }
 const unique=new Map();
 for(const item of all){
  const key=item.url||item.title;
  const old=unique.get(key);
  if(!old||item.publishedAt>old.publishedAt)unique.set(key,item);
 }
 const items=[];
 for(const item of unique.values()){
  let publishedAt=item.publishedAt;
  if(!publishedAt&&item.source==='psd'){
   try{publishedAt=articleDate(await get(item.url,2))}catch(e){debug.errors.push('Article date '+item.url+': '+String(e.message||e))}
  }
  if(!Number.isFinite(publishedAt)||publishedAt>NOW+5*60*1000||NOW-publishedAt>72*36e5)continue;
  const publishedIso=new Date(publishedAt).toISOString();
  const normalized={title:item.title,url:item.url,summary:item.summary||'',publishedAt:publishedIso,date:new Date(publishedAt).toLocaleString('ar-JO',{timeZone:'Asia/Amman',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}),source:item.source};
  items.push(normalized);
  if(!state.seen[item.url]&&lastChecked&&publishedAt>lastChecked-20*60*1000)state.pendingPush[item.url]=normalized;
  state.seen[item.url]=publishedAt;
 }
 items.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 let sent=0,queued=Object.keys(state.pendingPush).length;
 if(APP_ID&&REST_KEY){
  for(const [url,item] of Object.entries(state.pendingPush).slice(0,8)){
   if(await sendPush(item)){delete state.pendingPush[url];sent++}
  }
 }else if(queued){
  console.warn('OneSignal secrets missing; official PSD notifications remain queued until secrets are configured.');
 }
 for(const key of Object.keys(state.seen)){if(NOW-state.seen[key]>14*864e5)delete state.seen[key]}
 state.lastCheckedAt=NOW;
 const out={updatedAt:new Date(NOW).toISOString(),ok:true,source:'Official Jordan PSD website + official PSD YouTube channel',items:items.slice(0,15),push:{sent,queued:Object.keys(state.pendingPush).length},debug};
 fs.writeFileSync(outPath,JSON.stringify(out,null,1)+'\n');
 fs.writeFileSync(statePath,JSON.stringify(state));
 console.log('PSD source checks:',JSON.stringify(debug),'items:',items.length,'push sent:',sent,'pending:',Object.keys(state.pendingPush).length);
}
main().catch(e=>{console.error(e);process.exit(1)});