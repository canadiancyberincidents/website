/* Turns incidents.json into the HTML of /map/: the heat map of Canada and one card per province and territory.
   provinces.json holds the outlines: Natural Earth 1:50m admin-1 boundaries (public domain), simplified, Lambert conformal conic.
   population.json holds Statistics Canada's quarterly estimates, for the rates. */
const PROV={AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>n.toLocaleString('en-CA');
/* Colour steps. The colours themselves are .m0 to .m5 in site.css. */
const STEPS=[[0,'0'],[1,'1–4'],[5,'5–14'],[15,'15–49'],[50,'50–99'],[100,'100+']];
const step=n=>STEPS.findLastIndex(([from])=>n>=from);
/* Steps for incidents per 100,000 people. With fewer than FEW incidents one more would swing the rate, so those are left grey and starred. */
const FEW=5,RSTEPS=[[0,`Fewer than ${FEW} incidents*`],[0,'Under 1'],[1,'1–1.4'],[1.5,'1.5–1.9'],[2,'2–2.9'],[3,'3+']];
const round=x=>Math.round(x*10)/10;
/* Where each label goes. Inside: centre of the label. Outside: text start, then the ends of its leader line. */
const INSIDE={YT:[102,300],NT:[245,350],NU:[412,385],BC:[112,505],AB:[203,565],SK:[297,600],MB:[393,610],ON:[560,695],QC:[708,580]};
const OUTSIDE={NL:[925,505,'M872 536L917 510'],PE:[958,671,'M880 674L950 671'],NS:[950,756,'M902 732L942 749'],NB:[792,822,'M822 742L818 794']};

function stats(data,pop,views){
  if(Object.keys(PROV).some(c=>!(pop.people[c]>0))||Object.values(pop.people).reduce((a,b)=>a+b,0)!==pop.canada)throw Error('population.json: the provinces and territories do not add up to the figure for Canada');
  const conf=data.incidents.filter(views.counts),years=[...new Set(conf.map(i=>i.date.slice(0,4)))].sort(),now=data.updated.slice(0,4);
  const rows=Object.entries(PROV).map(([code,name])=>{
    const l=conf.filter(i=>i.province===code),sec={};
    l.forEach(i=>{const s=views.sectorName(views.sectorOf(i.sector));sec[s]=(sec[s]||0)+1});
    const top=Math.max(0,...Object.values(sec)),tops=Object.keys(sec).filter(s=>sec[s]===top).sort();
    const rate=round(l.length/pop.people[code]*1e5),few=l.length<FEW;
    return{code,name,n:l.length,step:step(l.length),rate:rate.toFixed(1)+(few?'*':''),few,rstep:few?0:RSTEPS.findLastIndex(([from])=>rate>=from),byYear:years.map(y=>l.filter(i=>i.date.startsWith(y)).length),thisYear:l.filter(i=>i.date.startsWith(now)).length,lastYear:l.filter(i=>i.date.startsWith(String(now-1))).length,top,tops,latest:l.reduce((a,b)=>!a||b.date>a.date?b:a,null)};
  }).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  rows.forEach(r=>{if(r.latest)r.latestUrl=views.incidentUrl(r.latest)});
  const placed=rows.reduce((t,r)=>t+r.n,0);
  return{rows,years,now,placed,unplaced:conf.length-placed,claims:data.claims.length,all:round(placed/pop.canada*1e5).toFixed(1)};
}
const day=i=>{const[y,m,d]=i.date.split('-').map(Number);return i.approx?`${MON[m-1]} ${y}`:`${MON[m-1]} ${d}, ${y}`};
const incidents=n=>`${num(n)} ${n===1?'incident':'incidents'}`;

function svg(rows,outlines,now){
  const by=Object.fromEntries(rows.map(r=>[r.code,r]));
  const shapes=rows.map(r=>`<a href="#${r.code}" class="mreg m${r.step} r${r.rstep}" aria-label="${esc(r.name)}: ${incidents(r.n)}, ${r.rate.replace('*','')} per 100,000 people" data-tip="${esc(r.name)}|${incidents(r.n)}|${r.rate} per 100,000 people|${r.thisYear} in ${now}"><path id="p-${r.code}" d="${outlines[r.code].d}"/></a>`).join('\n');
  const labels=(val,st)=>{
  const inside=Object.entries(INSIDE).map(([c,[x,y]])=>`<text x="${x}" y="${y}" text-anchor="middle" class="mt${st(by[c])}"><tspan x="${x}" class="mcode">${c}</tspan><tspan x="${x}" dy="1.05em">${val(by[c])}</tspan></text>`).join('');
  const outside=Object.entries(OUTSIDE).map(([c,[x,y,line]])=>`<path class="mlead" d="${line}"/><text x="${x}" y="${y}" dy=".35em" class="mout"><tspan class="mcode">${c}</tspan> ${val(by[c])}</text>`).join('');
  return inside+outside};
  return `<svg id="map" viewBox="-8 -8 1090 885" class="block h-auto w-full" role="group" aria-label="Map of Canada shaded by number of incidents">${shapes}<g class="mlab show-n" aria-hidden="true">${labels(r=>num(r.n),r=>r.step)}</g><g class="mlab show-r" aria-hidden="true">${labels(r=>r.rate,r=>r.rstep)}</g></svg>`;
}
function card(r,outlines,years,now,placed){
  const [x,y,w,h]=outlines[r.code].box,pad=Math.max(w,h)*.03,max=Math.max(1,...r.byYear);
  const sector=!r.n?'None recorded':r.tops.length>2?`No single sector (${r.top} each)`:`${esc(r.tops.join(' and '))} (${r.top}${r.tops.length>1?' each':''})`;
  const row=(l,v)=>`<div class="flex justify-between gap-4 py-1.5"><dt class="mute flex-none">${l}</dt><dd class="text-right font-semibold">${v}</dd></div>`;
  return `<section class="card flex scroll-mt-20 flex-col p-4 sm:p-5" id="${r.code}" aria-labelledby="h-${r.code}">
<div class="flex items-center gap-4"><svg viewBox="${[x-pad,y-pad,w+2*pad,h+2*pad].map(v=>+v.toFixed(1)).join(' ')}" class="mini m${r.step} size-20 flex-none" aria-hidden="true"><use href="#p-${r.code}"/></svg>
<div class="flex-1"><h3 class="text-lg leading-tight font-extrabold" id="h-${r.code}">${esc(r.name)} <span class="mute font-semibold">${r.code}</span></h3><p class="mt-1 text-3xl leading-none font-extrabold">${num(r.n)}</p><p class="mute mt-1 text-sm">${r.n===1?'incident':'incidents'} since ${years[0]}</p></div></div>
<dl class="mt-3 divide-y divide-slate-200 text-[15px] dark:divide-slate-800">${row(`In ${now}`,num(r.thisYear))}${row(`In ${now-1}`,num(r.lastYear))}${row('Per 100,000 people',r.rate)}${row('Share of mapped incidents',placed?(r.n/placed*100<1&&r.n?'under 1%':Math.round(r.n/placed*100)+'%'):'0%')}${row('Top sector',sector)}</dl>
<ul role="list" class="mt-3 grid grid-flow-col gap-1 text-center text-[12px]" aria-label="Incidents by year">${years.map((k,n)=>`<li><span class="flex h-12 flex-col items-center justify-end border-b border-slate-400 dark:border-slate-600"><b class="font-semibold" aria-hidden="true">${r.byYear[n]||''}</b><i class="bar block w-full max-w-6 bg-slate-900 dark:bg-amber-300" style="height:${r.byYear[n]/max*62}%"></i></span><span class="mute" aria-hidden="true">’${k.slice(2)}</span><span class="sr-only">${k}: ${r.byYear[n]}</span></li>`).join('')}</ul>
${r.latest?`<p class="mt-3 text-[15px] leading-snug"><span class="mute">Latest, ${day(r.latest)}:</span> <a class="lnk" href="${r.latestUrl}">${esc(r.latest.title)}</a></p><p class="mt-auto pt-3"><a class="btn w-full" href="/province/${r.name.toLowerCase().replaceAll(' ','-')}/">${r.n===1?'See the incident':`See all ${num(r.n)} incidents`}<span class="sr-only"> in ${esc(r.name)}</span></a></p>`:'<p class="mute mt-3 text-[15px]">Nothing recorded yet.</p>'}
</section>`;
}
export function mapHTML(data,outlines,pop,views){
  const {rows,years,now,placed,unplaced,claims,all}=stats(data,pop,views),[a,b,c]=rows;
  const legend=(steps,cls,label)=>`<ul role="list" class="${cls} mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="${label}">${steps.map(([,l],n)=>`<li class="flex items-center gap-2"><i class="mkey k${n}"></i>${l}</li>`).join('')}</ul>`;
  const few=rows.filter(r=>r.few).map(r=>(r.code==='NT'?'the ':'')+r.name),names=few.length>1?few.slice(0,-1).join(', ')+' and '+few.at(-1):few[0];
  return `<h1 class="h1">Cyber incidents by province</h1><p class="sub">Where confirmed and reported cyberattacks and data breaches have hit Canadian organizations since ${years[0]}. ${a.name}, ${b.name} and ${c.name} account for ${Math.round((a.n+b.n+c.n)/placed*100)}% of the ${num(placed)} incidents on the map.</p>
<div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start">
<figure class="card relative p-3 sm:p-5" id="mapfig" data-show="n"><figcaption class="mb-3 text-[15px] font-bold"><span class="show-n">Number of incidents by province and territory</span><span class="show-r">Incidents per 100,000 people since ${years[0]}</span></figcaption>
<div id="mapsw" hidden class="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show on the map"><button type="button" class="btn chip" data-show="n" aria-pressed="true">Total</button><button type="button" class="btn chip" data-show="r" aria-pressed="false">Per 100,000 people</button></div>
${legend(STEPS,'show-n','Colour key: number of incidents')}${legend(RSTEPS,'show-r','Colour key: incidents per 100,000 people')}
${svg(rows,outlines,now)}<div id="tip" hidden class="pointer-events-none absolute z-10 rounded-lg bg-slate-900 px-3 py-2 text-sm whitespace-nowrap text-white shadow-lg dark:bg-slate-100 dark:text-slate-900"></div>
<p class="mute mt-2 text-sm">Pick a province or territory to see its details below.</p></figure>
<section class="card p-4 text-[15px] sm:p-5" aria-labelledby="mapread"><h2 class="mb-2 text-lg font-extrabold" id="mapread">Reading the map</h2><ul class="list-disc space-y-2 pl-5">
<li><b>More incidents does not mean more risk.</b> Larger provinces have more people and organizations to attack. The rate per 100,000 people is a fairer comparison, but it still depends on what gets reported.</li>
<li><b>Across Canada the rate is ${all} per 100,000 people.</b> It covers every mapped incident since ${years[0]}, using the population on ${esc(pop.asOf)}.</li>
${few.length?`<li><b>* Fewer than ${FEW} incidents.</b> In ${names}, one more incident would change the rate a lot, so don’t compare ${few.length>1?'them':'it'} with the others.</li>`:''}
<li><b>${num(unplaced)} more incidents are not on the map.</b> They hit national or foreign organizations, so they have no province.</li>
<li><b>Leak-site claims are left out.</b> We don’t have a province for the ${num(claims)} claims by ransomware groups.</li>
<li><b>Each incident counts once per organization.</b> Updates, government notices and further reports of an incident already listed are not added.</li></ul></section></div>
<h2 class="h2">Each province and territory</h2>
<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
${rows.map(r=>card(r,outlines,years,now,placed)).join('\n')}
</div>
<p class="mute mt-4 text-sm">Map outlines: Natural Earth (public domain), simplified. Population: <a class="lnk" href="${esc(pop.url)}">${esc(pop.source)}</a>.</p>`;
}
