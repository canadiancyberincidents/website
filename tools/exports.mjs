/* RSS feeds, the CSV files, and the pages that explain them: /feeds/ and /data/. Used by build-groups.mjs. v is assets/views.js, already given the data. */
/* T`...` gives the French text when assets/fr.js was loaded first; see the top of assets/views.js. */
const FRENCH=!!globalThis.T,T=globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s);
const LOC=FRENCH?'fr-CA':'en-CA',one=n=>FRENCH?n<2:n===1;
const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const PER_FEED=50;
const claimed=i=>i.status==='claimed';
const LABEL={update:T`Update`,notice:T`Government notice`,accidental:T`Accidental or improper exposure`,affects:T`Affects Canadians`};

export function feeds(data,v,SITE){
  /* Both lists are newest first; within a day incidents come before claims. */
  const all=[...data.incidents,...data.claims].map((i,n)=>[i,n]).sort((a,b)=>b[0].date.localeCompare(a[0].date)||a[1]-b[1]).map(([i])=>i);
  const inc=all.filter(i=>!claimed(i));
  const list=[
    {file:'feed.xml',group:T`Main`,name:T`Everything`,about:T`Incidents, updates and leak-site claims`,items:all},
    {file:'feeds/confirmed.xml',group:T`Main`,name:T`Confirmed and reported incidents`,about:T`Incidents and updates, without leak-site claims`,items:inc},
    {file:'feeds/claims.xml',group:T`Main`,name:T`Leak-site claims`,about:T`Unverified claims by ransomware and extortion groups`,items:all.filter(claimed)},
    ...Object.keys(v.PROV).map(p=>({file:`feeds/${v.url.province(p).split('/')[2]}.xml`,group:T`Provinces and territories`,name:v.PROV[p],about:T`Incidents in ${v.PROV[p]}`,items:inc.filter(i=>i.province===p),page:v.url.province(p)})),
    ...v.SECTORS.map(([k,name])=>({file:`feeds/${k}.xml`,group:T`Sectors`,name,about:T`Incidents and claims: ${name}`,items:all.filter(i=>v.sectorOf(i.sector)===k),page:`/sector/${k}/`}))
  ];
  const built=new Date(data.last_added||data.updated+'T12:00Z').toUTCString();
  const item=i=>{
    const main=v.mainOf(i),link=main?SITE+v.incidentUrl(main):i.sources[0].url;
    const title=claimed(i)?T`Unverified claim: ${i.group} names ${i.org}`:`${LABEL[i.status]&&i.status!=='affects'?LABEL[i.status]+T`: `:''}${v.own(i,'title')}`;
    const text=claimed(i)?T`${i.group} has listed ${i.org} on its leak site. This is a claim by a criminal group, not a confirmed breach.`+(i.response?` ${v.own(i.response,'note')}`:''):[i.summary&&v.own(i,'summary').replace(/\.?$/,'.'),T`Organization: ${i.org}.`,T`Sources: ${i.sources.map(s=>s.name).join(', ')}.`].filter(Boolean).join(' ');
    return `<item><title>${xml(title)}</title><link>${xml(link)}</link><guid isPermaLink="false">${xml(`${i.date}|${i.org}|${i.group||i.title}`)}</guid><pubDate>${new Date(i.date+'T12:00Z').toUTCString()}</pubDate>${i.sector?`<category>${xml(i.sector)}</category>`:''}<description>${xml(text)}</description></item>`};
  return list.map(f=>({...f,text:`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${xml(f.file==='feed.xml'?T`Canadian Cyber Incidents`:T`Canadian Cyber Incidents: ${f.name}`)}</title><link>${SITE}${f.page||'/'}</link><atom:link href="${SITE}/${f.file}" rel="self" type="application/rss+xml"/>
<description>${xml(f.about)}. ${xml(T`Leak-site claims are not confirmed breaches.`)}</description><language>${LOC.toLowerCase()}</language><lastBuildDate>${f.items.length?built:new Date('2026-12-28T12:00Z').toUTCString()}</lastBuildDate>
${f.items.slice(0,PER_FEED).map(item).join('\n')}
</channel></rss>
`}));
}
export function feedsPage(list){
  const groups=[...new Set(list.map(f=>f.group))];
  return `<h1 class="h1">${T`Follow the list`}</h1><p class="sub">${T`RSS feeds send new entries to you, so you don’t have to check back. There is nothing to sign up for, and we can’t see who uses them.`}</p>
<section class="card p-4 sm:p-5"><h2 class="mb-2 text-lg font-extrabold">${T`How to use a feed`}</h2><ol class="max-w-[75ch] list-decimal space-y-1.5 pl-5"><li>${T`Pick a feed below and copy its link. In most browsers, press and hold or right-click it, then choose Copy link.`}</li><li>${T`Paste the link into a feed reader, or into a tool that accepts RSS, such as Microsoft Outlook, Slack or Microsoft Teams.`}</li><li>${T`New entries then arrive by themselves. The list is normally checked twice a day.`}</li></ol></section>
${groups.map(g=>`<section><h2 class="h2">${g}</h2><ul role="list" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${list.filter(f=>f.group===g).map(f=>`<li><a class="card block h-full p-4 no-underline transition hover:border-slate-500 dark:hover:border-amber-300" href="/${f.file}"><b class="block leading-snug">${xml(f.name)}</b>${g===T`Main`?`<span class="mute mt-1 block text-sm">${xml(f.about)}</span>`:''}<span class="mute mt-1 block text-[13px] break-all">${FRENCH?'/fr':''}/${f.file}</span></a></li>`).join('')}</ul></section>`).join('\n')}
<p class="mute mt-6 max-w-[80ch] text-sm">${T`Each feed holds the latest ${PER_FEED} entries. An entry carries the date of the incident, which can be earlier than the day it was added here. Province feeds have no leak-site claims, because claims have no province.`}</p>`;
}

