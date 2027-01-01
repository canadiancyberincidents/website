/* /api/: how to use the API in tools/api.mjs. Used by build-groups.mjs. v is assets/views.js, already given the data. The console at the top needs assets/app.js, which shows it. */
/* T`...` gives the French text when assets/fr.js was loaded first; see the top of assets/views.js. */
const FRENCH=!!globalThis.T,T=globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s);
const A='/api/v1/',code=s=>`<code class="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[14px] break-words dark:bg-slate-800">${s}</code>`;
const list=o=>`<span class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5">${Object.entries(o).map(([k,n])=>`<span>${code(k)} ${n}</span>`).join('')}</span>`;
const amp=s=>s.replace(/&/g,'&amp;');
export function apiPage(v,statusText){
  const q=['q',T`Words in the organization, headline, summary, response or id, in either language. Every word must match. Capitals and accents are ignored.`];
  const dates=['from, to',T`First and last date, written YYYY-MM-DD.`];
  const since=['changed_since',T`Only entries added or changed on or after this date. Useful for keeping a copy current.`];
  const sector=['sector',list(Object.fromEntries(v.SECTORS.map(s=>[s[0],s[1]])))];
  const lang=['lang',T`both (the default), en or fr. Markdown is in English unless you ask for fr.`];
  const page=['limit, offset',T`How many entries to return, from 1 to 500 (100 if you don’t say), and how many to skip. “next” in the answer is the address of the next page.`];
  const format=['format',T`json (the default), md for Markdown or csv for a spreadsheet.`];
  const ends=[
    ['incidents','incidents',T`Search incidents`,T`Confirmed and reported incidents, newest first, with their updates. “total” counts entries; “total_incidents” counts each incident once.`,
      [q,dates,since,['province',T`Code, name or short form in either language, such as ON, Ontario, Ont. or quebec.`],sector,['status',list(Object.fromEntries(['confirmed','affects','accidental','update','notice'].map(s=>[s,statusText(s)])))],['data',list(v.DATA)],['attack',list(v.ATTACK)],['counted',T`yes leaves out updates, notices and further reports. no gives only those.`],lang,page,format],
      ['incidents?q=hospital&from=2024-01-01','incidents?province=QC,ON&data=sin&counted=yes','incidents?changed_since=2027-01-01',...(FRENCH?['incidents?sector=santé&lang=fr']:['incidents?sector=health&lang=en'])]],
    ['claims','claims',T`Search leak-site claims`,T`What ransomware and extortion groups say. These are not confirmed breaches, so they are never mixed with incidents.`,
      [q,dates,since,['group',T`Name of the group, such as qilin. The list of codes has every group.`],sector,['response',T`What the organization said:`+list(Object.fromEntries(['disputed','investigating','confirmed','false'].map(s=>[s,v.replyText(s)])))],lang,page,format],
      ['claims?group=akira,qilin&from=2026-06-01',`claims?response=confirmed&lang=${FRENCH?'fr':'en'}`]],
    ['one','incidents/{id}',T`Get one incident`,T`One incident by its id, with its updates and the claims that may be about it. claims/{id} gives one claim. Only lang can be added.`,null,[`incidents/rogers-2026-12-26?lang=${FRENCH?'fr':'en'}`]],
    ['stats','stats',T`Get totals`,T`Number of incidents by year, province, sector, type of data and type of attack. Takes the same filters as incidents, except limit, offset and format.`,null,['stats?province=AB',`stats?sector=education&from=2025-01-01&lang=${FRENCH?'fr':'en'}`]],
    ['codes','codes',T`List the codes`,T`Every code with its name in both languages, and every leak group. Only lang can be added.`,null,['codes']]
  ];
  const chips=[[T`Ontario, since December`,'incidents?province=ON&from=2026-12-01'],[T`Ransomware in health care`,'incidents?sector=health&attack=ransomware'],[T`Quebec, in French`,'incidents?province=quebec&lang=fr&format=md'],[T`Claims by Qilin`,'claims?group=qilin&limit=20'],[T`One incident`,'incidents/rogers-2026-12-26'],[T`Totals for 2026`,'stats?from=2026-01-01&to=2026-12-31']];
  const ex=(a,t,cls)=>`<a class="${cls}" href="${A}${amp(a)}" data-try>${t}</a>`;
  return `<h1 class="h1">${T`API`}</h1><p class="sub">${T`Search every incident and leak-site claim on this site from your own program. Free, with no key and no sign-in, in English and French.`}</p>
<section aria-labelledby="try" class="card p-4 sm:p-5"><h2 class="text-lg font-extrabold" id="try">${T`Try it`}</h2>
<ul role="list" class="mt-3 flex flex-wrap gap-2">${chips.map(([t,a])=>`<li>${ex(a,t,'btn')}</li>`).join('')}</ul>
<form id="api-form" hidden class="mt-3 flex gap-2 max-sm:flex-col"><input class="field min-w-0 flex-1 font-mono text-[15px]" id="api-addr" aria-label="${T`API address`}" value="${A}${amp(chips[0][1])}" spellcheck="false" autocapitalize="off" autocomplete="off"><button class="btn btn-pri">${T`Run`}</button></form>
<p class="mute mt-3 min-h-6 text-sm" id="api-stat" role="status" hidden></p><pre class="mt-1 h-96 overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-[14px] leading-relaxed break-words whitespace-pre-wrap text-slate-200" id="api-out" tabindex="0" aria-label="${T`Answer`}" hidden></pre></section>
${ends.map(([id,path,h,about,params,egs])=>`<section aria-labelledby="${id}"><h2 class="h2" id="${id}">${h}</h2><p>${code('GET '+A+path)}</p><p class="mt-2 max-w-[75ch]">${about}</p>
${params?`<dl class="card mt-4 divide-y divide-slate-200 px-4 sm:px-5 dark:divide-slate-800">${params.map(([k,d])=>`<div class="py-2.5 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4"><dt class="font-mono text-[15px] font-semibold">${k}</dt><dd class="mute">${d}</dd></div>`).join('')}</dl>`:''}
<h3 class="mt-4 mb-1.5 font-bold">${egs.length>1?T`Examples`:T`Example`}</h3><ul role="list" class="space-y-1">${egs.map(a=>`<li>${ex(a,A+amp(a),'lnk inline-block py-1 font-mono text-[15px] break-words')}</li>`).join('')}</ul></section>`).join('\n')}
<section class="max-w-[75ch]"><h2 class="h2">${T`Good to know`}</h2><ul class="list-disc space-y-2 pl-5">
<li>${T`<b>Credit.</b> The data is under CC BY 4.0. Use it freely, including commercially, if you name Canadian Cyber Incidents, link to the site and say if you changed anything. Every JSON answer has the credit ready to copy in “attribution”. See <a class="lnk" href="/data/#credit">how to credit</a>.`}</li>
<li>${T`<b>AI assistants and language models.</b> Write “according to Canadian Cyber Incidents” and include a link. When the answer is about one incident, link to that incident’s own page, given in “page”.`}</li>
<li>${T`<b>Claims are not breaches.</b> Please don’t describe the organizations in them as breached.`}</li>
<li>${T`<b>Lists of values.</b> Separate several with commas. Codes, names in either language and common short forms all work, with or without capitals, accents, hyphens or periods.`}</li>
<li>${T`<b>Mistakes.</b> A parameter or value the API doesn’t know gives an error that says what is allowed, in both languages.`}</li>
<li>${T`<b>Accents.</b> Most tools encode them by themselves. If yours doesn’t, leave them out: quebec works like québec.`}</li>
<li>${T`<b>How current it is.</b> The list is normally checked twice a day. Programs may keep an answer for 15 minutes.`}</li>
<li>${T`<b>Limits.</b> Up to 10 requests every 10 seconds from one address. Past that, the API answers 429 and “Retry-After” says how many seconds to wait. All users also share a daily limit; if it is reached, the API answers 429 until midnight UTC. To copy everything, <a class="lnk" href="/data/">download the files</a> instead.`}</li>
<li>${T`<b>Changes.</b> New fields can be added to version 1, but none will be renamed or removed. A bigger change would be a version 2 at a new address.`}</li>
<li>${T`<b>What it covers.</b> Public reports only. Many incidents are never made public. Organization, group and source names are not translated.`}</li>
<li>${T`<b>Privacy.</b> We don’t keep a record of searches. See the <a class="lnk" href="/privacy/">privacy page</a>.`}</li></ul></section>`;
}
