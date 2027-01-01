/* Turns profiles/<slug>.json into the HTML of a group's profile. Every [[key]] becomes a numbered footnote, in order of first use.
   One template serves well-documented and barely documented groups: a section with no data is left out, and gaps are stated. */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* How strong the evidence is. Index = number of bars filled. */
/* T`...` gives the French text when assets/fr.js was loaded first; see the top of assets/views.js. */
const FRENCH=!!globalThis.T,T=globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s);
const LOC=FRENCH?'fr-CA':'en-CA',one=n=>FRENCH?n<2:n===1;
const EVID=[[T`No source`,T`no source found`],[T`Unverified`,T`one unverified claim or report`],[T`Reported`,T`press reports or leak-site trackers`],[T`Researched`,T`a security firm’s own findings`],[T`Official`,T`a government or police statement`]];
/* French writes the first of the month as 1er. */
export const long=d=>{const t=new Date(d+'T12:00Z').toLocaleDateString(LOC,{dateStyle:'long',timeZone:'UTC'});return FRENCH?t.replace(/^1(?=\s)/,'1er'):t};
/* The tracker's own pages disagree by a few percent on large totals, so those are rounded. */
const about=n=>n>=1000?T`About ${(Math.round(n/100)*100).toLocaleString(LOC)}`:n>=100?T`About ${Math.round(n/10)*10}`:String(n);
/* live: {fig,checked,url,ca,caLatest}. Figures that change by themselves: from profiles/figures.json (tools/update-figures.mjs) and incidents.json. */
/* p.english: there is no French version of this profile yet, so its text is marked as English. */
export function profileHTML(p,back,name,live){
  const en=h=>p.english&&h?`<span lang="en">${h}</span>`:h,say=s=>en(esc(s));
  const order=[],uses={};
  for(const k of['reviewed','level','kind','lede','facts','stateh','state','statep','findings','unknown','sources'])if(!p[k])throw Error(`${p.group}: profile has no "${k}"`);
  if(p.group!==name)throw Error(`Profile for "${p.group}" is filed under "${name}"`);
  if(p.state.length!==5||p.state.some(s=>!['yes','part','none'].includes(s[1])))throw Error(`${name}: "state" needs five rows marked yes, part or none`);
  if(p.findings.some(f=>!EVID[f[3]]))throw Error(`${name}: each finding needs an evidence level from 0 to 4`);
  for(const[k,s]of Object.entries(p.sources))if(s.length!==5||!s[4].startsWith('https://'))throw Error(`${name}: source "${k}" needs five fields and an https link`);
  const note=k=>{
    if(!p.sources[k])throw Error(`${p.group}: no source "${k}"`);
    if(!order.includes(k))order.push(k);
    const n=order.indexOf(k)+1,u=(uses[k]=(uses[k]||0)+1);
    return `\u2060<sup class="fn"><a id="r-${k}-${u}" href="#s-${k}" title="${esc(p.sources[k][0]+', '+p.sources[k][2])}"><span class="sr-only">${T`Source`} </span>${n}</a></sup>`;
  };
  const t=s=>en(esc(s).replace(/&lt;(\/?)b&gt;/g,'<$1b>').replace(/\[\[([\w-]+)\]\]/g,(_,k)=>note(k)));
  const nav=[],f=live.fig,auto=[];
  if(f){
    p.sources={...p.sources,trackerlist:['Ransomware.live',T`List of ransomware groups`,T`Checked ${long(live.checked)}`,T`Leak-site tracker`,live.url]};
    auto.push([T`Latest victim on trackers`,long(f.latest)+'[[trackerlist]]'],[T`Victims listed worldwide`,(f.recent?T`${about(f.total)}, ${f.recent.toLocaleString(LOC)} in the last 30 days`:T`${about(f.total)}, none in the last 30 days`)+'[[trackerlist]]']);
  }
  auto.push([T`Canadian claims on this site`,T`${live.ca}, latest ${long(live.caLatest)}`]);
  const sec=(id,label,h,body)=>{nav.push([id,label]);return `<section aria-labelledby="${id}" class="mt-12 lg:mt-16"><h2 id="${id}" class="ph2">${h}</h2>${body}</section>`};
  const plainT=s=>esc(s).replace(/\[\[([\w-]+)\]\]/g,(_,k)=>note(k));
  const row='border-t border-slate-200 py-4 first:border-0 first:pt-0 last:pb-0 dark:border-slate-800';

  const hero=`<div class="phero"><div class="wrap pt-5 pb-8 lg:pb-12">${back}<div class="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14"><div><h1 class="text-5xl leading-none font-extrabold tracking-tight break-words outline-none sm:text-6xl lg:text-7xl">${esc(name)}</h1><p class="mt-3 text-lg font-semibold text-amber-300">${say(p.kind)}</p><p class="mt-5 max-w-[34rem] text-lg leading-relaxed text-pretty">${t(p.lede)}</p></div><dl class="grid content-start sm:grid-cols-2 sm:gap-x-8">${[...p.facts.map(([a,b])=>[say(a),t(b)]),...auto.map(([a,b])=>[a,plainT(b)])].map(([a,b])=>`<div class="border-t border-slate-600 py-3"><dt class="text-sm text-slate-300">${a}</dt><dd class="mt-0.5 font-bold text-pretty">${b}</dd></div>`).join('')}</dl></div></div></div>`;

  const mark={yes:'bg-amber-300 text-slate-900',part:'border-2 border-dashed border-slate-500 dark:border-slate-400',none:'border border-slate-300 dark:border-slate-700'};
  const word={yes:T`Yes`,part:T`Partly`,none:T`Not found`};
  const state=sec('state',T`State ties`,say(p.stateh),`<ol role="list" class="mt-5 grid gap-2 lg:grid-cols-5">${p.state.map(([a,m,b])=>`<li class="rounded-xl p-4 ${mark[m]}"><span class="block text-sm ${m==='yes'?'':'mute'}">${p.english?esc(T(a)):esc(a)}</span><b class="block text-xl font-extrabold">${word[m]}</b>${b?`<span class="mt-1.5 block text-[15px] leading-snug ${m==='yes'?'onamber':'mute'}">${t(b)}</span>`:''}</li>`).join('')}</ol><div class="mt-5 grid gap-x-10 gap-y-3 lg:grid-cols-2">${p.statep.map(x=>`<p class="max-w-[68ch]">${t(x)}</p>`).join('')}</div>`);

  const meter=n=>`<span class="flex items-center gap-2.5"><span class="flex gap-1" aria-hidden="true">${[1,2,3,4].map(i=>`<i class="bar h-4 w-2 rounded-sm ${i<=n?'bg-slate-900 dark:bg-amber-300':'bg-slate-300 dark:bg-slate-700'}"></i>`).join('')}</span><span class="text-sm font-semibold">${EVID[n][0]}</span></span>`;
  const find=sec('findings',T`Key questions`,T`Key questions, and how good the evidence is`,`<dl class="mt-5 border-t-2 border-slate-900 dark:border-slate-300">${p.findings.map(([q,a,d,n])=>`<div class="grid gap-x-8 gap-y-1.5 border-b border-slate-300 py-5 md:grid-cols-[13rem_minmax(0,1fr)_9rem] dark:border-slate-700"><dt class="mute md:pt-1">${say(q)}</dt><dd><b class="block text-xl leading-snug font-extrabold">${say(a)}</b>${d?`<span class="mt-1 block max-w-[66ch]">${t(d)}</span>`:''}</dd><dd class="mt-1.5 md:mt-1.5"><span class="sr-only">${T`Evidence:`} </span>${meter(n)}</dd></div>`).join('')}</dl><p class="mute mt-3 max-w-[90ch] text-sm">${T`Bars show the best kind of source behind each answer, not how sure we are.`} ${EVID.slice(1).reverse().map(([a,b])=>`<b>${a}</b>: ${b}`).join('. ')}.</p>`);

  const checks=p.checks?sec('checks',T`What to check`,T`What to check in your own organization`,`<p class="mt-2 max-w-[72ch]">${T`The questions are ours. The reason behind each comes from the source cited.`}</p><ol class="mt-5 grid gap-x-10 md:grid-cols-2">${p.checks.map(([h,d])=>`<li class="border-t border-slate-300 py-4 dark:border-slate-700"><h3 class="text-lg leading-snug font-extrabold text-pretty">${say(h)}</h3><p class="mute mt-1.5">${t(d)}</p></li>`).join('')}</ol>`):'';

  const canada=p.thin?'':sec('canada',T`In Canada`,T`In Canada`,'<div id="ca-charts"></div>');

  let prev='';
  const tech=p.tech?sec('methods',T`Methods`,T`How it attacks`,`<p class="mt-2 max-w-[80ch]">${t(p.technote)}</p><div class="card mt-5 p-4 sm:p-5"><table class="block w-full text-left lg:table"><thead class="sr-only lg:not-sr-only"><tr class="mute text-sm"><th scope="col" class="pr-6 pb-3 font-semibold">${T`Stage`}</th><th scope="col" class="pr-6 pb-3 font-semibold">${T`Technique`}</th><th scope="col" class="pb-3 font-semibold">${T`What was seen`}</th></tr></thead><tbody class="block lg:table-row-group">${p.tech.map(([st,id,nm,d])=>{const same=st===prev;prev=st;return `<tr class="block border-t border-slate-200 py-3.5 first:border-0 first:pt-0 last:pb-0 lg:table-row lg:first:border-t dark:border-slate-800"><th scope="row" class="block pr-6 align-top font-extrabold lg:table-cell lg:w-[11rem] lg:py-3.5"><span class="${same?'lg:sr-only':''}">${say(st)}</span></th><td class="block pr-6 align-top lg:table-cell lg:w-[19rem] lg:py-3.5"><span class="font-semibold">${say(id)}</span><span class="mute block text-sm">${say(nm)}</span></td><td class="mt-1 block align-top lg:table-cell lg:py-3.5">${t(d)}</td></tr>`}).join('')}</tbody></table></div>`):'';

  const time=p.events?sec('history',T`History`,T`History`,`<ol role="list" class="mt-5 ml-1.5">${p.events.map(([w,d])=>`<li class="relative border-l-2 border-slate-300 pb-6 pl-6 last:pb-0 md:grid md:grid-cols-[9rem_minmax(0,1fr)] md:gap-4 dark:border-slate-700"><i class="bar absolute top-1.5 -left-[7px] size-3 rounded-full bg-slate-900 dark:bg-amber-300" aria-hidden="true"></i><b class="block">${say(w)}</b><p class="max-w-[68ch]">${t(d)}</p></li>`).join('')}</ol>`):'';

  const att=p.attacks?sec('attacks',T`Notable attacks`,T`Notable attacks: what is confirmed, and what is only claimed`,`<p class="mt-2 max-w-[72ch]">${T`“Confirmed” means the organization, a regulator or the police reported an attack. That does not always mean they named ${esc(name)}, so each entry says where the link comes from.`}</p><ul role="list" class="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">${p.attacks.map(([o,w,c,q])=>`<li class="card flex flex-col p-4 sm:p-5"><h3 class="text-lg leading-snug font-extrabold">${say(o)}</h3><p class="mute text-sm">${say(w)}</p><p class="mt-3 mb-4">${t(c)}</p><p class="mute mt-auto border-t border-dashed border-slate-400 pt-3 text-[15px] dark:border-slate-600"><b>${T`Link to ${esc(name)}:`}</b> ${t(q)}</p></li>`).join('')}</ul>`):'';

  const unk=sec('unknown',T`Open questions`,p.thin?T`What we could not confirm`:T`What is disputed or unknown`,`<ul role="list" class="mt-5 grid gap-x-10 md:grid-cols-2">${p.unknown.map(x=>`<li class="border-t border-slate-300 py-4 dark:border-slate-700"><p>${t(x)}</p></li>`).join('')}</ul>${p.looked?`<p class="mute mt-3 max-w-[80ch]">${T`We searched for: ${p.looked.map(x=>say(x.toLowerCase())).join(', ')}. Have a public source we missed? <a class="lnk" href="/submit/">Send it to us</a>.`}</p>`:''}`);

  const claims=sec('claims',T`Canadian claims`,T`Canadian organizations it has named`,'<div id="ca-list"></div>');
  const unused=Object.keys(p.sources).filter(k=>!order.includes(k));if(unused.length)throw Error(`${p.group}: unused sources ${unused}`);
  const src=sec('sources',T`Sources (${order.length})`,T`Sources`,`<p class="mute mt-2 max-w-[72ch]">${T`The small numbers in the text point to these sources. We last checked them on ${esc(p.reviewedText)}.`}</p><ol class="mt-5 list-decimal gap-x-12 pl-8 text-[15px] marker:font-bold lg:columns-2">${order.map(k=>{const[a,b,d,y,u]=p.sources[k];return `<li id="s-${k}" class="mb-3 break-inside-avoid scroll-mt-36 rounded target:bg-amber-100 dark:target:bg-slate-800"><a class="lnk" href="${esc(u)}">${esc(b)}</a><span class="mute block text-sm">${esc(a)} · ${esc(d)} · ${esc(y)} <a class="ml-1 underline" href="#r-${k}-1">${T`Back to text<span class="sr-only"> where source ${order.indexOf(k)+1} is first cited</span>`}</a></span></li>`}).join('')}</ol>`);

  const bar=`<nav aria-label="${T`On this page`}" class="pnav"><ul role="list" class="wrap flex gap-1 overflow-x-auto">${nav.map(([id,l])=>`<li class="flex-none"><a class="flex min-h-12 items-center px-3 text-[15px] font-semibold whitespace-nowrap no-underline first:pl-0 hover:underline" href="#${id}">${esc(l)}</a></li>`).join('')}</ul></nav>`;
  const only=p.english?`<div class="card mt-6 px-4 py-3"><p>${T`This profile is available in English only for now.`}</p></div>`:'';
  return `${hero}${bar}${only}${state}${find}${checks}${canada}${tech}${time}${att}${unk}${claims}${src}`;
}