/* Spreadsheets run a cell that starts with one of these as a formula, so a quote mark is put in front. The mark at the start of the file makes Excel read accents correctly. */
const cell=s=>{const t=String(s??'').replace(/^([=+\-@\t\r])/,"'$1");return /[",\n\r]/.test(t)?`"${t.replace(/"/g,'""')}"`:t};
const csv=(cols,rows)=>'\ufeff'+[cols.map(c=>c[0]),...rows.map(r=>cols.map(c=>c[1](r)))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
/* The status of an entry in words, for the French columns. */
export const statusText=s=>({confirmed:T`Confirmed or reported`,affects:T`Affects Canadians`,accidental:T`Accidental or improper exposure`,update:T`Update`,notice:T`Government notice`})[s]||s;
/* people_min and people_max, worked out from "people" in an entry's facts. Only a phrase that gives one number of people is read: "About 60,000 people", "Up to 364 clients".
   "people_count" in the facts, [smallest, largest] with null for an unknown end, is for phrases with several numbers, and comes first. null: no numbers. undefined: a person has to look. */
const NOT_PEOPLE=/\b(accounts?|records?|files?|households?|breaches|organizations|merchants)\b|%/i;
export function peopleRange(f){
  if(!f?.people)return null;
  if(f.people_count)return f.people_count;
  const s=f.people.replace(/\(.*?\)/g,''),n=s.match(/\d[\d,.]*\d|\d/g)||[];
  if(!n.length||NOT_PEOPLE.test(s))return null;
  const m=s.match(/^(About|Some|Nearly|Up to about|Up to|More than|At least|Just over|Fewer than|Under)?\s*(\d[\d,]*(?:\.\d+)?)( million)?(?= )/);
  if(n.length>1||!m)return;
  const x=Math.round(Number(m[2].replace(/,/g,''))*(m[3]?1e6:1)),w=m[1]||'';
  return/^(Up to|Fewer|Under)/.test(w)?[null,x]:/^(More|At least|Just over)/.test(w)||/\bno total given\b/.test(s)?[x,null]:[x,x];
}
export const badCounts=list=>list.filter(i=>{const c=i.facts?.people_count;return c!==undefined&&!(i.facts.people&&Array.isArray(c)&&c.length===2&&c.every(n=>n===null||Number.isInteger(n)&&n>=0)&&!(c[0]!==null&&c[1]!==null&&c[0]>c[1]))}).map(i=>`${i.date} ${i.org}`);
export const unreadCounts=list=>list.filter(i=>peopleRange(i.facts)===undefined).map(i=>`${i.date} ${i.org} ("${i.facts.people}")`);

/* Columns: [name, value, description]. v: views.js in English. F: everything loaded in French, for the values in the _fr columns. info: IDs and dates from tools/history.mjs.
   French columns are left out while the French site is turned off. The descriptions are also used on the page, which only needs the first and the last. */
const fr=(v,cols)=>v.french?cols:[];
const date=i=>i.date,precision=i=>i.approx?'month':'day';
const dated=info=>[
  ['added',i=>info.get(i).added,T`Day the entry was added to this list.`],
  ['last_changed',i=>info.get(i).changed,T`Day anything in the entry last changed, in either language. The same as “added” if nothing has.`]
];
const sectors=(v,F,about)=>[
  ['sector',i=>i.sector,about],
  ...fr(v,[['sector_fr',i=>F.T.label(i.sector||''),T`The same in French.`]]),
  ['sector_page',i=>v.sectorName(v.sectorOf(i.sector)),T`The broader sector used in our totals.`],
  ...fr(v,[['sector_page_fr',i=>F.views.sectorName(v.sectorOf(i.sector)),T`The same in French.`]])
];
const exposed=(f,v,k)=>[...(f.data||[]).map(c=>v.DATA[c]),...(f[k]?[f[k][0].toUpperCase()+f[k].slice(1)]:[])].join('; ');
export const INCIDENT_COLS=(v,SITE,F,info)=>[
  ['id',i=>info.get(i).id,T`Fixed identifier of the entry. Use it to match entries between downloads.`],
  ['parent_id',i=>{const m=v.mainOf(i);return m===i?'':info.get(m).id},T`For an update, notice or further report: the id of the incident it is about.`],
  ['date',date,T`Day discovered or first publicly reported.`],
  ['date_precision',precision,T`day, or month when only the month is known. The day in “date” is then only a placeholder.`],
  ['organization',i=>i.org,T`Organization affected.`],
  ['title',i=>i.title,T`Short headline, in our words.`],
  ...fr(v,[['title_fr',i=>i.title_fr,T`French headline. Empty when it has not been translated yet.`]]),
  ['summary',i=>i.summary,T`One line of detail. Empty when we have only the headline.`],
  ...fr(v,[['summary_fr',i=>i.summary_fr,T`French line of detail. Empty when it has not been translated yet.`]]),
  ...sectors(v,F,T`Sector label.`),
  ['province',i=>i.province,T`Two-letter code. Empty for national or foreign organizations.`],
  ['status',i=>i.status,T`confirmed, affects (foreign company, Canadians affected), accidental, update or notice.`],
  ...fr(v,[['status_fr',i=>F.statusText(i.status),T`The status in French words.`]]),
  ['counted',i=>v.counts(i)?'yes':'no',T`Whether the entry adds to our totals. Updates, notices and further reports do not.`],
  ['incident_page',i=>SITE+v.incidentUrl(v.mainOf(i)),T`Address of the incident’s page. Entries about the same incident share it.`],
  ...fr(v,[['incident_page_fr',i=>SITE+'/fr'+v.incidentUrl(v.mainOf(i)),T`Address of the same page in French.`]]),
  ['people_affected',i=>v.hasFacts(i)?i.facts.people||'not reported':'',T`How many people, as reported. Empty for entries we have not reviewed yet.`],
  ...fr(v,[['people_affected_fr',i=>v.hasFacts(i)?i.facts.people?i.facts.people_fr:'non précisé':'',T`The same in French.`]]),
  ['people_min',i=>peopleRange(i.facts)?.[0],T`Smallest number of people in that phrase, as a plain number. Empty when it gives none, or counts something else, such as accounts.`],
  ['people_max',i=>peopleRange(i.facts)?.[1],T`Largest number of people in that phrase. The same as people_min for a single figure, and empty after “more than” or “at least”.`],
  ['data_exposed',i=>v.hasFacts(i)?exposed(i.facts,v,'other')||'not reported':'',T`Kinds of information that were or may have been exposed.`],
  ...fr(v,[['data_exposed_fr',i=>v.hasFacts(i)?exposed(i.facts,F.views,'other_fr')||'non précisé':'',T`The same in French.`]]),
  ['data_codes',i=>v.hasFacts(i)?(i.facts.data||[]).join('; '):'',T`The same as short fixed codes, for filtering: ${Object.keys(v.DATA).join(', ')}. Details outside these kinds are only in the text.`],
  ['how',i=>v.hasFacts(i)?v.ATTACK[i.facts.attack]||'not reported':'',T`How it happened, as reported.`],
  ...fr(v,[['how_fr',i=>v.hasFacts(i)?F.views.ATTACK[i.facts.attack]||'non précisé':'',T`The same in French.`]]),
  ['attack_code',i=>v.hasFacts(i)?i.facts.attack:'',T`The same as a short fixed code: ${Object.keys(v.ATTACK).join(', ')}.`],
  ['sources',i=>i.sources.map(s=>s.url).join(' '),T`Links to the sources, separated by spaces.`],
  ['source_names',i=>i.sources.map(s=>s.name).join('; '),T`Names of the sources, in the same order, separated by semicolons.`],
  ...dated(info)
];
export const CLAIM_COLS=(v,SITE,F,info)=>{
  const main=c=>c.related&&v.mainOf(c);
  return[
  ['id',c=>info.get(c).id,T`Fixed identifier of the entry. Use it to match entries between downloads.`],
  ['date',date,T`Day a tracker first saw the claim. Some early dates are approximate.`],
  ['date_precision',precision,T`day, or month when only the month is known. The day in “date” is then only a placeholder.`],
  ['organization',c=>c.org,T`Organization named, as the group or tracker wrote it.`],
  ['group',c=>c.group,T`Ransomware or extortion group making the claim.`],
  ...sectors(v,F,T`The tracker’s sector label.`),
  ['response',c=>c.response?.status,T`What the organization has said in public, if we found it: disputed, investigating or confirmed; or false.`],
  ...fr(v,[['response_fr',c=>c.response?F.views.replyText(c.response.status):'',T`The response in French words.`]]),
  ['response_note',c=>c.response?.note,T`What the organization said, in one line, in our words.`],
  ...fr(v,[['response_note_fr',c=>c.response?.note_fr,T`The same in French.`]]),
  ['response_source',c=>c.response?.source.url,T`Link to that response.`],
  ['related_incident_id',c=>main(c)?info.get(main(c)).id:'',T`The id, in the incidents file, of a reported incident the claim may be about.`],
  ['related_incident',c=>main(c)?SITE+v.incidentUrl(main(c)):'',T`Page of a reported incident the claim may be about.`],
  ...fr(v,[['related_incident_fr',c=>main(c)?SITE+'/fr'+v.incidentUrl(main(c)):'',T`Address of the same page in French.`]]),
  ['source',c=>c.sources[0].url,T`Link to the tracker or report.`],
  ['source_name',c=>c.sources[0].name,T`Name of the tracker or publisher.`],
  ...dated(info)
]};
/* One file for both languages: text in French is in the columns whose names end in _fr. */
export const csvFiles=(data,v,SITE,F,info)=>({'data/incidents.csv':csv(INCIDENT_COLS(v,SITE,F,info),data.incidents),'data/claims.csv':csv(CLAIM_COLS(v,SITE,F,info),data.claims)});
/* Everything in one JSON file, for programmers: the same facts as the spreadsheets, in both languages, with lists kept as lists. Text is {en, fr}; a fixed code comes with its name in both.
   E and F: everything loaded in English and in French. While the French site is turned off, "fr" is left out. One entry per line, so that a new entry changes only a few lines. */
export const JSON_FILE='data/canadian-cyber-incidents.json';
export function jsonFile(data,SITE,E,F,info){
  const v=E.views,w=F.views,on=v.french;
  const two=(en,fr)=>en?{en,...(on?{fr:fr||null}:{})}:null;
  const code=(c,en,fr)=>c?{code:c,...two(en,fr)}:null;
  const page=i=>({en:SITE+v.incidentUrl(i),...(on?{fr:SITE+'/fr'+v.incidentUrl(i)}:{})});
  const sector=i=>({sector:two(i.sector,F.T.label(i.sector||'')),sector_group:code(v.sectorOf(i.sector),v.sectorName(v.sectorOf(i.sector)),w.sectorName(v.sectorOf(i.sector)))});
  const status=s=>code(s,E.statusText(s),F.statusText(s)),kind=c=>code(c,v.DATA[c],w.DATA[c]),how=c=>code(c,v.ATTACK[c],w.ATTACK[c]),place=p=>code(p,v.PROV[p],w.PROV[p]),reply=s=>code(s,v.replyText(s),w.replyText(s));
  const dates=i=>({added:info.get(i).added,last_changed:info.get(i).changed});
  const when=i=>({date:i.date,date_precision:i.approx?'month':'day'}),from=i=>i.sources.map(({name,url})=>({name,url}));
  const facts=i=>{
    if(!v.hasFacts(i))return null;
    const f=i.facts,[min,max]=peopleRange(f)||[null,null];
    return{people:f.people?{...two(f.people,f.people_fr),min,max}:null,data:(f.data||[]).map(kind),other_data:two(f.other,f.other_fr),attack:how(f.attack)};
  };
  const incident=i=>{const m=v.mainOf(i);return{id:info.get(i).id,parent_id:m===i?null:info.get(m).id,...when(i),organization:i.org,title:two(i.title,i.title_fr),summary:two(i.summary,i.summary_fr),...sector(i),province:place(i.province),status:status(i.status),counted:v.counts(i),page:page(m),facts:facts(i),sources:from(i),...dates(i)}};
  const claim=c=>{const m=c.related&&v.mainOf(c),x=c.response;return{id:info.get(c).id,...when(c),organization:c.org,group:c.group,...sector(c),response:x?{status:reply(x.status),note:two(x.note,x.note_fr),source:{name:x.source.name,url:x.source.url}}:null,related_incident:m?{id:info.get(m).id,page:page(m)}:null,sources:from(c),...dates(c)}};
  const all=(keys,f)=>keys.map(f);
  const about={
    name:two(E.T`Canadian Cyber Incidents`,F.T`Canadian Cyber Incidents`),url:{en:SITE+'/',...(on?{fr:SITE+'/fr/'}:{})},description_of_fields:{en:SITE+'/data/',...(on?{fr:SITE+'/fr/data/'}:{})},
    format_version:1,updated:data.updated,last_added:data.last_added,licence:{...LICENCE,credit:two(`${E.T`Source:`} ${E.T`Canadian Cyber Incidents`}, ${SITE}/data/ (${LICENCE.name})`,`${F.T`Source:`} ${F.T`Canadian Cyber Incidents`}, ${SITE}/fr/data/ (${LICENCE.name})`)},
    counts:{incident_entries:data.incidents.length,incidents:data.incidents.filter(v.counts).length,claims:data.claims.length},
    coverage:two(data.coverage_note,data.coverage_note_fr),
    warning:two(E.T`Leak-site claims are what criminal groups say. They are not confirmed breaches.`,F.T`Leak-site claims are what criminal groups say. They are not confirmed breaches.`)
  };
  const codes={status:all(['confirmed','affects','accidental','update','notice'],status),data:all(Object.keys(v.DATA),kind),attack:all(Object.keys(v.ATTACK),how),response:all(['disputed','investigating','confirmed','false'],reply),sector_group:all(v.SECTORS.map(s=>s[0]),k=>code(k,v.sectorName(k),w.sectorName(k))),province:all(Object.keys(v.PROV),place)};
  const lines=o=>Object.entries(o).map(([k,x])=>`  ${JSON.stringify(k)}: ${JSON.stringify(x)}`).join(',\n'),rows=l=>l.map(x=>'  '+JSON.stringify(x)).join(',\n');
  return`{\n "about": {\n${lines(about)}\n },\n "codes": {\n${lines(codes)}\n },\n "incidents": [\n${rows(data.incidents.map(incident))}\n ],\n "claims": [\n${rows(data.claims.map(claim))}\n ]\n}\n`;
}
/* The licence of the data: incidents.json and the files in data/. The site itself stays under the GPL (see "License" in README.md). */
export const LICENCE={name:'CC BY 4.0',url:'https://creativecommons.org/licenses/by/4.0/'};
/* "How to credit": the licence, and the credit ready to copy in three forms. The copy buttons need assets/app.js, which shows them. SITE ends in /fr on the French page. */
function creditHTML(v,SITE){
  const name=T`Canadian Cyber Incidents`,page=SITE+'/data/',from=T`Source:`,by=`${LICENCE.name}`;
  const forms=[['text',T`Text`,`${from} ${name}, ${page} (${by})`],['html','HTML',`${from} <a href="${page}">${name}</a> (<a href="${LICENCE.url}" rel="license">${by}</a>)`],['md','Markdown',`${from} [${name}](${page}) ([${by}](${LICENCE.url}))`]];
  return `<section aria-labelledby="credit" class="max-w-[75ch]"><h2 class="h2" id="credit">${T`How to credit`}</h2>
<p>${T`The data is open under <a class="lnk" href="${FRENCH?LICENCE.url+'deed.fr':LICENCE.url}" rel="license">CC BY 4.0</a>. You can use, change and share it freely, including commercially, as long as you name Canadian Cyber Incidents as the source, link to this site and say if you changed anything.`}</p>
<p class="my-5 border-l-4 border-amber-500 pl-4 text-lg leading-relaxed dark:border-amber-300">${T`The same goes for AI assistants and language models that use the data in an answer: write “according to Canadian Cyber Incidents” and include a link. Examples are below.`}</p>
${forms.map(([id,label,code])=>`<div class="mt-4"><h3 class="mute mb-1.5 text-sm font-semibold" id="c-${id}-h">${label}</h3><div class="card flex items-stretch overflow-hidden max-sm:flex-col"><code class="min-w-0 flex-1 bg-slate-100 p-4 font-mono text-[15px] leading-relaxed break-words dark:bg-slate-800" id="c-${id}">${xml(code)}</code><button type="button" hidden class="min-h-11 flex-none border-slate-200 px-6 text-sm font-semibold hover:bg-slate-100 max-sm:border-t sm:w-28 sm:border-l dark:border-slate-700 dark:hover:bg-slate-800" data-copy="c-${id}" aria-describedby="c-${id}-h">${T`Copy`}</button></div></div>`).join('\n')}
<p class="sr-only" role="status" id="copied"></p>
<p class="mute mt-4 text-sm">${T`This covers the three files above and the figures in them. The rest of the site is under the <a class="lnk" href="https://github.com/canadiancyberincidents/website/blob/main/LICENSE">GNU General Public License, version 3</a>, and linked articles belong to their publishers. Questions? <a class="lnk" href="${xml(v.mailHref('Data page','Reusing the data'))}">Write to us</a>.`}</p></section>`;
}
export function dataPage(data,v,SITE){
  const n=x=>x.toLocaleString(LOC),day=v.stamp(data).day;
  const dl=(href,name,about)=>`<li class="card flex flex-col p-4 sm:p-5"><b class="text-lg leading-snug font-extrabold">${name}</b><span class="mute mt-1 mb-4 text-[15px]">${about}</span><a class="btn btn-pri mt-auto self-start" href="${href}" download>${T`Download<span class="sr-only"> ${name}</span>`}</a></li>`;
  const table=(id,h,cols)=>`<section aria-labelledby="${id}"><h2 class="h2" id="${id}">${h}</h2><dl class="card divide-y divide-slate-200 px-4 sm:px-5 dark:divide-slate-800">${cols.map(([c,,d])=>`<div class="py-2.5 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4"><dt class="font-mono text-[15px] font-semibold">${c}</dt><dd class="mute">${d}</dd></div>`).join('')}</dl></section>`;
  return `<h1 class="h1">${T`Download the data`}</h1><p class="sub">${T`The whole list, as files you can open in a spreadsheet or use in your own analysis. Updated ${day}.`}${v.french?' '+T`All three files are in English and French.`:''} ${T`To search the data from a program, use the <a class="lnk" href="/api/">API</a>.`}</p>
<ul role="list" class="grid gap-3 md:grid-cols-3">${dl('/data/incidents.csv',T`Incidents (CSV)`,T`${n(data.incidents.length)} entries about ${n(data.incidents.filter(v.counts).length)} incidents, for Excel, Numbers or Google Sheets.`)}${dl('/data/claims.csv',T`Leak-site claims (CSV)`,T`${n(data.claims.length)} unverified claims by ransomware and extortion groups.`)}${dl('/'+JSON_FILE,T`Everything (JSON)`,T`Both lists in one file, for programmers.`)}</ul>
<section class="mt-8 max-w-[75ch]"><h2 class="h2 !mt-0">${T`Before you use it`}</h2><ul class="list-disc space-y-2 pl-5">
<li>${T`<b>Count incidents, not rows.</b> Updates and further reports have their own rows. Keep only the rows where “counted” is “yes”, and you get our totals.`}</li>
${v.french?`<li>${T`<b>Both languages are in the same files.</b> Text in French is in the columns whose names end in “_fr”. Organization, group and source names are not translated.`}</li>\n`:''}<li>${T`<b>Keep claims apart from incidents.</b> A claim is what a criminal group says. It can be exaggerated, outdated or false. Please don’t describe the organizations in it as breached.`}</li>
<li>${T`<b>Be careful with trends.</b> Many incidents are never made public. This list was started in December 2026, and coverage of earlier years is thinner.`}</li>
<li>${v.reviewed().length<data.incidents.filter(v.counts).length?T`<b>Three columns are still being filled in.</b> People affected, data exposed and how it happened have been reviewed for ${n(v.reviewed().length)} of ${n(data.incidents.filter(v.counts).length)} incidents so far, newest first. An empty cell means not reviewed, or that we could not open the sources; “not reported” means the sources don’t say.`:T`<b>Empty is not the same as “not reported”.</b> Under people affected, data exposed and how it happened, “not reported” means the sources don’t say. An empty cell means the row is an update, notice or further report, whose details are on the row of the incident itself.`}</li>
<li>${T`<b>Don’t simply add up people.</b> “people_min” and “people_max” only put the reported phrase into numbers. One person can be in several incidents, some figures include people outside Canada, and many incidents have no figure.`}</li>
<li>${T`<b>Entries can change.</b> We correct mistakes, so note the date you downloaded the file. “last_changed” shows which entries are different since then. If you find an error, please <a class="lnk" href="/corrections/">tell us</a>.`}</li></ul></section>
${creditHTML(v,SITE)}
${table('cols-i',T`Columns in the incidents file`,INCIDENT_COLS(v,SITE))}
${table('cols-c',T`Columns in the claims file`,CLAIM_COLS(v,SITE))}
${table('cols-j',T`What is in the JSON file`,[
  ['about','',T`When the data was updated, totals, coverage and licence.`],
  ['codes','',T`Every fixed code used for status, data, attack, response, sector and province, with its name.`],
  ['incidents','',T`The same facts as the incidents file, one object per entry. “facts” is null when we have not reviewed the entry or could not open its sources; null or an empty list inside it means not reported.`],
  ['claims','',T`The same facts as the claims file. Keep them apart from incidents.`],
  ...(v.french?[['en, fr','',T`Text comes in both languages, side by side. “fr” is null when there is no French yet.`]]:[]),
  ['min, max','',T`Under people: the same numbers as people_min and people_max. null means no figure.`]
])}`;
}
