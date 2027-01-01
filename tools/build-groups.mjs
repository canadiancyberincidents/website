/* Writes every page of the site from incidents.json and tools/template.html: index.html, years/, year/, month/, province/, sectors/, sector/, incident/, search/, stats/,
   submit/, corrections/, faq/, privacy/, data/, api/, feeds/, .well-known/security.txt, exposed/, groups/ and map/, plus feed.xml, updated.json, sitemap.xml, 404.html and the inline script's hash in _headers.
   Everything is written twice: in English, and in French under fr/ (see "French" in README.md). tools/languages.json turns the French site on or off.
   Run after changing incidents.json, the template, assets/views.js or a profile:   node tools/build-groups.mjs
   Check that everything is up to date without writing:                             node tools/build-groups.mjs --check */
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {track} from './history.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),check=process.argv.includes('--check');
const ROOT='https://canadiancyberincidents.com';
/* When this is off, the French pages are still put together, so mistakes show up, but not written. */
const french=JSON.parse(readFileSync(join(root,'tools','languages.json'),'utf8')).french;
/* assets/ has no package.json to mark its files as modules, so they are loaded as text. With fr.js loaded first, the same code writes French; "lang" makes Node load a second copy. */
const text=(f,lang)=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(join(root,'assets',f),'utf8')+`\n/* ${lang} */`).toString('base64'));
async function load(lang){
  delete globalThis.T;if(lang==='fr')await text('fr.js',lang);
  const [views,profile,map,exposed,exports,apidoc]=await Promise.all([text('views.js',lang),...['profile','map','exposed','exports','api-page'].map(f=>import(`./${f}.mjs?${lang}`))]);
  return{lang,T:globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s),views,...profile,...map,...exposed,...exports,...apidoc};
}
const EN=await load('en'),FR=await load('fr');
const {slug}=EN.views;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const template=readFileSync(join(root,'tools','template.html'),'utf8');

