// Official Jordan PSD weather and road-safety feed collector.
// Runs in GitHub Actions; the static site reads the generated JSON file.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const outPath=path.join(root,'data','psd-alerts.json');
const statePath=path.join(root,'data','psd-state.json');
const PAGES=(process.env.PSD_URLS||[
 'https://psd.gov.jo/ar-jo/',
 'https://www.psd.gov.jo/ar-jo/',
 'https://org.petra.gov.jo/Include/ListNews.jsp?lang=ar&name=local_news',
 'https://petra.gov.jo/ar/news/'
].join('|')).split('|');

const KEYWORDS=/(الطقس|حالة جوية|أحوال جوية|الأحوال الجوية|منخفض جوي|كتلة هوائية|ثلوج|ثلج|صقيع|أمطار|مطر|سيول|سيل|ضباب|غبار|أتربة|رياح|عاصفة|رعدية|انزلاق|تحذير|تحذيرات|الحيطة والحذر|الطرق|الطريق|طريق|إغلاق|اغلاق|فتح الطريق|حركة السير|الحركة المرورية|تحويلات|الدوريات الخارجية|إدارة السير|الصحراوي|المتجمد|انعدام الرؤية|تدني الرؤية)/i;
const AR='٠١٢٣٤٥٦٧٨٩';
const latin=s=>String(s).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const decode=s=>String(s).replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n));
const strip=s=>decode(String(s).replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();

function parseDate(txt){
 const t=latin(txt);
 let m=t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2}))?/),y,mo,d,h=12,mi=0,hasTime=false;
 if(m){y=+m[1];mo=+m[2];d=+m[3];if(m[4]){h=+m[4];mi=+m[5];hasTime=true}}
 else{m=t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);if(!m)return null;d=+m[1];mo=+m[2];y=+m[3];if(m[4]){h=+m[4];mi=+m[5];hasTime=true}}
 if(mo<1||mo>12||d<1||d>31||y<2020)return null;
 const iso=y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')+'T'+String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0')+':00+03:00';
 if(hasTime){const period=t.match(/(?:\\s|^)(م|ص|PM|AM)\\s*$/i);if(period){const pm=/^(م|PM)$/i.test(period[1]);if(pm&&h<12)h+=12;if(!pm&&h===12)h=0;}}
 const finalIso=y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')+'T'+String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0')+':00+03:00';
 const ms=Date.parse(finalIso);
 return Number.isFinite(ms)?{ms,hasTime,label:new Date(ms).toLocaleString('ar-JO',{timeZone:'Asia/Amman',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})}:null;
}
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{
  'user-agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36 PetraWeatherBot/2.0',
  'accept-language':'ar-JO,ar;q=0.9,en;q=0.7',
  'accept':'text/html,application/xhtml+xml,application/rss+xml,application/xml;q=0.9,*/*;q=0.8'
 }});
 if(!r.ok)throw new Error('HTTP '+r.status+' '+url);
 return await r.text();
}
function extract(html,base){
 const out=[],re=/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
 while((m=re.exec(html))){
  const href=m[1];if(/^(#|javascript:|mailto:|tel:)/i.test(href))continue;
  const title=strip(m[2]);if(title.length<14||title.length>400)continue;
  let url;try{url=new URL(decode(href),base).href}catch{continue}
  if(!/(psd\.gov\.jo|petra\.gov\.jo)/i.test(new URL(url).hostname))continue;
  const end=m.index+m[0].length;
  let after=html.slice(end,end+2200);const nx=after.search(/<a\b[^>]*href/i);if(nx>60)after=after.slice(0,nx);
  const before=html.slice(Math.max(0,m.index-1200),m.index);
  out.push({title,url,date:parseDate(strip(after))||parseDate(strip(before))});
 }
 return out;
}

const GN_QUERIES=[
 '"مديرية الأمن العام" (أمطار OR سيول OR ثلوج OR ضباب OR الطرق)',
 'site:petra.gov.jo "الأمن العام" (الطقس OR الطرق OR سيول)',
 'site:psd.gov.jo/ar-jo "الأمن العام" (طقس OR أمطار OR سيول OR ثلوج OR ضباب OR صقيع)',
 '"مديرية الأمن العام" الأردن (حالة الطرق OR إغلاقات الطرق OR تحويلات مرورية)',
 'site:psd.gov.jo "الأمن العام" (أمطار OR سيول OR ضباب OR ثلوج OR الطرق)',
 'site:org.petra.gov.jo/Include/InnerPage.jsp "مديرية الأمن العام" (الأحوال الجوية OR أمطار OR سيول OR الطرق)'
];
const GN_DOMAINS=['psd.gov.jo','petra.gov.jo','org.petra.gov.jo','pt1.petra.gov.jo'];
const tagx=(x,n)=>{const m=x.match(new RegExp('<'+n+'\\b[^>]*>([\\s\\S]*?)</'+n+'>','i'));return m?decode(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')):''};
async function fromNews(debug){
 const jobs=GN_QUERIES.map(async q=>{
  const xml=await get('https://news.google.com/rss/search?q='+encodeURIComponent(q)+'&hl=ar&gl=JO&ceid=JO:ar');
  const out=[],re=/<item>([\s\S]*?)<\/item>/gi;let m;
  while((m=re.exec(xml))){
   const x=m[1];let title=tagx(x,'title'),link=tagx(x,'link');
   const pub=Date.parse(tagx(x,'pubDate')),src=tagx(x,'source');
   const su=(x.match(/<source\b[^>]*url=["']([^"']*)["']/i)||[])[1]||'';
   let host='';try{host=new URL(su).hostname.replace(/^www\./,'')}catch{}
   if(src&&title.endsWith(' - '+src))title=title.slice(0,-(src.length+3)).trim();
   if(!title||!link||!Number.isFinite(pub)||!GN_DOMAINS.some(d=>host===d||host.endsWith('.'+d)))continue;
   if(!/(الأمن العام|الأمن|المرور|الدفاع المدني)/.test(title)||!KEYWORDS.test(title))continue;
   out.push({title,url:link,source:src||host,date:{ms:pub,label:new Date(pub).toLocaleString('ar-JO',{timeZone:'Asia/Amman',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})}});
  }
  return {q,items:out};
 });
 const settled=await Promise.allSettled(jobs),all=[];
 settled.forEach((r,i)=>{
  if(r.status==='fulfilled'){debug.pages.push({url:'Google News RSS: '+r.value.q,fetched:true,items:r.value.items.length});all.push(...r.value.items)}
  else debug.errors.push('RSS '+GN_QUERIES[i]+': '+String(r.reason?.message||r.reason));
 });
 return all;
}
async function main(){
 let state={};try{state=JSON.parse(fs.readFileSync(statePath,'utf8'))}catch{}
 const firstRun=!state.seen;state.seen=state.seen||{};
 const debug={pages:[],anchors:0,matched:0,errors:[]};let all=[];
 const pageJobs=PAGES.map(async p=>{const html=await get(p);return {p,found:extract(html,p),bytes:html.length}});
 const pageResults=await Promise.allSettled(pageJobs);
 pageResults.forEach((r,i)=>{
  if(r.status==='fulfilled'){debug.pages.push({url:r.value.p,bytes:r.value.bytes,anchors:r.value.found.length});all.push(...r.value.found)}
  else{debug.errors.push(String(r.reason?.message||r.reason));console.warn('source failed',PAGES[i],String(r.reason?.message||r.reason))}
 });
 all=all.concat(await fromNews(debug));
 debug.anchors=all.length;
 const now=Date.now(),seen=new Set(),items=[];
 for(const it of all){
  const title=it.title.replace(/\s+/g,' ').trim();
  const key=title.toLocaleLowerCase('ar');
  if(seen.has(it.url)||seen.has(key))continue;seen.add(it.url);seen.add(key);
  if(!KEYWORDS.test(title))continue;
  debug.matched++;
  const old=state.seen[it.url];
  const published=it.date?.ms||old||0;
  if(!published||published>now+5*60e3||now-published>72*36e5)continue;
  state.seen[it.url]=published;
  const summary='';
  items.push({title,url:it.url,summary,source:it.source||'مديرية الأمن العام',date:it.date?.label||new Date(published).toLocaleString('ar-JO',{timeZone:'Asia/Amman'}),publishedAt:new Date(published).toISOString()});
 }
 items.sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
 for(const k of Object.keys(state.seen)){if(now-state.seen[k]>14*864e5)delete state.seen[k]}
 // Keep the last known-good alerts if a refresh returns zero items.
 let previous=null;
 try{previous=JSON.parse(fs.readFileSync(outPath,'utf8'))}catch{}
 const previousFresh=Array.isArray(previous?.items)&&previous.items.length>0&&
   previous.items.some(x=>Number.isFinite(Date.parse(x.publishedAt))&&now-Date.parse(x.publishedAt)<=72*36e5);
 if(items.length===0&&previousFresh){
   const retained=previous.items.filter(x=>Number.isFinite(Date.parse(x.publishedAt))&&now-Date.parse(x.publishedAt)<=72*36e5);
   if(retained.length){
     console.warn('Empty refresh result; preserving last known-good PSD alerts.');
     items.push(...retained);
     debug.preservedPreviousItems=retained.length;
   }
 }
 const successfulSources=debug.pages.filter(p=>p.bytes||p.fetched===true).length;
 if(!successfulSources){console.error('All official/news sources failed; preserving last good JSON.');process.exit(1)}
 const out={updatedAt:new Date().toISOString(),ok:true,source:'مديرية الأمن العام الأردنية / وكالة الأنباء الأردنية',windowHours:72,items:items.slice(0,20),debug};
 fs.mkdirSync(path.dirname(outPath),{recursive:true});
 fs.writeFileSync(outPath,JSON.stringify(out,null,1));
 fs.writeFileSync(statePath,JSON.stringify(state));
 console.log(JSON.stringify({successfulSources,items:out.items.length,debug},null,2));
}
main().catch(e=>{console.error(e);process.exit(1)});
