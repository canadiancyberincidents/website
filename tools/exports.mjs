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
<title>${xml(f.file==='feed.xml'?T`Canadian cyber incidents`:T`Canadian cyber incidents: ${f.name}`)}</title><link>${SITE}${f.page||'/'}</link><atom:link href="${SITE}/${f.file}" rel="self" type="application/rss+xml"/>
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
export const INCIDENT_COLS=(v,SITE)=>[
  ['date',i=>i.approx?i.date.slice(0,7):i.date,T`Day discovered or first publicly reported. Only the month when the day is unknown.`],
  ['organization',i=>i.org,T`Organization affected.`],
  ['title',i=>i.title,T`Short headline, in our words.`],
  ['summary',i=>i.summary,T`One line of detail. Empty when we have only the headline.`],
  ...(v.french?[['title_fr',i=>i.title_fr,T`French headline. Empty when it has not been translated yet.`],['summary_fr',i=>i.summary_fr,T`French line of detail. Empty when it has not been translated yet.`]]:[]),
  ['sector',i=>i.sector,T`Sector label.`],
  ['sector_page',i=>v.sectorName(v.sectorOf(i.sector)),T`The broader sector used in our totals.`],
  ['province',i=>i.province,T`Two-letter code. Empty for national or foreign organizations.`],
  ['status',i=>i.status,T`confirmed, affects (foreign company, Canadians affected), accidental, update or notice.`],
  ['counted',i=>v.counts(i)?'yes':'no',T`Whether the entry adds to our totals. Updates, notices and further reports do not.`],
  ['incident_page',i=>SITE+v.incidentUrl(v.mainOf(i)),T`Address of the incident’s page. Entries about the same incident share it.`],
  ['people_affected',i=>v.hasFacts(i)?i.facts.people||'not reported':'',T`How many people, as reported. Empty for entries we have not reviewed yet.`],
  ['data_exposed',i=>v.hasFacts(i)?v.dataText(i.facts).join('; ')||'not reported':'',T`Kinds of information that were or may have been exposed.`],
  ['how',i=>v.hasFacts(i)?v.ATTACK[i.facts.attack]||'not reported':'',T`How it happened, as reported.`],
  ['sources',i=>i.sources.map(s=>s.url).join(' '),T`Links to the sources, separated by spaces.`]
];
export const CLAIM_COLS=(v,SITE)=>[
  ['date',c=>c.date,T`Day a tracker first saw the claim. Some early dates are approximate.`],
  ['organization',c=>c.org,T`Organization named, as the group or tracker wrote it.`],
  ['group',c=>c.group,T`Ransomware or extortion group making the claim.`],
  ['sector',c=>c.sector,T`The tracker’s sector label.`],
  ['sector_page',c=>v.sectorName(v.sectorOf(c.sector)),T`The broader sector used in our totals.`],
  ['response',c=>c.response?.status,T`What the organization has said in public, if we found it: disputed, investigating or confirmed; or false.`],
  ['response_source',c=>c.response?.source.url,T`Link to that response.`],
  ['related_incident',c=>{const m=c.related&&v.mainOf(c);return m?SITE+v.incidentUrl(m):''},T`Page of a reported incident the claim may be about.`],
  ['source',c=>c.sources[0].url,T`Link to the tracker or report.`]
];
export const csvFiles=(data,v,SITE)=>({'data/incidents.csv':csv(INCIDENT_COLS(v,SITE),data.incidents),'data/claims.csv':csv(CLAIM_COLS(v,SITE),data.claims)});
export function dataPage(data,v,SITE){
  const n=x=>x.toLocaleString(LOC),day=v.stamp(data).day;
  const dl=(href,name,about)=>`<li class="card flex flex-col p-4 sm:p-5"><b class="text-lg leading-snug font-extrabold">${name}</b><span class="mute mt-1 mb-4 text-[15px]">${about}</span><a class="btn btn-pri mt-auto self-start" href="${href}" download>${T`Download<span class="sr-only"> ${name}</span>`}</a></li>`;
  const table=(id,h,cols)=>`<section aria-labelledby="${id}"><h2 class="h2" id="${id}">${h}</h2><dl class="card divide-y divide-slate-200 px-4 sm:px-5 dark:divide-slate-800">${cols.map(([c,,d])=>`<div class="py-2.5 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4"><dt class="font-mono text-[15px] font-semibold">${c}</dt><dd class="mute">${d}</dd></div>`).join('')}</dl></section>`;
  return `<h1 class="h1">${T`Download the data`}</h1><p class="sub">${T`The whole list, as files you can open in a spreadsheet or use in your own analysis. Updated ${day}.`}</p>
<ul role="list" class="grid gap-3 md:grid-cols-3">${dl('/data/incidents.csv',T`Incidents (CSV)`,T`${n(data.incidents.length)} entries about ${n(data.incidents.filter(v.counts).length)} incidents, for Excel, Numbers or Google Sheets.`)}${dl('/data/claims.csv',T`Leak-site claims (CSV)`,T`${n(data.claims.length)} unverified claims by ransomware and extortion groups.`)}${dl('/incidents.json',T`Everything (JSON)`,T`Both lists in one file, for programmers. The project’s README describes the format.`)}</ul>
<section class="mt-8 max-w-[75ch]"><h2 class="h2 !mt-0">${T`Before you use it`}</h2><ul class="list-disc space-y-2 pl-5">
<li>${T`<b>Count incidents, not rows.</b> Updates and further reports have their own rows. Keep only the rows where “counted” is “yes”, and you get our totals.`}</li>
<li>${T`<b>Keep claims apart from incidents.</b> A claim is what a criminal group says. It can be exaggerated, outdated or false. Please don’t describe the organizations in it as breached.`}</li>
<li>${T`<b>Be careful with trends.</b> Many incidents are never made public. This list was started in December 2026, and coverage of earlier years is thinner.`}</li>
<li>${T`<b>Three columns are still being filled in.</b> People affected, data exposed and how it happened have been reviewed for ${n(v.reviewed().length)} of ${n(data.incidents.filter(v.counts).length)} incidents so far, newest first. An empty cell means not reviewed, or that we could not open the sources; “not reported” means the sources don’t say.`}</li>
<li>${T`<b>Entries can change.</b> We correct mistakes, so note the date you downloaded the file. If you find an error, please <a class="lnk" href="/corrections/">tell us</a>.`}</li></ul>
<h2 class="h2">${T`How to credit it`}</h2><p>${T`Canadian cyber incidents, canadiancyberincidents.com, data updated ${day}.`}</p>
<p class="mt-3">${T`You are welcome to quote figures and link to pages with that credit. The data and the rest of the site are licensed under the <a class="lnk" href="https://github.com/canadiancyberincidents/website/blob/main/LICENSE">GNU General Public License, version 3</a>. You can use, change and share them. If you share a copy or a changed version, it must stay under the same licence. Linked articles belong to their publishers. Questions? <a class="lnk" href="${xml(v.mailHref('Data page','Reusing the data'))}">Write to us</a>.`}</p></section>
${table('cols-i',T`Columns in the incidents file`,INCIDENT_COLS(v,SITE))}
${table('cols-c',T`Columns in the claims file`,CLAIM_COLS(v,SITE))}`;
}
