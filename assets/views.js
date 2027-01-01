/* Turns incidents.json into page HTML. Used by tools/build-groups.mjs to write the pages, and by assets/app.js when someone filters or searches a list. */
/* Languages. English is written here. For French, assets/fr.js sets globalThis.T before this file is loaded, and T`...` then returns the French text for that English text. */
const FRENCH=!!globalThis.T,T=globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s);
const LOC=FRENCH?'fr-CA':'en-CA',num=n=>n.toLocaleString(LOC);
/* French uses the singular for 0 and 1. */
const one=n=>FRENCH?n<2:n===1;
const COLON=FRENCH?'\u00a0:':':';
const cap=s=>s[0].toUpperCase()+s.slice(1);
/* Sector labels in the data are English. A label without a translation is shown as it is. */
const label=l=>FRENCH?T.label(l):l;
/* Text from incidents.json: the French version ("title_fr" beside "title") when there is one, otherwise the English, marked as English for screen readers. */
export const own=(o,k)=>FRENCH&&o[k+'_fr']||o[k];
export const txt=(o,k)=>FRENCH&&o[k]&&!o[k+'_fr']?`<span lang="en">${esc(o[k])}</span>`:esc(own(o,k));
/* Links inside the site lead to the French pages. Files both languages share keep their address. */
export const local=h=>FRENCH?h.replace(/href="\/(?!fr\/|assets\/|incidents\.json|api\/v1\/|favicon|apple-touch|data\/[\w-]+\.(?:csv|json))/g,'href="/fr/'):h;
const MON=T`Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec`.split(' ');
const MONL=T`January February March April May June July August September October November December`.split(' ');
const PROV_EN={AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'};
export const PROV=Object.fromEntries(Object.entries(PROV_EN).map(([k,n])=>[k,T(n)]));
/* "in Ontario", "in the Northwest Territories" */
const inProv=p=>T(p==='NT'?'in the Northwest Territories':'in '+PROV_EN[p]);
const TAG={accidental:[T`Accidental / improper`,'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300'],affects:[T`Affects Canadians`,'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'],update:[T`Update`,'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'],notice:[T`Gov. notice`,'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300']};
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=u=>/^https:\/\//.test(u||'')?esc(u):'#';
const ic=(n,c='')=>`<span data-icon="${n}" class="${c}" aria-hidden="true"><svg fill="none" stroke="currentColor" stroke-width="1.5"><use href="#${n}"/></svg></span>`;
let D,ALL=[],MONTHS=[];
let mail='canadiancyberincidents@gmail.com';
/* For security problems with the site. Cloudflare forwards it to the address in incidents.json. Also in .well-known/security.txt. */
export const SECURITY='security@canadiancyberincidents.com';
/* Every email subject starts with where on the site it was sent from, e.g. "[FAQ] Correction request". */
export const mailHref=(src='Footer',subj='Contact')=>`mailto:${mail}?subject=${encodeURIComponent('['+src+'] '+subj)}`;
const mailLink=(src,subj)=>`<a class="lnk break-words" href="${esc(mailHref(src,subj))}">${esc(mail)}</a>`;
const fmtDay=d=>{const[,m,dd]=d.split('-').map(Number);return !dd?T`${MON[m-1]}, day unknown`:FRENCH?`${dd===1?'1er':dd} ${MON[m-1]}`:MON[m-1]+' '+dd};
/* When entries were last added, always in Toronto time: {day:'December 24, 2026', time:'18:00 EST'}. Falls back to the plain date. */
export const stamp=d=>{
  const t=new Date(d.last_added||NaN);
  if(isNaN(t)){const[y,m,dd]=d.updated.split('-').map(Number);return{day:FRENCH?`${dd===1?'1er':dd} ${MONL[m-1]} ${y}`:`${MONL[m-1]} ${dd}, ${y}`,time:''}}
  const p=Object.fromEntries(new Intl.DateTimeFormat(LOC,{timeZone:'America/Toronto',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}).formatToParts(t).map(x=>[x.type,x.value]));
  if(FRENCH)return{day:`${p.day==='1'?'1er':p.day}\u00a0${p.month} ${p.year}`,time:`${+p.hour}\u00a0h\u00a0${p.minute}\u00a0${p.timeZoneName}`};
  return{day:`${p.month} ${p.day}, ${p.year}`,time:`${p.hour}:${p.minute} ${p.timeZoneName}`};
};
const isCl=i=>i.status==='claimed';
/* What the totals count: each incident once per organization. Updates, government notices and further reports of a listed incident (same_as) are shown but not counted. */
export const counts=i=>!isCl(i)&&i.status!=='update'&&i.status!=='notice'&&!i.same_as;
/* Incident pages. An entry's key is its date and organization. same_as on an incident, and related on a claim, hold the key of the entry whose page they belong on. */
const keyOf=i=>i.date+' '+i.org;
const isMain=i=>!isCl(i)&&!i.same_as;
let MAIN=new Map(),PARTS=new Map(),CLAIMS=new Map(),SAMEORG=new Map();
const push=(m,k,v)=>m.has(k)?m.get(k).push(v):m.set(k,[v]);
const plain=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
/* The same organization under small differences of spelling, for "Other incidents". */
const orgKey=s=>plain(s).toLowerCase().replace(/\(.*?\)/g,' ').replace(/\b(inc|ltd|corp|canada|holdings)\b/g,' ').replace(/[^a-z0-9]/g,'')||s;
/* The address has the organization and the date, so it stays the same when other entries are added. "id" in incidents.json overrides it. */
export const incidentUrl=i=>`/incident/${i.id||slug(plain(i.org)).slice(0,60).replace(/-[^-]*$/,m=>slug(plain(i.org)).length>60?'':m)+'-'+(i.approx?i.date.slice(0,7):i.date)}/`;
export const mainOf=i=>isMain(i)?i:MAIN.get(isCl(i)?i.related:i.same_as);
function setIncidents(){
  MAIN=new Map();PARTS=new Map();CLAIMS=new Map();SAMEORG=new Map();
  for(const i of ALL){
    if(isCl(i)){if(i.related)push(CLAIMS,i.related,i)}
    else if(i.same_as)push(PARTS,i.same_as,i);
    else{MAIN.set(keyOf(i),i);push(SAMEORG,orgKey(i.org),i)}
  }
}
/* Checked by the build script: every same_as and related must be the key of exactly one entry with its own page. */
export const badLinks=()=>ALL.filter(i=>{const k=isCl(i)?i.related:i.same_as;return k&&ALL.filter(x=>isMain(x)&&keyOf(x)===k).length!==1}).map(keyOf);
/* Sectors. Our incidents and the tracker's claims use different labels, so each page gathers the labels that belong together and every item is on exactly one page.
   [address, name, how it reads after "in", labels]. The tracker files most construction firms under manufacturing, mining under energy, and media and telecom under technology. */
export const SECTORS=[
  ['health',T`Health`,T`health care`,['Health','Healthcare']],
  ['education',T`Education`,T`education`,['Education']],
  ['government',T`Government`,T`government`,['Government','Municipal','Justice','Politics','Government & Defense','Public Sector']],
  ['retail',T`Retail`,T`retail`,['Retail','Retail & E-Commerce','Consumer Services']],
  ['technology',T`Technology, telecom and media`,T`technology, telecom and media`,['Technology','Telecom','Media','Telecommunication','Telecommunications']],
  ['finance',T`Finance and insurance`,T`finance and insurance`,['Finance','Insurance','Financial Services']],
  ['manufacturing',T`Manufacturing and construction`,T`manufacturing and construction`,['Manufacturing','Construction']],
  ['transportation',T`Transportation`,T`transportation`,['Transportation','Transportation/Logistics']],
  ['energy',T`Energy, utilities and mining`,T`energy, utilities and mining`,['Energy','Utilities','Mining','Energy & Utilities']],
  ['professional',T`Professional and legal services`,T`professional and legal services`,['Professional services','Legal','Business Services']],
  ['agriculture',T`Agriculture and food`,T`agriculture and food`,['Agriculture','Agriculture and Food Production']],
  ['hospitality',T`Hospitality`,T`hospitality`,['Hospitality','Hospitality and Tourism']],
  ['community',T`Non-profits and social services`,T`non-profits and social services`,['Non-profit','Social services']],
  ['other',T`Other sectors`,T`other sectors`,['Other','Unknown','Not Found','']]
];
const SECTOR=new Map(SECTORS.flatMap(s=>s[3].map(l=>[l.toLowerCase(),s[0]])));
export const sectorName=k=>SECTORS.find(s=>s[0]===k)[1];
export const sectorOf=l=>SECTOR.get(String(l||'').toLowerCase())||'other';
/* Labels that no page lists yet. They are shown under "Other sectors"; the build script names them. */
export const newSectors=()=>[...new Set(ALL.map(i=>i.sector||''))].filter(l=>!SECTOR.has(l.toLowerCase()));
/* Accidental leaks count as confirmed; their filter narrows that set. */
const inFilter=(i,filter)=>filter==='all'||(filter==='acc'?i.status==='accidental':(filter==='claim')===isCl(i));
/* Search ignores accents, capitals and the kind of apostrophe, and finds entries that have every word, in any order. */
const fold=s=>plain(String(s??'')).toLowerCase().replace(/[\u2018\u2019]/g,"'");
export const words=q=>fold(q).split(/[\s,]+/).filter(Boolean);
const TEXT=new WeakMap();
const textOf=i=>{let t=TEXT.get(i);if(!t)TEXT.set(i,t=fold([i.org,i.title,i.title_fr,i.summary,i.summary_fr,i.sector,FRENCH&&label(i.sector||''),sectorName(sectorOf(i.sector)),i.province,PROV[i.province],PROV_EN[i.province],i.group,mname(i.date.slice(0,7)),...(i.facts?[...dataText(i.facts),ATTACK[i.facts.attack]]:[])].join(' ')));return t};
const pass=(i,{filter,q})=>inFilter(i,filter)&&(!q||words(q).every(w=>textOf(i).includes(w)));

export const slug=g=>g.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const url={year:y=>`/year/${y}/`,month:k=>`/month/${k}/`,province:p=>`/province/${slug(PROV_EN[p])}/`,sector:l=>`/sector/${sectorOf(l)}/`};
/* Leak groups */
let GROUPS={},MENTION=null,current='';
const groupHref=s=>GROUPS[s]?`/groups/${s}/`:`/groups/#${s}`;
const groupLink=(s,text,cls='lnk')=>s===current?esc(text):`<a class="${cls}" href="${groupHref(s)}">${esc(text)}</a>`;
/* Other names used in reports. "LockBit" covers several listed groups, so it opens the filtered group list. */
const ALIAS={blackcat:'alphv',lockbit:'lockbit'};
function setGroups(){
  ALL.filter(isCl).forEach(c=>{if(c.group)GROUPS[slug(c.group)]=c.group});
  const names=[...Object.values(GROUPS),...Object.keys(ALIAS)].sort((a,b)=>b.length-a.length).map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  MENTION=names.length?new RegExp(`(?<![\\p{L}\\p{N}])(${names.join('|')})(?![\\p{L}\\p{N}])`,'giu'):null;
}
/* Many groups are named after ordinary words (Play, Royal, Nova), so a name counts only where the wording shows a group is meant. */
const AFTER=/^(?:[\s-]+(?:ransomware|group|gang|(?:later |has |had )?(?:claim|list|leak|publish|post|hit)(?:s|ed|es)?|later|gave|disrupts|linked)\b|\/)/i;
const BEFORE=/(?:\b(?:hit|claimed|attacked|listed|posted|leaked) by|\btied to|\/)\s*$/i;
function mentions(text){
  const out=[];
  if(MENTION)for(const m of String(text||'').matchAll(MENTION)){
    const pre=text.slice(0,m.index),post=text.slice(m.index+m[0].length);
    if(!/^[A-Z0-9]/.test(m[0])||!(AFTER.test(post)||(BEFORE.test(pre)&&!/^\s+[A-Z]/.test(post))))continue;
    const s=slug(m[0]);out.push({at:m.index,text:m[0],slug:ALIAS[s]||s});
  }
  return out;
}
/* An entry's summary with links to the groups it names. Names are recognized by the English wording around them, so in French each name found there is linked where it first appears. */
function linkGroups(i){
  const text=own(i,'summary')||'',fr=text!==i.summary;let at=0,h='';
  const found=mentions(i.summary).map(m=>fr?{...m,at:text.indexOf(m.text)}:m).filter(m=>m.at>=0).sort((a,b)=>a.at-b.at);
  found.forEach(m=>{if(m.at<at)return;h+=esc(text.slice(at,m.at))+groupLink(m.slug,m.text);at=m.at+m.text.length});
  h+=esc(text.slice(at));
  return FRENCH&&!fr&&text?`<span lang="en">${h}</span>`:h;
}

const timeEl=(i,d)=>`<time datetime="${esc(i.approx?i.date.slice(0,7):i.date)}">${fmtDay(d)}</time>`;
const further=i=>i.same_as&&i.status!=='update'&&i.status!=='notice';
export function itemHTML(i,lvl){
  const s=i.sources||[],t=TAG[i.status],main=mainOf(i),home=main?incidentUrl(main):safe(s[0]?.url),more=main===i?(PARTS.get(keyOf(i))||[]).length+(CLAIMS.get(keyOf(i))||[]).length:0;
  /* The headline already is a link, so a group named only there gets its link on the line below. */
  const inSum=new Set(mentions(i.summary).map(m=>m.slug)),named=[...new Map(mentions(i.title).filter(m=>!inSum.has(m.slug)).map(m=>[m.slug,m])).values()];
  return `<article class="max-w-[80ch] py-4 first:pt-0 last:pb-0"><h${lvl} class="text-lg leading-snug font-bold text-pretty"><a class="hover:underline" href="${home}">${txt(i,'title')}</a></h${lvl}>${i.summary?`<p class="mute mt-1">${linkGroups(i)}</p>`:''}<p class="mute mt-1.5 text-sm">${t?`<span class="mr-1.5 inline-block rounded px-1.5 text-[13px] font-bold ${t[1]}">${t[0]}</span>`:''}${further(i)?`<span class="mr-1.5 inline-block rounded px-1.5 text-[13px] font-bold ${TAG.notice[1]}">${T`Further report`}</span>`:''}${i.sector?`<a class="hover:underline" href="${url.sector(i.sector)}">${esc(label(i.sector))}</a>`:''}${i.sector&&i.province?' · ':''}${PROV[i.province]?`<a class="hover:underline" href="${url.province(i.province)}"><abbr class="no-underline" title="${esc(PROV[i.province])}">${esc(i.province)}</abbr></a>`:''}${named.map(m=>' · '+T`Group:`+' '+groupLink(m.slug,m.text)).join('')}${s.length?`<span class="sr-only">. ${T`Sources`}${COLON}</span><span aria-hidden="true"> — </span>`:''}${s.map(x=>`<a class="lnk" href="${safe(x.url)}">${esc(x.name)}</a>`).join(', ')}${more?` · <a class="lnk" href="${home}">${T`Timeline<span class="sr-only"> for ${esc(i.org)}</span>`}</a>`:''}</p></article>`;
}
/* Facts about an incident, taken only from its sources: how many people, what data, what kind of attack. Entries without "facts" have not been reviewed yet. */
export const DATA={contact:T`Contact details`,dob:T`Dates of birth`,sin:T`Social insurance numbers`,health:T`Health information`,bank:T`Banking, income or tax details`,card:T`Payment card details`,password:T`Passwords or security answers`,id:T`Identity documents or numbers`,work:T`Employment records`,school:T`Student records`,account:T`Account or order details`,unspecified:T`Personal information, type not given`,none:T`None, according to the organization`};
export const ATTACK={ransomware:T`Ransomware or file encryption`,supplier:T`Through a supplier`,login:T`Stolen or misused login`,unauthorized:T`Unauthorized access`,exposed:T`Exposed or shared without permission, not a hack`,hijack:T`Social media account hijacked`};
export const badFacts=()=>ALL.filter(i=>i.facts&&(isCl(i)||(i.facts.data||[]).some(c=>!DATA[c])||(i.facts.data||[]).includes('none')&&(i.facts.data.length>1||i.facts.other)||(i.facts.unread&&Object.keys(i.facts).length>1)||(i.facts.attack&&!ATTACK[i.facts.attack]))).map(keyOf);
/* "unread": someone tried, but none of the sources could be opened, so nothing is said about what they report. */
export const hasFacts=i=>!!i.facts&&!i.facts.unread;
export const reviewed=()=>ALL.filter(i=>counts(i)&&hasFacts(i));
export const dataText=f=>[...(f.data||[]).map(c=>DATA[c]),...(f.other?[cap(own(f,'other'))]:[])];
/* What an organization named in a claim has said in public. "false": shown to be untrue by the organization's evidence, a regulator or the group itself. */
const REPLY={disputed:[T`Disputed by the organization`,'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'],false:[T`Found to be false`,'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'],investigating:[T`Organization investigating`,TAG.update[1]],confirmed:[T`Confirmed by the organization`,'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-300']};
/* French text comes all together or not at all: headline, summary, facts, and the note of a response. */
export const badFrench=()=>ALL.filter(i=>{
  const pairs=[[i,'title'],[i,'summary'],...(i.facts?[[i.facts,'people'],[i.facts,'other']]:[]),...(i.response?[[i.response,'note']]:[])];
  return pairs.some(([o,k])=>o[k+'_fr']&&!o[k])||(i.title_fr&&pairs.some(([o,k])=>o[k]&&!o[k+'_fr']));
}).map(keyOf);
export const badReplies=()=>ALL.filter(c=>c.response&&(!isCl(c)||!REPLY[c.response.status]||!c.response.note||!/^https:\/\//.test(c.response.source?.url||''))).map(keyOf);
export const replyText=s=>REPLY[s]?REPLY[s][0]:'';
const badge=([t,c],cls='')=>`<span class="inline-block rounded px-1.5 text-[13px] font-bold ${c} ${cls}">${t}</span>`;
const reply=(c,note)=>c.response?` ${badge(REPLY[c.response.status])}${note?` ${txt(c.response,'note')}`:''} <a class="lnk" href="${safe(c.response.source.url)}">${note?esc(c.response.source.name):T`response<span class="sr-only"> from ${esc(c.org)}</span>`}</a>`:'';
/* Opens the correction form with the organization and date filled in. */
const fixHref=i=>`/corrections/#${encodeURIComponent(i.org+'|'+i.date)}`;
function claimHTML(c){return `<li><a class="font-semibold text-slate-900 underline decoration-slate-400 hover:decoration-current dark:text-slate-100 dark:decoration-slate-500" href="${safe(c.sources?.[0]?.url)}">${esc(c.org)}</a> (${groupLink(slug(c.group||''),c.group||T`Unknown`)}${c.sector&&c.sector!=='Unknown'?', '+esc(label(c.sector)):''}${c.related&&MAIN.has(c.related)?`, <a class="lnk" href="${incidentUrl(MAIN.get(c.related))}">${T`reported incident<span class="sr-only"> at ${esc(c.org)}</span>`}</a>`:''})${reply(c)} <a class="mute underline decoration-slate-400/60 hover:decoration-current" href="${fixHref(c)}">${T`Correct this<span class="sr-only">: ${esc(c.org)}</span>`}</a></li>`}
/* lvl: heading level for the day, so headings never skip a level */
function daysHTML(list,lvl=3){
  const days={};
  list.forEach(i=>(days[i.approx?i.date.slice(0,8)+'00':i.date]??=[]).push(i));
  return Object.keys(days).sort().reverse().map(d=>{
    const inc=days[d].filter(i=>!isCl(i)),cl=days[d].filter(isCl),both=inc.length&&cl.length;
    return `<section class="card mt-3 grid gap-x-5 gap-y-2 p-4 sm:p-5 md:grid-cols-[6rem_minmax(0,1fr)]"><h${lvl} class="mute text-[15px] font-bold">${timeEl(days[d][0],d)}</h${lvl}><div class="${both?'3xl:grid 3xl:grid-cols-[minmax(0,1fr)_22rem] 3xl:items-start 3xl:gap-8':''}">${inc.length?`<div class="divide-y divide-slate-200 dark:divide-slate-800">${inc.map(i=>itemHTML(i,lvl+1)).join('')}</div>`:''}${cl.length?`<div class="${both?'mt-4 3xl:mt-0 ':''}mute rounded-lg bg-slate-100 px-3.5 py-2.5 text-sm dark:bg-slate-950/60"><p class="font-bold text-red-800 dark:text-red-300">${T`Claimed on leak sites, not verified`}</p><ul role="list" class="mt-1 flex flex-wrap gap-x-5 gap-y-1.5 ${both?'3xl:flex-col':''}">${cl.map(claimHTML).join('')}</ul></div>`:''}</div></section>`}).join('');
}
function byMonth(list){const g={};list.forEach(i=>(g[i.date.slice(0,7)]??=[]).push(i));return g}
const SOLID='bar bg-slate-900 dark:bg-amber-300',FAINT='bar bg-slate-500/85 dark:bg-slate-500';
/* names: full spoken labels. months: 24-column version that drops older columns where they'd be too thin to tap. */
function colsHTML(keys,counts,labels,hrefs,{names=labels,caption,months,now}={}){
  const max=Math.max(1,...keys.map(k=>(counts[k]?.c||0)+(counts[k]?.k||0)));
  const hide=n=>!months?'':n<12?'max-sm:hidden xl:hidden':n<15?'max-[22.4rem]:hidden':'';
  return `<figure class="card p-3 max-[22.4rem]:-mx-2 max-[22.4rem]:p-1.5 sm:p-4"><figcaption class="mb-3 text-[15px] font-bold">${caption}</figcaption><ul role="list" class="grid auto-cols-[minmax(0,1fr)] grid-flow-col">${keys.map((k,n)=>{const v=counts[k]||{c:0,k:0},t=T`${names[n]}: ${v.c} confirmed, ${v.k} claims`;
    const el=v.c+v.k?'a':'span';return `<li class="${hide(n)}"><${el} class="group/c block text-center text-[13px] no-underline ${k===now?'font-extrabold':'mute'}" ${v.c+v.k?`href="${hrefs[n]}"`:''} title="${t}" ${el==='a'?'':'role="img" '}aria-label="${t}"${k===now?' aria-current="true"':''}><span class="flex h-32 flex-col-reverse gap-px border-b border-slate-400 px-px group-hover/c:opacity-70 lg:h-36 dark:border-slate-600"><i class="block ${SOLID}" style="height:${v.c/max*100}%"></i><i class="block ${FAINT}" style="height:${v.k/max*100}%"></i></span><span class="mt-1 block">${labels[n]}</span></${el}></li>`}).join('')}</ul>
  <div class="mute mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]" aria-hidden="true"><span class="flex items-center gap-1.5"><i class="size-3 ${SOLID}"></i>${T`confirmed / reported`}</span><span class="flex items-center gap-1.5"><i class="size-3 ${FAINT}"></i>${T`leak-site claims`}</span></div></figure>`;
}
const fig=(n,l,key)=>`<div class="card flex flex-col-reverse justify-end px-4 py-3 sm:px-5 sm:py-4 ${key?'!border-amber-300 !bg-amber-300 text-slate-900':''}"><dt class="text-sm ${key?'':'mute'}">${l}</dt><dd class="text-2xl leading-tight font-extrabold sm:text-3xl">${n}</dd></div>`;
const figs=(a,side)=>`<dl class="mb-4 grid grid-cols-2 gap-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] ${side?'figline xl:grid-cols-2 xl:[&>:last-child:nth-child(odd)]:col-span-2':''}">${a.filter(Boolean).join('')}</dl>`;
/* Totals, then the list, then charts. On desktops the totals and charts sit in a column beside the list. */
const split=(tot,charts,list)=>`<div class="xl:grid xl:grid-cols-[21rem_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-8 3xl:grid-cols-[23rem_minmax(0,1fr)] 3xl:gap-x-10"><section aria-label="${T`Totals`}">${tot}</section><section aria-label="${T`Incident list`}" class="xl:col-start-2 xl:row-span-2 xl:row-start-1">${list}</section><section aria-label="${T`Charts`}" class="max-xl:mt-10 xl:dock:sticky xl:dock:top-20">${charts}</section></div>`;
function tally(list,key){const t={};list.forEach(i=>{if(!isCl(i)&&!counts(i))return;const k=key(i);(t[k]??={c:0,k:0})[isCl(i)?'k':'c']++});return t}
/* Claims have no province, so province pages have no filter for them. */
const FILTERS=[['all',T`All`],['conf',T`Confirmed`],['acc',T`<span class="max-sm:hidden">Accidental leaks</span><span class="sm:hidden">Accidental</span>`],['claim',T`<span class="max-sm:hidden">Leak-site claims</span><span class="sm:hidden">Claims</span>`]];
/* Lists on other pages only search that page, so the box says so. */
const within=({type,key})=>type==='home'?T`organization, sector, group`:type==='year'?key:type==='month'?mname(key):type==='province'?PROV[key]:T`this sector`;
function toolbar(scope,search){const l=search?{text:'',html:''}:listHTML(scope),fs=scope.type==='province'?FILTERS.slice(0,3):FILTERS;return `<div class="z-10 mt-5 flex flex-wrap items-center gap-2 bg-slate-50 py-2.5 xl:mt-0 xl:pt-0 dock:sticky dock:top-16 dock:xl:-mt-4 dock:xl:pt-4 dark:bg-slate-950" role="search" aria-label="${T`Filter incidents`}"><div class="flex flex-wrap gap-2" role="group" aria-label="${T`Show`}">${fs.map(([f,l])=>`<button type="button" class="btn chip" data-f="${f}" aria-pressed="${f==='all'}">${l}</button>`).join('')}</div><div class="relative flex-[1_1_16rem]">${ic('MagnifyingGlassIcon','mute pointer-events-none absolute top-1/2 left-3 -translate-y-1/2')}<label for="q" class="sr-only">${scope.type==='home'?T`Search organization, sector, group or province`:T`Search ${within(scope)}`}</label><input id="q" type="search" class="field !py-2 !pl-10" placeholder="${T`Search ${within(scope)}`}" autocomplete="off" enterkeyhint="search"></div><p id="count" role="status" class="mute w-full text-sm">${l.text}</p></div><div id="list">${l.html}</div>`}
const mhead=(k,l)=>`<h2 class="mt-6 text-xl font-extrabold tracking-tight first:mt-2 sm:text-2xl"><a class="hover:underline" href="${url.month(k)}">${cap(l)}</a></h2>`;
const mname=k=>MONL[+k.slice(5)-1]+' '+k.slice(0,4);
const years=()=>[...new Set(ALL.map(i=>i.date.slice(0,4)))].sort();


/* A scope says what a page lists: {type:'home'|'year'|'month'|'province'|'sector', key}. */
const scoped=({type,key})=>type==='home'?ALL:type==='province'?ALL.filter(i=>i.province===key&&!isCl(i)):type==='sector'?ALL.filter(i=>sectorOf(i.sector)===key):ALL.filter(i=>i.date.startsWith(key));
/* The list part of a page: used by the build, and again in the browser when someone filters or searches. */
/* The first months shown: enough to hold this many entries, so the first days of a month don't leave the page almost empty. */
const FIRST=40;
export const listHTML=(...a)=>{const r=listOf(...a);return{...r,html:local(r.html)}};
function listOf(scope,{filter='all',q='',more=0}={}){
  const all=scoped(scope),l=all.filter(i=>pass(i,{filter,q})),n=num(l.length);
  const text=l.length===all.length?`${n} ${one(l.length)?T`entry`:T`entries`}`:T`${n} of ${num(all.length)} entries match`;
  if(!l.length)return{text,html:`<div class="empty"><p>${!q?T`Nothing matches.`:filter==='all'?T`Nothing here matches “${esc(q)}”.`:T`Nothing here matches “${esc(q)}” with this filter.`}</p>${!q?'':scope.type==='home'?`<p class="mt-2">${T`Try fewer words, or part of the name. Know of an incident we don’t list? <a class="lnk" href="/submit/">Send a tip</a>.`}</p>`:`<p class="mt-2"><a class="lnk" href="/search/#${esc(encodeURIComponent(q))}">${T`Search the whole site`}</a></p>`}</div>`};
  if(scope.type==='month')return{text,html:daysHTML(l,2)};
  const g=byMonth(l),ks=Object.keys(g).sort().reverse();
  let base=0;for(let n=0;n<FIRST&&base<ks.length;)n+=g[ks[base++]].length;
  const home=scope.type==='home',months=a=>a.map(k=>mhead(k,scope.type==='year'?MONL[+k.slice(5)-1]:mname(k))+daysHTML(g[k])).join('');
  if(home){const to=base+more,next=ks[to];return{text,html:months(ks.slice(0,to))+(next?`<div class="flex justify-center py-6"><a class="btn" id="more" href="${url.month(next)}">${ic('ChevronDownIcon')}${T`Show ${mname(next)}`}</a></div>`:'')}}
  /* Other pages hold everything, with earlier months folded away unless someone is searching. */
  const rest=q||filter!=='all'?[]:ks.slice(base);
  return{text,html:months(rest.length?ks.slice(0,base):ks)+(rest.length?`<details class="mt-6"><summary class="btn">${ic('ChevronDownIcon')}${T`Show earlier months, back to ${mname(ks[ks.length-1])}`}</summary>${months(rest)}</details>`:'')};
}
/* Latest (home page) */
function latestView(){
  const cnt=tally(ALL,i=>i.date.slice(0,7));
  const last=[];const now=D.updated.slice(0,7);let [y,m]=now.split('-').map(Number);
  for(let n=0;n<24;n++){last.unshift(`${y}-${String(m).padStart(2,'0')}`);if(--m===0){m=12;y--}}
  const nc=ALL.filter(counts).length,nk=ALL.filter(isCl).length;
  return `<h1 class="h1">${T`Canadian Cyber Incidents`}</h1><p class="sub">${T`Every reported cyberattack, breach and ransomware claim hitting Canadian organizations since 2020, newest first. <span class="max-sm:hidden">Each incident has its own page with its sources.</span>`}</p><p class="mute -mt-2 mb-5 text-[15px]">${T`Use the data: <a class="lnk" href="/api/">API</a>, <a class="lnk" href="/data/">downloads</a> or <a class="lnk" href="/feeds/">RSS feeds</a>.`}</p>
  ${split(figs([fig(num(nc),T`confirmed or reported`,true),fig(num(nk),T`leak-site claims`),fig(`<span class="text-xl sm:text-2xl">${esc(stamp(D).day)}</span>`,stamp(D).time?T`last updated at ${esc(stamp(D).time)}`:T`last updated`)],true),`${colsHTML(last,cnt,last.map(k=>k.endsWith('-01')?`<span class="sm:max-xl:hidden">J</span><span class="max-sm:hidden xl:hidden">${k.slice(0,4)}</span>`:MON[+k.slice(5)-1][0].toUpperCase()),last.map(url.month),{names:last.map(mname),caption:T`Incidents and claims by month`,months:true})}
  <p class="mt-4"><a class="btn w-full" href="/map/">${ic('MapIcon')}${T`See the map by province`}</a></p>
  <nav class="mt-4 hidden xl:block" aria-label="${T`Jump to a year`}"><ul role="list" class="flex flex-wrap gap-2">${years().reverse().map(y=>`<li><a class="btn !px-3.5" href="${url.year(y)}">${y}</a></li>`).join('')}</ul></nav>`,toolbar({type:'home'}))}`;
}
/* Search page. What someone types stays in the address after the #, which browsers don't send to the site. */
function searchView(){
  const box=(h,a)=>`<section class="mt-8"><h2 class="text-lg font-extrabold">${h}</h2><ul role="list" class="mt-3 flex flex-wrap gap-2">${a.map(([n,u])=>`<li><a class="btn" href="${u}">${esc(n)}</a></li>`).join('')}</ul></section>`;
  return `<h1 class="h1">${T`Search`}</h1><p class="sub">${T`Find an organization, leak group, sector, province, month or type of data, across every incident and leak-site claim since 2020.`}</p>${toolbar({type:'home'},true)}
  <div id="browse"><noscript><p class="mt-6">${T`Search needs JavaScript. You can still browse the lists below.`}</p></noscript>${box(T`Sectors`,SECTORS.map(s=>[s[1],`/sector/${s[0]}/`]))}${box(T`Provinces and territories`,Object.keys(PROV).map(p=>[PROV[p],url.province(p)]))}${box(T`More ways to browse`,[[T`Leak groups`,'/groups/'],[T`By type of data exposed`,'/exposed/'],[T`Years and months`,'/years/']])}</div>`;
}
/* Pages whose name has every word typed: leak groups, sectors, provinces, years and months. */
export const pageHits=q=>local(hitsOf(q));
function hitsOf(q){
  const w=words(q);if(!w.length)return'';
  const all=[...Object.entries(GROUPS).map(([s,g])=>[g,T`Leak group`,groupHref(s)]),...SECTORS.map(s=>[s[1],T`Sector`,`/sector/${s[0]}/`]),...Object.keys(PROV).map(p=>[PROV[p],T`Province or territory`,url.province(p)]),...years().map(y=>[y,T`Year`,url.year(y)]),...(w.length>1?MONTHS.map(k=>[cap(mname(k)),T`Month`,url.month(k)]):[])];
  const at=n=>fold(n)===w.join(' ')?0:fold(n).startsWith(w[0])?1:2;
  const hits=all.filter(([n])=>w.every(x=>fold(n).includes(x))).sort((a,b)=>at(a[0])-at(b[0]));
  return hits.length?`<section class="mt-4" aria-label="${T`Matching pages`}"><h2 class="text-lg font-extrabold">${T`Pages`}</h2><ul role="list" class="mt-3 flex flex-wrap gap-2">${hits.slice(0,8).map(([n,k,u])=>`<li><a class="btn" href="${u}">${esc(n)} <span class="mute font-normal">${k}</span></a></li>`).join('')}</ul>${hits.length>8?`<p class="mute mt-2 text-sm">${T`${hits.length-8} more pages match. Type more of the name to narrow it down.`}</p>`:''}</section>`:'';
}
/* Years index */
function yearsView(){
  const t=tally(ALL,i=>i.date.slice(0,4)),ys=years();
  return `<h1 class="h1">${T`By year`}</h1><p class="sub">${T`Pick a year, then a month. Recent years look busier partly because more is reported and recorded. Leak-site claim coverage depends on what public trackers kept; see the note at the bottom of the page.`}</p>
  ${colsHTML(ys,t,ys,ys.map(url.year),{caption:T`Incidents and claims by year`})}
  <h2 class="h2">${T`Pick a year`}</h2><div class="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">${ys.slice().reverse().map(y=>`<a class="card block p-4 transition hover:-translate-y-0.5 hover:border-slate-500 dark:hover:border-amber-300" href="${url.year(y)}"><b class="block text-3xl font-extrabold">${y}</b><span class="mute block text-sm">${T`${t[y].c} confirmed`}</span> <span class="mute block text-sm">${T`${t[y].k} claims`}</span></a>`).join('')}</div>`;
}
const prevBtn=(h,l)=>`<a class="btn" href="${h}">${ic('ArrowLeftIcon','!size-4')}${cap(l)}</a>`;
const nextBtn=(h,l)=>`<a class="btn" href="${h}">${cap(l)}${ic('ArrowRightIcon','!size-4')}</a>`;
/* One year */
function yearView(y){
  const list=ALL.filter(i=>i.date.startsWith(y));
  const ms=MON.map((_,n)=>`${y}-${String(n+1).padStart(2,'0')}`),t=tally(list,i=>i.date.slice(0,7));
  const nc=list.filter(counts).length,ys=years(),ix=ys.indexOf(y);
  return `<nav class="mt-5 flex justify-between gap-2" aria-label="${T`Previous and next year`}">${ix>0?prevBtn(url.year(ys[ix-1]),ys[ix-1]):'<span></span>'}${ix<ys.length-1?nextBtn(url.year(ys[ix+1]),ys[ix+1]):'<span></span>'}</nav>
  <h1 class="h1">${T`Canadian cyber incidents in ${y}`}</h1><p class="sub">${T`Cyberattacks, data breaches and ransomware claims affecting Canadian organizations in ${y}, newest first. Each incident has its own page with its sources.`}</p>${split(figs([fig(nc,T`confirmed or reported`,true),fig(list.filter(isCl).length,T`leak-site claims`)],true),colsHTML(ms,t,MON.map(m=>m[0].toUpperCase()),ms.map(url.month),{names:ms.map(mname),caption:T`Incidents and claims by month`}),toolbar({type:'year',key:y}))}`;
}
/* One month. Months without entries have no page, so the buttons skip them. */
function monthView(k){
  const [y]=k.split('-'),list=scoped({type:'month',key:k}),ix=MONTHS.indexOf(k),pk=MONTHS[ix-1],nk=MONTHS[ix+1];
  const nc=list.filter(counts).length,ms=MON.map((_,n)=>`${y}-${String(n+1).padStart(2,'0')}`);
  return `<nav class="mt-5 flex flex-wrap justify-between gap-2" aria-label="${T`Previous and next month`}">${pk?prevBtn(url.month(pk),mname(pk)):'<span></span>'}<a class="btn" href="${url.year(y)}">${T`All of ${y}`}</a>${nk?nextBtn(url.month(nk),mname(nk)):'<span></span>'}</nav>
  <h1 class="h1">${T`Canadian cyber incidents in ${mname(k)}`}</h1><p class="sub">${T`Cyberattacks, data breaches and ransomware claims affecting Canadian organizations in ${mname(k)}, newest first. Each incident has its own page with its sources.`}</p>${split(figs([fig(nc,T`confirmed or reported`,true),fig(list.filter(isCl).length,T`leak-site claims`)],true),colsHTML(ms,tally(ALL,i=>i.date.slice(0,7)),MON.map(m=>m[0].toUpperCase()),ms.map(url.month),{names:ms.map(mname),caption:T`All of ${y}`,now:k}),toolbar({type:'month',key:k}))}`;
}
/* One province or territory.  */
function provinceView(p){
  const list=ALL.filter(i=>i.province===p&&counts(i)),ys=years();
  return `<nav class="mt-5" aria-label="${T`Map`}"><a class="btn" href="/map/#${p}">${ic('ArrowLeftIcon','!size-4')}${T`Map`}</a></nav>
  <h1 class="h1">${T`Cyber incidents ${inProv(p)}`}</h1><p class="sub">${T`Confirmed and reported incidents since ${ys[0]}, newest first. Leak-site claims are not included, because they have no province.`}</p>${split(figs([fig(num(list.length),T`confirmed or reported`,true),fig(list.filter(i=>i.date.startsWith(D.updated.slice(0,4))).length,T`in ${D.updated.slice(0,4)}`)],true),hyears(list,ys),toolbar({type:'province',key:p}))}`;
}
const hyears=(list,ys)=>`<section class="card p-4"><h2 class="mb-3 text-[15px] font-bold">${T`Incidents by year`}</h2>${yearBars(list,ys)}</section>`;
function yearBars(list,ys){
  const n=ys.map(y=>list.filter(i=>i.date.startsWith(y)).length),max=Math.max(1,...n);
  return '<ul role="list">'+ys.map((y,k)=>`<li class="mb-2 grid grid-cols-[3em_minmax(0,1fr)_2.5em] items-center gap-2.5 text-[15px] leading-tight"><span>${y}</span><span aria-hidden="true" class="flex h-3.5 overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800"><i class="block h-full ${SOLID}" style="width:${n[k]/max*100}%"></i></span><span class="text-right font-bold">${n[k]}</span></li>`).join('')+'</ul>';
}
/* Sectors: the list at /sectors/, and one page per sector at /sector/<address>/ */
function sectorsView(){
  const t=tally(ALL,i=>sectorOf(i.sector)),tot=k=>(t[k]?.c||0)+(t[k]?.k||0),max=Math.max(1,...SECTORS.map(s=>tot(s[0])));
  const rows=SECTORS.map(([k,name])=>({k,name,c:t[k]?.c||0,n:t[k]?.k||0})).sort((a,b)=>(a.k==='other')-(b.k==='other')||tot(b.k)-tot(a.k));
  return `<h1 class="h1">${T`By sector`}</h1><p class="sub">${T`Pick a sector to see its incidents and claims since ${years()[0]}. Confirmed incidents and leak-site claims are counted separately, and a claim is not a confirmed breach.`}</p>
  <div class="mute mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]" aria-hidden="true"><span class="flex items-center gap-1.5"><i class="size-3 ${SOLID}"></i>${T`confirmed / reported`}</span><span class="flex items-center gap-1.5"><i class="size-3 ${FAINT}"></i>${T`leak-site claims`}</span></div>
  <ul role="list" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${rows.map(r=>`<li><a class="card flex h-full flex-col p-4 no-underline transition hover:border-slate-500 dark:hover:border-amber-300" href="/sector/${r.k}/"><b class="block text-lg leading-snug font-extrabold">${r.name}</b><span class="mute mt-1 mb-3 block text-sm">${T`${r.c} confirmed`}, ${r.n} ${one(r.n)?T`claim`:T`claims`}</span><span aria-hidden="true" class="mt-auto flex h-3.5 overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800"><i class="block h-full ${SOLID}" style="width:${r.c/max*100}%"></i><i class="block h-full ${FAINT}" style="width:${r.n/max*100}%"></i></span></a></li>`).join('')}</ul>`;
}
function sectorView([key,name,phrase]){
  const list=scoped({type:'sector',key}),conf=list.filter(counts),cl=list.filter(isCl),ys=years(),now=D.updated.slice(0,4);
  const labels=[...new Set(conf.map(i=>i.sector||'Other'))].sort(),prov=tally(conf.filter(i=>i.province),i=>i.province),grp=tally(cl.filter(i=>i.group),i=>i.group);
  const box=(h,b)=>`<section class="card mt-4 p-4"><h2 class="mb-3 text-[15px] font-bold">${h}</h2>${b}</section>`;
  const note=cl.length?T`Leak-site claims are listed too, and are not confirmed breaches.`:T`The leak-site trackers we use have no category for this sector, so any claims are listed under other sectors.`;
  return `<nav class="mt-5" aria-label="${T`Sectors`}"><a class="btn" href="/sectors/">${ic('ArrowLeftIcon','!size-4')}${T`All sectors`}</a></nav>
  <h1 class="h1">${T`Cyber incidents in ${phrase}`}</h1><p class="sub">${T`Canadian incidents since ${ys[0]}, newest first.`}${labels.length>1?` ${T`Includes entries labelled ${labels.map(l=>esc(label(l).toLowerCase())).join(', ').replace(/, ([^,]*)$/,T` and `+'$1')}`}.`:''} ${note}</p>${split(figs([fig(num(conf.length),T`confirmed or reported`,true),fig(num(cl.length),T`leak-site claims`),fig(conf.filter(i=>i.date.startsWith(now)).length,T`confirmed in ${now}`),fig(cl.filter(i=>i.date.startsWith(now)).length,T`claims in ${now}`)],true),`${colsHTML(ys,tally(list,i=>i.date.slice(0,4)),ys.map(y=>`<span class="xl:hidden">${y}</span><span class="before:content-['\u2019'] max-xl:hidden">${y.slice(2)}</span>`),ys.map(url.year),{names:ys,caption:T`Incidents and claims by year`})}
  ${Object.keys(prov).length?box(T`Confirmed incidents by province`,hbars(prov,k=>PROV[k]||k,6,k=>`<a class="lnk" href="${url.province(k)}">${esc(PROV[k]||k)}</a>`)):''}${Object.keys(grp).length?box(T`Leak groups with the most claims`,hbars(grp,k=>k,6,k=>groupLink(slug(k),k))):''}`,toolbar({type:'sector',key}))}`;
}
/* One incident: what is known, every report of it in date order, and leak-site claims that may be about it. */
const kindOf=i=>i.status==='accidental'?T`Accidental or improper exposure`:i.status==='affects'?T`Foreign company, affects Canadians`:i.status==='notice'?T`Government notice`:T`Confirmed or reported incident`;
function incidentView(i){
  const parts=PARTS.get(keyOf(i))||[],cl=(CLAIMS.get(keyOf(i))||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)),others=SAMEORG.get(orgKey(i.org)).filter(x=>x!==i);
  /* Entries are stored newest first, so reversing keeps the order within a day. */
  const all=ALL.filter(x=>x===i||parts.includes(x)).reverse().sort((a,b)=>a.date.localeCompare(b.date));
  const groups=[...new Map([...all.flatMap(x=>[...mentions(x.title),...mentions(x.summary)]).filter(m=>GROUPS[m.slug]).map(m=>[m.slug,m.slug])]).keys()];
  const src=new Set(all.flatMap(x=>x.sources.map(s=>s.url))).size;
  const row=(a,b)=>`<div class="border-t border-slate-200 py-2.5 first:border-0 first:pt-0 last:pb-0 dark:border-slate-800"><dt class="mute text-sm">${a}</dt><dd class="font-semibold break-words">${b}</dd></div>`;
  const report=x=>{const t=TAG[x.status];return `<li class="relative border-l-2 border-slate-300 pb-6 pl-6 last:pb-0 dark:border-slate-700"><i class="bar absolute top-1.5 -left-[7px] size-3 rounded-full bg-slate-900 dark:bg-amber-300" aria-hidden="true"></i><p class="mute text-sm font-bold"><time datetime="${esc(x.approx?x.date.slice(0,7):x.date)}">${fmtFull(x)}${x.approx?', '+T`day unknown`:''}</time>${t?` <span class="ml-1.5 inline-block rounded px-1.5 text-[13px] ${t[1]}">${t[0]}</span>`:''}${further(x)?` <span class="ml-1.5 inline-block rounded px-1.5 text-[13px] ${TAG.notice[1]}">${T`Further report`}</span>`:''}</p>${x===i&&all.length===1?'':`<h3 class="mt-1 text-lg leading-snug font-bold text-pretty">${txt(x,'title')}</h3>`}${x.summary?`<p class="mt-1 max-w-[70ch]">${linkGroups(x)}</p>`:x===i&&all.length===1?`<p class="mt-1 max-w-[70ch]">${T`We have no more details than the headline. See the source.`}</p>`:''}<p class="mt-1.5 text-[15px]"><span class="mute">${one(x.sources.length)?T`Source`:T`Sources`}${COLON}</span> ${x.sources.map(s=>`<a class="lnk" href="${safe(s.url)}">${esc(s.name)}</a>`).join(', ')}</p></li>`};
  const sec=(h,b)=>`<section class="mt-8"><h2 class="h2 !mt-0">${h}</h2>${b}</section>`,k=i.date.slice(0,7);
  return `<nav class="mt-5" aria-label="${T`Month`}"><a class="btn" href="${url.month(k)}">${ic('ArrowLeftIcon','!size-4')}${cap(mname(k))}</a></nav>
  <p class="mute mt-6 font-bold sm:mt-8">${esc(i.org)}</p><h1 class="h1 !mt-1 max-w-[26ch] !text-3xl sm:!text-4xl">${txt(i,'title')}</h1>
  <div class="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-10"><div>
  <section><h2 class="h2 !mt-0">${all.length>1?T`Timeline`:T`What was reported`}</h2><ol role="list" class="ml-1.5">${all.map(report).join('')}</ol></section>
  ${cl.length?sec(T`Leak-site claims`,`<p class="mb-3 max-w-[70ch]">${cl.length===1?T`A ransomware or extortion group has named this organization. The claim may be about this incident, but that is not confirmed, and claims can be exaggerated or false.`:T`Ransomware or extortion groups have named this organization. Each claim may be about this incident, but that is not confirmed, and claims can be exaggerated or false.`}</p><ul role="list" class="space-y-2">${cl.map(c=>`<li class="card px-4 py-3"><b>${groupLink(slug(c.group||''),c.group||T`Unknown`)}</b> ${T`named \u201c${esc(c.org)}\u201d`} <span class="mute">(${fmtFull(c)})</span>. <a class="lnk" href="${safe(c.sources[0].url)}">${esc(c.sources[0].name)}</a>${c.response?`<p class="mt-1.5">${reply(c,true)}</p>`:''}</li>`).join('')}</ul>`):''}
  ${others.length?sec(T`Other incidents at this organization`,`<ul role="list" class="space-y-2">${others.map(x=>`<li><a class="lnk" href="${incidentUrl(x)}">${txt(x,'title')}</a> <span class="mute">(${fmtFull(x)})</span></li>`).join('')}</ul>`):''}
  </div><aside class="card p-4 sm:p-5" aria-label="${T`Key facts`}"><dl>${row(T`Organization`,esc(i.org))}${row(T`Discovered or first reported`,fmtFull(i))}${all.length>1?row(T`Latest entry`,fmtFull(all[all.length-1])):''}${row(T`Type`,kindOf(i))}${hasFacts(i)?row(T`People affected`,(i.facts.people?txt(i.facts,'people'):T`Not reported`))+row(T`Data exposed, or possibly exposed`,dataText(i.facts).length?`<ul role="list">${dataText(i.facts).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:T`Not reported`)+row(T`How it happened`,ATTACK[i.facts.attack]||T`Not reported`):''}${i.sector?row(T`Sector`,`<a class="lnk" href="${url.sector(i.sector)}">${esc(label(i.sector))}</a>`):''}${PROV[i.province]?row(T`Province or territory`,`<a class="lnk" href="${url.province(i.province)}">${esc(PROV[i.province])}</a>`):''}${groups.length?row(one(groups.length)?T`Group named in reports`:T`Groups named in reports`,groups.map(g=>groupLink(g,GROUPS[g])).join(', ')):''}${row(T`Sources`,src)}</dl>${i.facts&&dataText(i.facts).length&&!i.facts.data?.includes('none')?`<p class="mt-4"><a class="btn w-full" href="/exposed/">${T`What to do if you are affected`}</a></p>`:''}<p class="mute mt-4 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">${T`Being attacked does not by itself mean an organization did something wrong. Is something here incorrect, or do you know more? <a class="lnk" href="${fixHref(i)}">Ask for a correction</a>.`}</p></aside></div>`;
}
/* Stats */
function hbars(t,label,limit=12,link){
  const rows=Object.entries(t).sort((a,b)=>(b[1].c+b[1].k)-(a[1].c+a[1].k)).slice(0,limit);
  const max=Math.max(1,...rows.map(([,v])=>v.c+v.k));
  return '<ul role="list">'+rows.map(([k,v])=>`<li class="mb-2.5 grid grid-cols-[minmax(0,9.5em)_minmax(0,1fr)_2.5em] items-center gap-2.5 text-[15px] leading-tight"><span>${link?link(k):esc(label(k))}</span><span aria-hidden="true" class="flex h-3.5 overflow-hidden rounded-sm bg-slate-100 dark:bg-slate-800"><i class="block h-full ${SOLID}" style="width:${v.c/max*100}%"></i><i class="block h-full ${FAINT}" style="width:${v.k/max*100}%"></i></span><span class="text-right font-bold">${v.c+v.k}</span></li>`).join('')+'</ul>';
}
function statsView(){
  const conf=ALL.filter(counts),cl=ALL.filter(isCl),ys=years();
  const ty=tally(ALL,i=>i.date.slice(0,4));
  const sector=tally(conf,i=>sectorOf(i.sector)),prov=tally(conf.filter(i=>i.province),i=>i.province);
  const grp={};cl.forEach(c=>{(grp[c.group||T`Unknown`]??={c:0,k:0}).k++});
  const csec={};cl.forEach(c=>{(csec[sectorOf(c.sector)]??={c:0,k:0}).k++});
  const mt=tally(ALL,i=>i.date.slice(0,7));const busy=Object.entries(mt).sort((a,b)=>(b[1].c+b[1].k)-(a[1].c+a[1].k))[0];
  const topS=Object.entries(sector).sort((a,b)=>b[1].c-a[1].c)[0],topG=Object.entries(grp).sort((a,b)=>b[1].k-a[1].k)[0];
  const tied=topS?Object.keys(sector).filter(k=>sector[k].c===topS[1].c).map(sectorName):[];
  const thisY=D.updated.slice(0,4),prevY=String(+thisY-1);
  const secLink=k=>`<a class="lnk" href="/sector/${k}/">${sectorName(k)}</a>`;
  const box=(h,body)=>`<section class="card p-4 sm:p-5"><h2 class="mb-4 text-lg font-extrabold">${h}</h2>${body}</section>`;
  return `<h1 class="h1">${tied.length===1?T`${tied[0]} has the most reported incidents`:tied.length===2?T`${tied[0]} and ${tied[1]} have the most reported incidents`:T`Statistics`}</h1>
  <p class="sub">${T`Totals across ${ys[0]}–${thisY}. Confirmed incidents and leak-site claims are counted separately; a claim and a confirmed incident about the same organization are both counted. Each incident counts once per organization, however many updates it has.`}</p>
  ${figs([fig(num(conf.length),T`confirmed or reported incidents`,true),fig(num(cl.length),T`leak-site claims`),fig(ty[thisY]?.c||0,ty[prevY]?T`reported in ${thisY} (${ty[prevY].c} in ${prevY})`:T`reported in ${thisY}`),busy?fig(cap(MON[+busy[0].slice(5)-1])+' '+busy[0].slice(0,4),T`busiest month (${busy[1].c+busy[1].k} incidents and claims)`):'',topG?fig(groupLink(slug(topG[0]),topG[0],'underline decoration-current/40 hover:decoration-current'),T`most active group (${topG[1].k} claims)`):''])}
  <p class="card mb-4 max-w-[90ch] p-4">${T`<b>Be careful with trends.</b> These figures show what was reported and found, not how many attacks took place. This list was started in December 2026 and has followed the news closely only since then, and trackers recorded few Canadian victims before 2023. Part of any rise comes from better coverage.`}</p>
  ${colsHTML(ys,ty,ys,ys.map(url.year),{caption:T`Incidents and claims by year`})}
  <div class="mt-4 grid gap-4 md:grid-cols-2 3xl:grid-cols-4">${box(T`Confirmed incidents by sector`,hbars(sector,k=>k,14,secLink)+`<p class="mt-4"><a class="lnk" href="/sectors/">${T`All sectors`}</a></p>`)}${box(T`Confirmed incidents by province`,hbars(prov,k=>PROV[k]||k,13,k=>`<a class="lnk" href="${url.province(k)}">${esc(PROV[k]||k)}</a>`)+`<p class="mt-4"><a class="lnk" href="/map/">${T`See the map`}</a></p>`)}${box(T`Leak-site claims by group`,hbars(grp,k=>k,15,k=>groupLink(slug(k),k))+`<p class="mt-4"><a class="lnk" href="/groups/">${T`All ${Object.keys(GROUPS).length} groups`}</a></p>`)}${box(T`Leak-site claims by sector`,hbars(csec,k=>k,14,secLink))}</div>
  <p class="mt-4 text-sm text-slate-600 dark:text-slate-400">${T`Sector and province are as reported; incidents at national or foreign organizations have no province.`}</p>`;
}
/* FAQ */
function faqView(){
  const qa=[
    [T`What is this site?`,T`An independent list of cyber incidents affecting Canadian organizations since January 2020: cyberattacks, data breaches and ransomware claims. It is not a government service, and it is not run by any of the organizations listed.`],
    [T`What is the difference between a confirmed incident and a leak-site claim?`,T`A <b>confirmed or reported</b> incident comes from the organization\u2019s own notice, a regulator or a news report. A <b>leak-site claim</b> is a ransomware or extortion group saying it has attacked someone. Claims can be exaggerated, outdated or false.`],
    [T`What do the labels mean?`,T`<b>Affects Canadians</b>: a foreign company\u2019s breach that reached people in Canada. <b>Update</b>: a significant development in an incident already listed. <b>Gov. notice</b>: a government statement. <b>Accidental / improper</b>: personal information was exposed without a hack, for example records sent or published by mistake, a database left open, or a list shared without permission. These are counted as confirmed. <b>Further report</b>: another report of an incident already listed.`],
    [T`How are incidents counted?`,T`Each incident counts once for each organization it hit. <b>Updates</b>, <b>government notices</b> and entries marked <b>Further report</b> (another report of an incident already listed) appear in the list but are not added to the totals, so a page can show more entries than incidents. When a supplier is breached, each affected organization counts, but departments of the same government count together. Leak-site claims are always counted separately.`],
    [T`Can I get new entries automatically, or download the list?`,T`Yes. <a class="lnk" href="/feeds/">RSS feeds</a> cover the whole list, each province and each sector, and the <a class="lnk" href="/data/">data page</a> has spreadsheets and a JSON file. To search the list from your own program, use the <a class="lnk" href="/api/">API</a>.`],
    [T`Is the list complete?`,T`No. Many incidents are never made public. Public trackers recorded few Canadian victims before 2023, so early years are under-counted and some early claim dates are approximate. Anonymized victims are left out.`],
    [T`What is on an incident\u2019s own page?`,T`Every report we list about it, in date order with sources, and any leak-site claim that names the same organization and may be about the same incident. Select a headline to open it.`],
    [T`My information may have been exposed. What should I do?`,T`See <a class="lnk" href="/exposed/">What to do if your data was exposed</a>. It has steps for each type of information, from official Canadian sources, and lists the incidents where that type was involved.`],
    [T`What date is shown for an incident?`,T`The day it was discovered or first publicly reported, which can be well after the attack itself. When the day is unknown, the list says so.`],
    [T`How do I report an incident that is missing?`,T`Use <a class="lnk" href="/submit/">Submit a tip</a> or email us. A tip is added only if a public source confirms it.`],
    [T`Something is wrong. How do I get it corrected?`,T`Use the <a class="lnk" href="/corrections/">corrections page</a>. It has a short form and explains what we can change. Each leak-site claim has a \u201cCorrect this\u201d link that fills in part of the form.`],
    [T`My organization is named in a claim. What can I do?`,T`Publish a statement and send us the link. We show next to the claim whether you dispute it, confirm it or are looking into it, with a link to your words. See <a class="lnk" href="/corrections/">Corrections and responses</a>.`],
    [T`How do I report a security problem with this website?`,T`Write to <a class="lnk break-words" href="mailto:${SECURITY}">${SECURITY}</a>. Say which address on this site has the problem and how to see it. Please don\u2019t send passwords or other people\u2019s information, and don\u2019t run tests that could slow the site down. We can\u2019t offer payment. This is only for the website itself: for a mistake in the list, use the <a class="lnk" href="/corrections/">corrections page</a>.`,'security'],
    [T`Does listing an organization mean it did something wrong?`,T`No. Being attacked, or named by a criminal group, does not by itself mean an organization was careless or broke the law.`]];
  return `<h1 class="h1">${T`Frequently asked questions`}</h1><p class="sub">${T`How the list is put together and how to read it.`}</p>
  <div class="grid items-start gap-3 lg:grid-cols-2 lg:gap-4">${qa.map(([a,b,id],n)=>`<details ${id?`id="${id}" `:''}class="card group scroll-mt-24 p-4 sm:px-5" ${n?'':'open'}><summary class="flex cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden">${a}${ic('ChevronDownIcon','transition group-open:rotate-180')}</summary><p class="mt-3 text-slate-600 dark:text-slate-400">${b}</p></details>`).join('')}</div>`;
}
/* Privacy */
function privacyView(){
  const sec=(h,b)=>`<section class="border-t border-slate-200 py-6 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-8 dark:border-slate-800"><h2 class="mb-2 text-xl font-extrabold tracking-tight">${h}</h2><div class="max-w-[70ch] space-y-3 text-slate-700 dark:text-slate-300">${b}</div></section>`;
  const ul=a=>`<ul class="list-disc space-y-1 pl-5">${a.map(x=>`<li>${x}</li>`).join('')}</ul>`;
  return `<div><h1 class="h1">${T`Privacy`}</h1><p class="sub">${T`What this site collects, where it goes and your choices. Last updated January 1, 2027.`}</p>
  ${sec(T`Reading the site`,T`<p>You do not enter any personal information to read the list, and the site has no accounts, sign-ins or advertising.</p>`)}
  ${sec(T`Hosting and logs`,T`<p>The site is hosted on Cloudflare (Cloudflare Pages). Like any web host, Cloudflare receives technical details with every request, such as your IP address, browser type, the page requested and the time. Cloudflare uses this to deliver the site and protect it from attacks and abuse, and keeps logs as described in <a class="lnk" href="https://www.cloudflare.com/privacypolicy/">Cloudflare's privacy policy</a>.</p>`)}
  ${sec(T`Analytics`,T`<p>We use Cloudflare Web Analytics to count visits and see which pages are read. It does not use cookies or local storage, and it does not track or fingerprint individual visitors by IP address or browser details. We see only totals, such as page views and the countries and referring sites they come from, never who you are.</p>`)}
  ${sec(T`If you use the API`,T`<p>The <a class="lnk" href="/api/">API</a> has no accounts or keys. What you search for is sent to Cloudflare as part of the address, which is how it can answer. We have turned off the logs that would record it, so we don’t see or keep searches. Cloudflare still handles each request as described above.</p><p>The search box on this site is different: what you type there stays in your browser.</p>`)}
  ${sec(T`If you send a tip or ask for a correction`,T`<p>The tip and correction forms do not store anything on this site. They open your own email app with the message filled in, addressed to us, and nothing is sent until you press Send there. It therefore reaches us as an ordinary email (see below).</p><p>Tips and correction requests are used only to check, add and correct entries. Checking may be done with the help of an AI assistant. Your name and email address are never published in the list. Please do not send passwords, stolen data or personal details about other people.</p>`)}
  ${sec(T`If you email us`,T`<p>Our address is a Gmail account, so your message is handled by Google under its own privacy policy. Messages to an address at canadiancyberincidents.com pass through Cloudflare first, which forwards them there. We receive your email address and whatever you write, and use them only to reply and to handle your request.</p>`)}
  ${sec(T`Stored in your browser`,T`<p>If you use the light or dark mode button, your choice is saved in your browser\u2019s local storage. Nothing else is stored, and clearing your browser data removes it.</p>`)}
  ${sec(T`Links to other sites`,T`<p>Links to sources take you to other websites with their own policies.</p>`)}
  ${sec(T`About the incidents listed`,T`<p>Entries are drawn from public sources and are about organizations. The site does not publish stolen data or link to download it.</p>`)}
  ${sec(T`Your choices`,T`<p>To ask what we hold from you, or to have an email you sent corrected or deleted, write to ${mailLink('Privacy page','Privacy request')}.</p>`)}</div>`;
}
/* Corrections: the policy, a form that builds an email, and the public responses on record. */
function correctionsView(){
  const err=i=>`<p id="${i}" class="mt-1 text-[15px] font-semibold text-red-800 empty:hidden dark:text-red-300"></p>`;
  const lab=(f,t,s)=>`<label for="${f}" class="mt-4 mb-1 block font-bold first:mt-0">${t}${s?` <small class="font-normal text-slate-600 dark:text-slate-400">${s}</small>`:''}</label>`;
  const sec=(h,b)=>`<section><h2 class="mb-2 text-xl font-extrabold tracking-tight">${h}</h2>${b}</section>`,ul=a=>`<ul class="list-disc space-y-1.5 pl-5">${a.map(x=>`<li>${x}</li>`).join('')}</ul>`;
  const said=ALL.filter(c=>c.response);
  return `<h1 class="h1">${T`Corrections and responses`}</h1><p class="sub">${T`Tell us when something is wrong, or when your organization has answered a claim made about it. A leak-site claim is only what a criminal group says. It is not a finding that anything happened.`}</p>
  <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10">
  <form id="fix" data-mail="${esc(mail)}" class="card p-4 sm:p-6" novalidate>
    ${lab('f-kind',T`What is this about?`)}<select class="field" id="f-kind"><option>${T`A mistake in an entry`}</option><option>${T`We dispute a leak-site claim about us`}</option><option>${T`We have published a statement`}</option><option>${T`The entry is about a different organization`}</option><option>${T`Something else`}</option></select>
    ${lab('f-org',T`Organization in the entry`,T`(required)`)}<input class="field" id="f-org" required aria-describedby="e-org" autocomplete="off">${err('e-org')}
    ${lab('f-date',T`Date of the entry`)}<input class="field" id="f-date" type="date">
    ${lab('f-what',T`What is wrong, or what should we add?`,T`(required)`)}<textarea class="field min-h-32" id="f-what" required aria-describedby="e-what"></textarea>${err('e-what')}
    ${lab('f-url',T`Link to a public statement or source`,T`(if there is one)`)}<input class="field" id="f-url" type="url" aria-describedby="e-url" placeholder="https://">${err('e-url')}
    <p class="mt-4 text-sm text-slate-600 dark:text-slate-400">${T`The button opens your email app with the message filled in, addressed to <span class="break-words">${esc(mail)}</span>. Nothing is sent until you press Send there. If you write for the organization, please use its email address. Do not send stolen data or passwords.`}</p>
    <div class="mt-4"><button class="btn btn-pri" type="submit">${ic('EnvelopeIcon','!size-4')}${T`Email this request`}</button></div>
    <div id="t-msg" role="status"></div>
  </form>
  <div class="space-y-6">
  ${sec(T`What we correct`,ul([T`Wrong names, dates, places, sectors and descriptions.`,T`Entries about a different organization with a similar name, and repeats of the same incident.`,T`Claims shown to be false. We remove them or mark them as false, depending on how widely the claim has spread.`]))}
  ${sec(T`If you are named in a claim`,`<p>${T`Publish a statement, such as a notice on your website, and send us the link. We add one of these labels next to the claim, with a link to your words:`}</p><ul role="list" class="mt-3 space-y-2">${Object.values(REPLY).map(r=>`<li>${badge(r)}</li>`).join('')}</ul><p class="mt-3">${T`The label records what you said. It does not mean we have checked it ourselves.`}</p>`)}
  ${sec(T`What we do not change`,ul([T`We do not remove accurate, publicly sourced entries because they are unwelcome.`,T`We need something public to point to, so that readers can check it too. If there is nothing public, write to us anyway and explain.`,T`We do not publish who asked for a correction.`]))}
  </div></div>
  <section class="mt-10"><h2 class="h2">${T`Responses on record`}</h2><p class="mb-3 max-w-[70ch]">${T`Public responses to leak-site claims that we have found so far. We have not searched for one for every claim, so a claim without a label may still have been answered.`}</p><ul role="list" class="grid gap-3 md:grid-cols-2">${said.map(c=>`<li class="card p-4"><b class="block text-lg leading-snug">${esc(c.org)}</b><span class="mute block text-sm">${T`Named by ${groupLink(slug(c.group),c.group)}, ${fmtFull(c)}`}</span><p class="mt-2">${reply(c,true)}</p>${c.related&&MAIN.has(c.related)?`<p class="mt-1.5"><a class="lnk" href="${incidentUrl(MAIN.get(c.related))}">${T`Reported incident<span class="sr-only"> at ${esc(c.org)}</span>`}</a></p>`:''}</li>`).join('')}</ul></section>`;
}
/* Submit: the form builds an email; nothing is stored on the site. */
function submitView(){
  const err=i=>`<p id="${i}" class="mt-1 text-[15px] font-semibold text-red-800 empty:hidden dark:text-red-300"></p>`;
  const lab=(f,t,s)=>`<label for="${f}" class="mt-4 mb-1 block font-bold first:mt-0">${t}${s?` <small class="font-normal text-slate-600 dark:text-slate-400">${s}</small>`:''}</label>`;
  return `<h1 class="h1">${T`Submit a tip`}</h1><p class="sub">${T`Know of a Canadian cyber incident that isn't listed? Send it in. Every tip is checked against a public source before it's added, usually within a day.`}</p>
  <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
  <form id="tip" data-mail="${esc(mail)}" class="card p-4 sm:p-6" novalidate>
    ${lab('t-org',T`Organization affected`,T`(required)`)}<input class="field" id="t-org" required aria-describedby="e-org" autocomplete="off">${err('e-org')}
    ${lab('t-date',T`When it happened or was announced`,T`(approximate is fine)`)}<input class="field" id="t-date" type="date">
    ${lab('t-what',T`What happened`,T`(required)`)}<textarea class="field min-h-32" id="t-what" required aria-describedby="e-what"></textarea>${err('e-what')}
    ${lab('t-url',T`Link to a public source`,T`(news story, notice or leak-tracker page)`)}<input class="field" id="t-url" type="url" aria-describedby="e-url" placeholder="https://">${err('e-url')}
    <p class="mt-4 text-sm text-slate-600 dark:text-slate-400">${T`The button opens your email app with the tip filled in, addressed to <span class="break-words">${esc(mail)}</span>. Nothing is sent until you press Send there. See the <a class="lnk" href="/privacy/">privacy page</a> for how tips are handled.`}</p>
    <div class="mt-4"><button class="btn btn-pri" type="submit" id="t-send">${ic('EnvelopeIcon','!size-4')}${T`Email this tip`}</button></div>
    <div id="t-msg" role="status"></div>
  </form>
  <div class="space-y-6"><section><h2 class="mb-2 text-xl font-extrabold tracking-tight">${T`What happens next`}</h2><ol class="list-decimal space-y-1.5 pl-5"><li>${T`We look for a public source: an official notice, a regulator, a news report or a leak tracker.`}</li><li>${T`If one confirms it, the incident is added with a link to that source.`}</li><li>${T`Your name and contact details are never shown in the list.`}</li></ol></section>
  <section><h2 class="mb-2 text-xl font-extrabold tracking-tight">${T`Prefer to write it yourself?`}</h2><p>${T`Email ${mailLink('Submit a tip','New tip')} directly with whatever you know.`}</p></section></div></div>`;
}
/* Leak groups: the list at /groups/, and one page per group at /groups/<slug>/ */
const NOTE=T`A claim is a group saying it attacked an organization. Claims can be exaggerated, outdated or false, and are not confirmed breaches.`;
export const fmtFull=i=>i.approx?mname(i.date.slice(0,7)):`${fmtDay(i.date)}${FRENCH?'':','} ${i.date.slice(0,4)}`;
function groupsView(){
  const by={};ALL.filter(isCl).forEach(c=>(by[slug(c.group||'')]??=[]).push(c));
  const rows=Object.keys(GROUPS).map(s=>({s,name:GROUPS[s],n:by[s].length,last:by[s].reduce((a,c)=>c.date>a.date?c:a)})).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  return `<h1 class="h1">${T`Leak groups`}</h1><p class="sub">${T`Ransomware and extortion groups that have named Canadian organizations on their leak sites since 2020. ${NOTE}`}</p>
  <div class="relative max-w-md" role="search">${ic('MagnifyingGlassIcon','mute pointer-events-none absolute top-1/2 left-3 -translate-y-1/2')}<label for="gq" class="sr-only">${T`Search groups`}</label><input id="gq" type="search" class="field !py-2 !pl-10" placeholder="${T`Search groups`}" autocomplete="off"></div>
  <p id="gcount" role="status" class="mute my-3 text-sm">${T`${rows.length} groups`}</p>
  <ul role="list" id="glist" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 3xl:grid-cols-4">${rows.map(r=>`<li data-s="${esc(r.name.toLowerCase())} ${r.s}"><a class="card block h-full p-4 transition hover:border-slate-500 dark:hover:border-amber-300" href="${groupHref(r.s)}"><b class="block text-lg font-extrabold break-words">${esc(r.name)}</b><span class="mute block text-sm">${r.n} ${one(r.n)?T`claim`:T`claims`}, ${T`latest ${fmtFull(r.last)}`}</span></a></li>`).join('')}</ul><p class="empty" id="gnone" hidden>${T`No group matches.`}</p>`;
}
/* One group. With a written profile (tools/profile.mjs), returns the parts that go into it; without one, the whole page. */
export function groupView(name,hasProfile){
  current=slug(name);
  const claims=ALL.filter(i=>isCl(i)&&slug(i.group||'')===current);
  const named=ALL.filter(i=>!isCl(i)&&[...mentions(i.title),...mentions(i.summary)].some(m=>m.slug===current));
  const back=`<nav class="mt-5" aria-label="${T`Leak groups`}">${`<a class="btn" href="/groups/">${ic('ArrowLeftIcon','!size-4')}${T`All groups`}</a>`}</nav><h1 class="h1 break-words">${esc(name)}</h1>`;
  const list=[...claims,...named],dated=claims.slice().sort((a,b)=>a.date.localeCompare(b.date)),g=byMonth(list);
  const y0=+list.reduce((a,i)=>i.date<a?i.date:a,'9999').slice(0,4),ys=years().filter(y=>+y>=y0);
  const sec=tally(claims,c=>c.sector||T`Unknown`);
  if(hasProfile){
    const box=(h,b)=>`<section class="card p-4 sm:p-5"><h3 class="mb-4 text-[15px] font-bold">${h}</h3>${b}</section>`;
    const charts=`<p class="mt-2 max-w-[72ch]">${T`From this site\u2019s own list. ${NOTE}`}</p><div class="mt-5 grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)]"><dl class="grid grid-cols-2 content-start gap-4 lg:grid-cols-1"><div><dd class="text-6xl leading-none font-extrabold tracking-tight">${claims.length}</dd><dt class="mute mt-1">${T`leak-site claims since ${dated[0].date.slice(0,4)}`}</dt></div>${named.length?`<div><dd class="text-6xl leading-none font-extrabold tracking-tight">${named.length}</dd><dt class="mute mt-1">${T`reports that mention it`}</dt></div>`:''}</dl>${colsHTML(ys,tally(list,i=>i.date.slice(0,4)),ys,ys.map(url.year),{caption:T`Incidents and claims by year`})}${box(T`Claims by sector`,hbars(sec,label,7))}</div>`;
    const ks=Object.keys(g).sort().reverse(),ml=a=>a.map(k=>mhead(k,mname(k)).replace(/h2/g,'h3')+daysHTML(g[k],4)).join('');
    const list3=`<p class="mute mt-2 max-w-[72ch]">${T`${NOTE} Reported incidents that mention the group are included.`}</p>${ml(ks.slice(0,3))}${ks.length>3?`<details class="mt-4"><summary class="btn">${T`Show earlier months, back to ${mname(ks[ks.length-1])}`}</summary>${ml(ks.slice(3))}</details>`:''}`;
    current='';return{charts,list:list3}}
  const html=`${back}<p class="sub">${T`Canadian organizations this group says it attacked, as logged by public trackers. ${NOTE}`}</p>
  ${split(figs([fig(claims.length,one(claims.length)?T`leak-site claim`:T`leak-site claims`,true),named.length?fig(named.length,one(named.length)?T`report naming it`:T`reports naming it`):'',fig(`<span class="text-xl sm:text-2xl">${fmtFull(dated[0])}</span>`,T`first claim listed`),fig(`<span class="text-xl sm:text-2xl">${fmtFull(dated[dated.length-1])}</span>`,T`latest claim listed`)],true),`${colsHTML(ys,tally(list,i=>i.date.slice(0,4)),ys,ys.map(url.year),{caption:T`Incidents and claims by year`})}
  <section class="card mt-4 p-4 sm:p-5"><h2 class="mb-4 text-lg font-extrabold">${T`Claims by sector`}</h2>${hbars(sec,label)}</section>`,
  Object.keys(g).sort().reverse().map(k=>mhead(k,mname(k))+daysHTML(g[k])).join(''))}`;
  current='';return{html};
}

/* Whether the French site is turned on (tools/languages.json). */
export let french=false;
export function init(d,fr=false){
  french=fr;D=d;ALL=[...d.incidents,...d.claims];mail=d.contact_email||mail;
  MONTHS=[...new Set(ALL.map(i=>i.date.slice(0,7)))].sort();setGroups();setIncidents();
}
/* Every page except the map, the group pages and 404. nav: the menu item to mark. crumbs: the path to the page. thin: too few entries to be worth a search result. */
export function pages(){
  const n=(l,a,b)=>`${num(l)} ${one(l)?a:b}`;
  const sum=l=>{const c=l.filter(counts).length,k=l.filter(isCl).length;return k?T`${n(c,T`confirmed or reported incident`,T`confirmed or reported incidents`)} and ${n(k,T`leak-site claim`,T`leak-site claims`)}`:n(c,T`confirmed or reported incident`,T`confirmed or reported incidents`)};
  const Y=[T`Years`,'/years/'],now=D.updated.slice(0,4);
  return[
    {path:'/',nav:'latest',scope:{type:'home'},html:latestView(),fresh:true},
    {path:'/years/',nav:'years',title:T`Canadian cyberattacks and data breaches by year`,desc:T`Browse Canadian cyberattacks, data breaches and ransomware claims by year and month, from 2020 to today.`,html:yearsView(),crumbs:[Y],fresh:true},
    ...years().map(y=>({path:url.year(y),nav:'years',scope:{type:'year',key:y},title:T`Canadian cyberattacks and data breaches in ${y}`,desc:T`Canadian cyberattacks, data breaches and ransomware claims from ${y}: ${sum(scoped({type:'year',key:y}))}, with sources.`,html:yearView(y),crumbs:[Y,[y,url.year(y)]],fresh:y===now})),
    ...MONTHS.map(k=>{const l=scoped({type:'month',key:k});return{path:url.month(k),nav:'years',scope:{type:'month',key:k},title:T`Canadian cyberattacks and data breaches, ${mname(k)}`,desc:T`Canadian cyberattacks, data breaches and ransomware claims from ${mname(k)}: ${sum(l)}, with sources.`,html:monthView(k),crumbs:[Y,[k.slice(0,4),url.year(k.slice(0,4))],[mname(k),url.month(k)]],thin:l.length<3,fresh:k===D.updated.slice(0,7)}}),
    ...Object.keys(PROV).map(p=>{const l=scoped({type:'province',key:p}),w=inProv(p);return{path:url.province(p),nav:'map',scope:{type:'province',key:p},title:T`Cyberattacks and data breaches ${w}`,desc:T`Cyberattacks and data breaches at organizations ${w} since 2020: ${sum(l)}, newest first, each linked to its source.`,html:provinceView(p),feed:slug(PROV_EN[p]),crumbs:[[T`Map`,'/map/'],[PROV[p],url.province(p)]],thin:!l.length}}),
    {path:'/sectors/',nav:'sectors',title:T`Canadian cyberattacks and data breaches by sector`,desc:T`Canadian cyberattacks, data breaches and ransomware claims by sector since 2020: health, education, government, retail, finance and more.`,html:sectorsView(),crumbs:[[T`Sectors`,'/sectors/']],fresh:true},
    ...SECTORS.map(s=>{const[k,name,phrase]=s,l=scoped({type:'sector',key:k});return{path:`/sector/${k}/`,nav:'sectors',scope:{type:'sector',key:k},title:k==='other'?T`Cyberattacks in other Canadian sectors`:T`Cyberattacks in Canadian ${phrase}`,desc:T`Cyberattacks and data breaches in Canadian ${phrase} since 2020: ${sum(l)}, newest first, each linked to its source.`.replace('Canadian other','other Canadian'),html:sectorView(s),feed:k,crumbs:[[T`Sectors`,'/sectors/'],[name,`/sector/${k}/`]],thin:l.length<3,lastmod:l.map(i=>i.date).sort().pop()}}),
    ...[...MAIN.values()].map(i=>{
      const k=keyOf(i),parts=PARTS.get(k)||[],cl=CLAIMS.get(k)||[],path=incidentUrl(i),m=mname(i.date.slice(0,7)),what=i.status==='accidental'?T`data exposure`:i.status==='notice'?T`cyber notice`:T`cyber incident`;
      const last=[i,...parts,...cl].map(x=>x.date).sort().pop();
      return{path,title:T`${i.org}: ${what}, ${m}`,desc:`${own(i,'title')}. ${i.summary?own(i,'summary').replace(/\.?$/,'. '):''}${T`Timeline and sources.`}`,html:incidentView(i),crumbs:[[m,url.month(i.date.slice(0,7))],[i.org,path]],thin:!i.summary&&!parts.length&&!cl.length,lastmod:last}}),
    {path:'/search/',nav:'search',scope:{type:'home',search:1},title:T`Search Canadian cyber incidents`,desc:T`Search Canadian cyberattacks, data breaches and leak-site claims by organization, group, sector or province.`,html:searchView(),crumbs:[[T`Search`,'/search/']],thin:true},
    {path:'/stats/',nav:'stats',title:T`Canadian cyberattack and data breach statistics`,desc:T`Canadian cyberattack, data breach and ransomware statistics since 2020: totals by year, sector, province and ransomware group.`,html:statsView(),crumbs:[[T`Stats`,'/stats/']],fresh:true},
    {path:'/submit/',title:T`Submit a tip about a Canadian cyber incident`,desc:T`Know of a Canadian cyberattack or data breach that is not listed? Send a tip. Every tip is checked against a public source.`,html:submitView(),crumbs:[[T`Submit a tip`,'/submit/']]},
    {path:'/corrections/',title:T`Corrections and responses to leak-site claims`,desc:T`How to correct an entry in the list of Canadian cyber incidents, or add your organization\u2019s response to a leak-site claim.`,html:correctionsView(),crumbs:[[T`Corrections`,'/corrections/']]},
    {path:'/faq/',title:T`Questions about the list of Canadian cyber incidents`,desc:T`How the list of Canadian cyber incidents is put together, what the labels mean and how to ask for a correction.`,html:faqView(),crumbs:[[T`FAQ`,'/faq/']]},
    {path:'/privacy/',title:T`Privacy at canadiancyberincidents.com`,desc:T`What this site collects, where it goes and your choices.`,html:privacyView(),crumbs:[[T`Privacy`,'/privacy/']]},
    {path:'/groups/',page:'groups',nav:'groups',title:T`Leak groups that have named Canadian organizations`,desc:T`Ransomware and extortion groups that have named Canadian organizations on their leak sites since 2020.`,html:groupsView(),crumbs:[[T`Leak groups`,'/groups/']],fresh:true}
  ];
}
export const groupNames=()=>({...GROUPS});