const data=JSON.parse(readFileSync(join(root,'incidents.json'),'utf8'));
const files=new Map(),urls=[],groups=new Map();
/* Everything written, by path. Pages with thin (few entries) stay out of the sitemap and out of search results. */
/* A French profile is profiles/fr/<name>.json: the same file with the text translated. What is not text has to match the English. */
function profileOf(s,fr){
  const read=f=>JSON.parse(readFileSync(join(root,'profiles',f),'utf8')),p=read(s+'.json');
  if(!fr)return p;
  if(!existsSync(join(root,'profiles','fr',s+'.json')))return{...p,english:true};
  const q=read(`fr/${s}.json`),same=x=>JSON.stringify([Object.keys(x),x.group,x.reviewed,x.thin,x.state.map(r=>r[1]),x.findings.map(r=>r[3]),...['facts','statep','checks','tech','events','attacks','unknown','looked'].map(k=>x[k]?.length),Object.entries(x.sources).map(([k,v])=>[k,v[4]]),(JSON.stringify({...x,sources:0}).match(/\[\[[\w-]+\]\]/g)||[]).sort()]);
  if(same(p)!==same(q))throw Error(`profiles/fr/${s}.json does not match profiles/${s}.json: same fields, "reviewed" date, marks, levels, number of rows, sources and [[notes]] are needed`);
  return q;
}
const swap=(h,re,to)=>{if(!re.test(h))throw Error(`template.html: ${re} not found`);return h.replace(re,()=>to)};
function build({lang,T,views,profileHTML,mapHTML,exposedPages,feeds,feedsPage,dataPage,apiPage,statusText}){
const fr=lang==='fr',PRE=fr?'fr/':'',SITE=ROOT+(fr?'/fr':'');
views.init(data,french);
const added=(data.last_added||data.updated).slice(0,10),u=views.stamp(data),updatedText=u.time?T`Last updated: ${u.day} at ${u.time}`:T`Last updated: ${u.day}`;
const HOME=T`Canadian Cyber Incidents`,PLACEHOLDER=/<p class="empty min-h-screen" role="status">[^<]*<\/p>/;
const other={otherLang:fr?'en':'fr',otherName:fr?'English':'Français',otherShort:fr?'EN':'FR',lang:fr?'fr-CA':'en'};
const words=(french?template:template.replace(/ *<!--lang-->.*<!--\/lang-->\n/,'')).replace(/<!--\/?lang-->/g,'').replace(/\{\{(.*?)\}\}/g,(m,k)=>k==='otherUrl'?m:other[k]||T(k));
const base=swap(swap(swap(words,/data-mail href="#"/,`href="${esc(views.mailHref())}"`),/data-mailtext><\/span>/,`>${esc(data.contact_email)}</span>`),/id="note"><\/p>/,`id="note">${esc((fr?data.coverage_note_fr:data.coverage_note)||'')}${fr?' '+T`Some headlines, summaries and group profiles are in English only for now.`:''}</p>`);

/* Structured data for search engines. */
const ld=o=>`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...o}).replace(/</g,'\\u003c')}</script>\n`;
const trail=crumbs=>ld({'@type':'BreadcrumbList',itemListElement:[[HOME,'/'],...crumbs].map(([name,path],n)=>({'@type':'ListItem',position:n+1,name,item:SITE+path}))});
const homeData=desc=>{
  const org={'@id':ROOT+'/#organization'};
  return ld({'@graph':[
    {'@type':'Organization',...org,name:HOME,url:SITE+'/',logo:ROOT+'/apple-touch-icon.png',email:data.contact_email},
    {'@type':'WebSite','@id':SITE+'/#website',name:HOME,url:SITE+'/',inLanguage:fr?'fr-CA':'en-CA',publisher:org},
    {'@type':'Dataset','@id':SITE+'/#dataset',name:T`Canadian Cyber Incidents since 2020`,url:SITE+'/',creator:org,license:EN.LICENCE.url,isAccessibleForFree:true,inLanguage:fr?'fr-CA':'en-CA',
      description:desc+' '+T`Leak-site claims are listed separately from confirmed or reported incidents and are not confirmed breaches.`,
      temporalCoverage:'2020-01-01/..',spatialCoverage:{'@type':'Place',name:'Canada'},dateModified:data.last_added||data.updated,
      keywords:[T`cyberattack`,T`data breach`,T`ransomware`,'Canada'],
      distribution:[['application/json','/data/canadian-cyber-incidents.json'],['text/csv','/data/incidents.csv'],['text/csv','/data/claims.csv']].map(([encodingFormat,u])=>({'@type':'DataDownload',encodingFormat,contentUrl:ROOT+u}))}]});
};

/* title and desc are left out for the home page, which keeps the template's own. */
const page=o=>views.local(pageOf(o)).replace('{{otherUrl}}',(fr?'':'/fr')+(o.missing?'/':o.path));
function pageOf({attrs='',title,desc,path,crumbs,html,nav,scope,thin,feed,missing}){
  let h=base;
  const set=(re,to)=>{if((h.match(new RegExp(re,'g'))||[]).length!==1)throw Error(`template.html: expected exactly one ${re}`);h=h.replace(re,()=>to)};
  const url=SITE+path,long=title+' | '+HOME,full=title&&esc(long.length>60?title:long);
  if(attrs)set(/<html lang="[\w-]+">/,`<html lang="${other.lang}" ${attrs}>`);
  if(french&&!missing)set(/<meta property="og:site_name"/,`${[['en-CA',''],['fr-CA','/fr'],['x-default','']].map(([l,p])=>`<link rel="alternate" hreflang="${l}" href="${ROOT+p+path}">`).join('\n')}\n<meta property="og:site_name"`);
  if(nav)set(new RegExp(`id="n-${nav}"`),`id="n-${nav}" aria-current="page"`);
  if(scope)set(/id="view"/,`id="view" data-scope="${esc(JSON.stringify(scope))}"`);
  if(html!==undefined)set(PLACEHOLDER,html);
  if(thin)set(/<link rel="canonical"/,'<meta name="robots" content="noindex">\n<link rel="canonical"');
  if(feed)set(/<link rel="alternate" type="application\/rss\+xml"/,`<link rel="alternate" type="application/rss+xml" title="${esc(crumbs.at(-1)[0])}" href="/feeds/${feed}.xml">\n<link rel="alternate" type="application/rss+xml"`);
  if(path==='/'&&!title){
    set(/ data-live="1">[^<]*</,`>${updatedText}<`);
    if(fr)set(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${url}">`);if(fr)set(/<meta property="og:url"[^>]*>/,`<meta property="og:url" content="${url}">`);
    set(/<\/head>/,homeData(h.match(/<meta name="description" content="([^"]*)"/)[1])+'</head>');
    return h;
  }
  if(crumbs)set(/<\/head>/,trail(crumbs)+'</head>');
  set(/<title>[^<]*<\/title>/,`<title>${full}</title>`);
  set(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${url}">`);
  set(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${full}">`);
  set(/<meta property="og:url"[^>]*>/,`<meta property="og:url" content="${url}">`);
  set(/<meta name="description"[^>]*>/,`<meta name="description" content="${esc(desc)}">`);
  set(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${esc(desc)}">`);
  return h;
}

const latest=new Map();
for(const {group,date} of data.claims){
  if(!group)continue;
  const s=slug(group);
  if(!s)throw Error(`No usable address for group "${group}"`);
  if(groups.has(s)&&groups.get(s)!==group)throw Error(`"${group}" and "${groups.get(s)}" would share /groups/${s}/`);
  groups.set(s,group);
  if(date>(latest.get(s)||''))latest.set(s,date);
}
const put=(f,t)=>{if(files.has(PRE+f))throw Error(`Two pages would share /${PRE}${f}. Add an "id" to one of the entries in incidents.json.`);files.set(PRE+f,t)};
for(const p of views.pages()){
  put(p.path.slice(1)+'index.html',page({...p,attrs:p.page?`data-page="${p.page}"`:''}));
  if(!p.thin)urls.push([SITE+p.path,p.fresh?added:p.lastmod]);
}
/* What to do if your data was exposed, and the incidents by type of data. */
for(const p of exposedPages(data,views)){put(p.path.slice(1)+'index.html',page(p));urls.push([SITE+p.path,p.lastmod])}
/* RSS feeds, and the pages that explain them and the spreadsheets. */
const rss=feeds(data,views,SITE);
for(const f of rss)put(f.file,f.text);
put('feeds/index.html',page({title:T`RSS feeds of Canadian cyber incidents`,path:'/feeds/',desc:T`Follow Canadian cyberattacks and data breaches by RSS: everything, confirmed incidents only, or one province or sector.`,crumbs:[[T`RSS feeds`,'/feeds/']],html:feedsPage(rss)}));
put('data/index.html',page({title:T`Download Canadian cyber incident data`,path:'/data/',desc:T`Canadian cyberattacks, data breaches and ransomware claims since 2020 as spreadsheet and JSON files, with a description of every column.`,crumbs:[[T`Data`,'/data/']],html:dataPage(data,views,SITE)}));
put('api/index.html',page({title:T`API for Canadian cyber incidents`,path:'/api/',desc:T`Free API to search Canadian cyberattacks, data breaches and ransomware claims since 2020, in English and French, as JSON, Markdown or CSV.`,crumbs:[[T`API`,'/api/']],html:apiPage(views,statusText)}));
urls.push([SITE+'/feeds/',''],[SITE+'/data/',added],[SITE+'/api/','']);
updates[lang]=updatedText;
const figures=existsSync(join(root,'profiles','figures.json'))?JSON.parse(readFileSync(join(root,'profiles','figures.json'),'utf8')):{groups:{}};
const withProfile=(...a)=>views.local(profiled(...a)).replace(/(<a href=")\/fr(\/[^"]*" id="lang")/,'$1$2'),profiled=(h,s,g)=>{
  const f=join(root,'profiles',s+'.json');if(!existsSync(f))return swap(h,PLACEHOLDER,views.groupView(g).html);
  const p=profileOf(s,fr),live={fig:figures.groups[s],checked:figures.checked,url:figures.source,ca:data.claims.filter(c=>c.group===g).length,caLatest:latest.get(s)};p.reviewedText=new Date(p.reviewed+'T12:00Z').toLocaleDateString(fr?'fr-CA':'en-CA',{dateStyle:'long',timeZone:'UTC'});
  const back=`<nav aria-label="${T`Leak groups`}"><a class="btn" href="/groups/"><span data-icon="ArrowLeftIcon" class="!size-4" aria-hidden="true"><svg fill="none" stroke="currentColor" stroke-width="1.5"><use href="#ArrowLeftIcon"/></svg></span>${T`All groups`}</a></nav>`;
  const ca=views.groupView(g,true);let body=profileHTML(p,back,g,live);
  if(!p.thin)body=swap(body,/<div id="ca-charts"><\/div>/,`<div id="ca-charts">${ca.charts}</div>`);
  return swap(h,PLACEHOLDER,`<div id="profile">${swap(body,/<div id="ca-list"><\/div>/,`<div id="ca-list">${ca.list}</div>`)}</div>`);
};
for(const [s,g] of groups)put(`groups/${s}/index.html`,withProfile(page({attrs:'data-page="group"',nav:'groups',title:T`${g} leak group: claims in Canada`,path:`/groups/${s}/`,crumbs:[[T`Leak groups`,'/groups/'],[g,`/groups/${s}/`]],desc:T`Canadian organizations named on the ${g} leak site since 2020, with dates, sectors and sources. Claims are not confirmed breaches.`}),s,g));

/* map/index.html: the numbers are worked out here, so this has to run after every change to incidents.json. */
const mapBody=mapHTML(data,...['provinces.json','population.json'].map(f=>JSON.parse(readFileSync(join(root,'tools',f),'utf8'))),views);
put('map/index.html',page({attrs:'data-page="map"',nav:'map',html:mapBody,crumbs:[[T`Map`,'/map/']],title:T`Map of Canadian cyberattacks`,path:'/map/',desc:T`Heat map of confirmed cyberattacks and data breaches in Canada since 2020, with figures for every province and territory.`}));
urls.push([SITE+'/map/',added]);
/* sitemap.xml: dates are left out where the page itself doesn't show when it last changed. */
urls.push(...[...groups.keys()].sort().map(s=>[`${SITE}/groups/${s}/`,latest.get(s)]));
/* 404.html and fr/404.html: Cloudflare shows the nearest one. The template with its own text, no canonical address, and kept out of search results. */
let missing=page({attrs:'data-page="404"',missing:true,title:T`Page not found`,path:'/',desc:T`This page does not exist.`});
missing=swap(missing,/<link rel="canonical"[^>]*>/,'<meta name="robots" content="noindex">');
missing=swap(missing,/<meta property="og:url"[^>]*>\n/,'');
missing=swap(missing,PLACEHOLDER,views.local(`<h1 class="h1">${T`Page not found`}</h1><p class="sub">${T`There is no page at this address. It may have moved, or the link may be mistyped.`}</p><div class="flex flex-wrap gap-2"><a class="btn btn-pri" href="/search/">${T`Search the site`}</a><a class="btn" href="/">${T`See the latest incidents`}</a><a class="btn" href="/groups/">${T`Browse leak groups`}</a></div>`));
put('404.html',missing);
}
const updates={};
build(EN);const enCount=urls.length;
/* The French site: checked every time, kept only when it is turned on. */
const enFiles=new Map(files);build(FR);if(!french){files.clear();for(const [f,t] of enFiles)files.set(f,t);urls.length=enCount}
/* The spreadsheets and the JSON file need both languages, so they come after both. data/history.json keeps IDs and dates the same from one run to the next. */
const HISTORY=join(root,'data','history.json');
if(!existsSync(HISTORY))throw Error('data/history.json is missing. It holds the ID and dates of every entry and cannot be made again from incidents.json: restore it with git checkout -- data/history.json');
const history=track(data,EN.views,JSON.parse(readFileSync(HISTORY,'utf8')),new Date().toLocaleDateString('en-CA',{timeZone:'America/Toronto'}));
files.set('data/history.json',history.text);
files.set(EN.JSON_FILE,EN.jsonFile(data,ROOT,EN,FR,history.info));
for(const [f,t] of Object.entries(EN.csvFiles(data,EN.views,ROOT,FR,history.info)))files.set(f,t);
/* .well-known/security.txt: how to report a security problem with the site (RFC 9116). It has to carry an expiry date less than a year away. The date is kept until six months are left, then set to 11 months from today. */
const SECTXT='.well-known/security.txt',oldTxt=existsSync(join(root,SECTXT))?readFileSync(join(root,SECTXT),'utf8'):'',expiry=(oldTxt.match(/^Expires: (.+)$/m)||[])[1];
const inMonths=n=>{const d=new Date();d.setUTCMonth(d.getUTCMonth()+n,1);d.setUTCHours(0,0,0,0);return d};
const expires=expiry&&new Date(expiry)>inMonths(6)?expiry:inMonths(11).toISOString().replace('.000Z','Z');
files.set(SECTXT,`Contact: mailto:${EN.views.SECURITY}\nExpires: ${expires}\nPreferred-Languages: en, fr\nCanonical: ${ROOT}/${SECTXT}\nPolicy: ${ROOT}/faq/#security\nPolicy: ${ROOT}/fr/faq/#security\n`);
files.set('updated.json',JSON.stringify({text:updates.en,...(french?{fr:updates.fr}:{})})+'\n');
files.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u,d])=>`<url><loc>${u}</loc>${d?`<lastmod>${d}</lastmod>`:''}</url>`).join('\n')}
</urlset>
`);
/* _headers: allow the inline script by its hash, so the security policy keeps matching when that script changes. */
const inline=[...template.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if(inline.length!==1)throw Error('template.html: expected exactly one inline script');
const hash=createHash('sha256').update(inline[0][1]).digest('base64');
files.set('_headers',swap(readFileSync(join(root,'_headers'),'utf8'),/'sha256-[^']*'/,`'sha256-${hash}'`));

const views=EN.views;
/* Text that only shows while someone searches has to be in fr.js too. */
for(const scope of [{type:'home'},{type:'year',key:'2025'}])for(const q of ['','~','a'])for(const filter of ['all','claim'])for(const v of [FR.views])v.listHTML(scope,{q,filter});
FR.views.listHTML({type:'month',key:'1999-01'});for(const q of ['a','qilin','december 2025'])FR.views.pageHits(q);
if(FR.T.missing.size)throw Error(`assets/fr.js has no French for:\n${[...FR.T.missing].join('\n')}`);
const half=views.badFrench();
if(half.length)throw Error(`incidents.json: an entry with "title_fr" also needs French for its summary, its "people" and "other" facts; and no "_fr" field can stand without its English. Check: ${half.join('; ')}`);
const bad=views.badLinks();
if(bad.length)throw Error(`incidents.json: "same_as" and "related" must be the date and organization of exactly one incident that has its own page. Check: ${bad.join('; ')}`);
const replies=views.badReplies();
if(replies.length)throw Error(`incidents.json: a "response" needs a status (disputed, false, investigating or confirmed), a note and an https source. Check: ${replies.join('; ')}`);
const facts=views.badFacts();
if(facts.length)throw Error(`incidents.json: "facts" has a data or attack code that views.js does not list, or "none" beside other data. Check: ${facts.join('; ')}`);
const counts=EN.badCounts(data.incidents);
if(counts.length)throw Error(`incidents.json: "people_count" must be [smallest, largest], whole numbers or null, beside "people". Check: ${counts.join('; ')}`);
const unread=EN.unreadCounts(data.incidents);
if(unread.length)console.warn(`Note: people_min and people_max in data/incidents.csv are empty for ${unread.join('; ')}. To fill them, add "people_count": [smallest, largest] after "people_fr" in its facts (see "Facts about an incident" in README.md).`);
const unlisted=views.newSectors();
if(unlisted.length)console.warn(`Note: no sector page lists ${unlisted.map(l=>`"${l}"`).join(', ')}, so those entries are under "Other sectors". Add the label to SECTORS in assets/views.js.`);
const changed=[...files].filter(([f,h])=>!existsSync(join(root,f))||readFileSync(join(root,f),'utf8')!==h).map(([f])=>f);
/* Folders of pages that no longer exist, such as a renamed group. */
const stale=!french&&existsSync(join(root,'fr'))?['fr']:['groups','year','month','province','sector','incident','exposed'].flatMap(d=>french?[d,'fr/'+d]:[d]).flatMap(d=>existsSync(join(root,d))?readdirSync(join(root,d),{withFileTypes:true}).filter(e=>e.isDirectory()&&!files.has(`${d}/${e.name}/index.html`)).map(e=>`${d}/${e.name}`):[]);
if(check){
  if(changed.length||stale.length){console.error(`Out of date: ${[...changed,...stale].join(', ')}\nRun: node tools/build-groups.mjs`);process.exit(1)}
  console.log(`All ${files.size} generated files are up to date (${groups.size} leak groups, ${urls.length} addresses in sitemap.xml).`);
}else{
  for(const f of changed){mkdirSync(dirname(join(root,f)),{recursive:true});writeFileSync(join(root,f),files.get(f))}
  for(const f of stale)rmSync(join(root,f),{recursive:true});
  console.log(`${files.size} files checked, ${changed.length} written: ${changed.slice(0,40).join(', ')||'none'}${changed.length>40?', …':''}. Old pages removed: ${stale.join(', ')||'none'}.`);
}
