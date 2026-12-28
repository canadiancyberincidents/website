/* Writes every page of the site from incidents.json and tools/template.html: index.html, years/, year/, month/, province/, sectors/, sector/, incident/, search/, stats/,
   submit/, corrections/, faq/, privacy/, data/, feeds/, exposed/, groups/ and map/, plus feed.xml, updated.json, sitemap.xml, 404.html and the inline script's hash in _headers.
   Run after changing incidents.json, the template, assets/views.js or a profile:   node tools/build-groups.mjs
   Check that everything is up to date without writing:                             node tools/build-groups.mjs --check */
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {profileHTML} from './profile.mjs';
import {mapHTML} from './map.mjs';
import {exposedPages} from './exposed.mjs';
import {feeds,feedsPage,csvFiles,dataPage} from './exports.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),check=process.argv.includes('--check');
const SITE='https://canadiancyberincidents.com';
/* The same code draws the lists in the browser. Loaded as text because assets/ has no package.json to mark it as a module. */
const views=await import('data:text/javascript;base64,'+readFileSync(join(root,'assets','views.js')).toString('base64'));
const {slug}=views;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const template=readFileSync(join(root,'tools','template.html'),'utf8');

const data=JSON.parse(readFileSync(join(root,'incidents.json'),'utf8'));
views.init(data);
const added=(data.last_added||data.updated).slice(0,10),u=views.stamp(data),updatedText=`Last updated: ${u.day}${u.time?' at '+u.time:''}`;
const HOME='Canadian cyber incidents',PLACEHOLDER=/<p class="empty min-h-screen" role="status">[^<]*<\/p>/;
const swap=(h,re,to)=>{if(!re.test(h))throw Error(`template.html: ${re} not found`);return h.replace(re,()=>to)};
const base=swap(swap(swap(template,/data-mail href="#"/,`href="${esc(views.mailHref())}"`),/data-mailtext><\/span>/,`>${esc(data.contact_email)}</span>`),/id="note"><\/p>/,`id="note">${esc(data.coverage_note||'')}</p>`);

/* Structured data for search engines. */
const ld=o=>`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...o}).replace(/</g,'\\u003c')}</script>\n`;
const trail=crumbs=>ld({'@type':'BreadcrumbList',itemListElement:[[HOME,'/'],...crumbs].map(([name,path],n)=>({'@type':'ListItem',position:n+1,name,item:SITE+path}))});
const homeData=desc=>{
  const org={'@id':SITE+'/#organization'};
  return ld({'@graph':[
    {'@type':'Organization',...org,name:HOME,url:SITE+'/',logo:SITE+'/apple-touch-icon.png',email:data.contact_email},
    {'@type':'WebSite','@id':SITE+'/#website',name:HOME,url:SITE+'/',inLanguage:'en-CA',publisher:org},
    {'@type':'Dataset','@id':SITE+'/#dataset',name:'Canadian cyber incidents since 2020',url:SITE+'/',creator:org,license:'https://www.gnu.org/licenses/gpl-3.0.html',isAccessibleForFree:true,inLanguage:'en-CA',
      description:desc+' Leak-site claims are listed separately from confirmed or reported incidents and are not confirmed breaches.',
      temporalCoverage:'2020-01-01/..',spatialCoverage:{'@type':'Place',name:'Canada'},dateModified:data.last_added||data.updated,
      keywords:['cyberattack','data breach','ransomware','Canada'],
      distribution:[['application/json','/incidents.json'],['text/csv','/data/incidents.csv'],['text/csv','/data/claims.csv']].map(([encodingFormat,u])=>({'@type':'DataDownload',encodingFormat,contentUrl:SITE+u}))}]});
};

/* title and desc are left out for the home page, which keeps the template's own. */
function page({attrs='',title,desc,path,crumbs,html,nav,scope,thin,feed}){
  let h=base;
  const set=(re,to)=>{if((h.match(new RegExp(re,'g'))||[]).length!==1)throw Error(`template.html: expected exactly one ${re}`);h=h.replace(re,()=>to)};
  const url=SITE+path,long=title+' | '+HOME,full=title&&esc(long.length>60?title:long);
  if(attrs)set(/<html lang="en">/,`<html lang="en" ${attrs}>`);
  if(nav)set(new RegExp(`id="n-${nav}"`),`id="n-${nav}" aria-current="page"`);
  if(scope)set(/id="view"/,`id="view" data-scope="${esc(JSON.stringify(scope))}"`);
  if(html!==undefined)set(PLACEHOLDER,html);
  if(thin)set(/<link rel="canonical"/,'<meta name="robots" content="noindex">\n<link rel="canonical"');
  if(feed)set(/<link rel="alternate" type="application\/rss\+xml"/,`<link rel="alternate" type="application/rss+xml" title="${esc(crumbs.at(-1)[0])}" href="/feeds/${feed}.xml">\n<link rel="alternate" type="application/rss+xml"`);
  if(path==='/'&&!title){
    set(/ data-live="1">[^<]*</,`>${updatedText}<`);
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

const groups=new Map(),latest=new Map();
for(const {group,date} of data.claims){
  if(!group)continue;
  const s=slug(group);
  if(!s)throw Error(`No usable address for group "${group}"`);
  if(groups.has(s)&&groups.get(s)!==group)throw Error(`"${group}" and "${groups.get(s)}" would share /groups/${s}/`);
  groups.set(s,group);
  if(date>(latest.get(s)||''))latest.set(s,date);
}
/* Everything written, by path. Pages with thin (few entries) stay out of the sitemap and out of search results. */
const files=new Map(),urls=[];
for(const p of views.pages()){
  if(files.has(p.path.slice(1)+'index.html'))throw Error(`Two pages would share ${p.path}. Add an "id" to one of the entries in incidents.json.`);
  files.set(p.path.slice(1)+'index.html',page({...p,attrs:p.page?`data-page="${p.page}"`:''}));
  if(!p.thin)urls.push([p.path,p.fresh?added:p.lastmod]);
}
/* What to do if your data was exposed, and the incidents by type of data. */
for(const p of exposedPages(data,views)){files.set(p.path.slice(1)+'index.html',page(p));urls.push([p.path,p.lastmod])}
/* RSS feeds and spreadsheets, with the pages that explain them. */
const rss=feeds(data,views,SITE);
for(const f of rss){if(files.has(f.file))throw Error(`Two feeds would share ${f.file}`);files.set(f.file,f.text)}
for(const [f,t] of Object.entries(csvFiles(data,views,SITE)))files.set(f,t);
files.set('feeds/index.html',page({title:'RSS feeds of Canadian cyber incidents',path:'/feeds/',desc:'Follow Canadian cyberattacks and data breaches by RSS: everything, confirmed incidents only, or one province or sector.',crumbs:[['RSS feeds','/feeds/']],html:feedsPage(rss)}));
files.set('data/index.html',page({title:'Download Canadian cyber incident data',path:'/data/',desc:'Canadian cyberattacks, data breaches and ransomware claims since 2020 as spreadsheet and JSON files, with a description of every column.',crumbs:[['Data','/data/']],html:dataPage(data,views,SITE)}));
urls.push(['/feeds/',''],['/data/',added]);
files.set('updated.json',JSON.stringify({text:updatedText})+'\n');
const figures=existsSync(join(root,'profiles','figures.json'))?JSON.parse(readFileSync(join(root,'profiles','figures.json'),'utf8')):{groups:{}};
const withProfile=(h,s,g)=>{
  const f=join(root,'profiles',s+'.json');if(!existsSync(f))return swap(h,PLACEHOLDER,views.groupView(g).html);
  const p=JSON.parse(readFileSync(f,'utf8')),live={fig:figures.groups[s],checked:figures.checked,url:figures.source,ca:data.claims.filter(c=>c.group===g).length,caLatest:latest.get(s)};p.reviewedText=new Date(p.reviewed+'T12:00Z').toLocaleDateString('en-CA',{dateStyle:'long',timeZone:'UTC'});
  const back='<nav aria-label="Leak groups"><a class="btn" href="/groups/"><span data-icon="ArrowLeftIcon" class="!size-4" aria-hidden="true"><svg fill="none" stroke="currentColor" stroke-width="1.5"><use href="#ArrowLeftIcon"/></svg></span>All groups</a></nav>';
  const ca=views.groupView(g,true);let body=profileHTML(p,back,g,live);
  if(!p.thin)body=swap(body,/<div id="ca-charts"><\/div>/,`<div id="ca-charts">${ca.charts}</div>`);
  return swap(h,PLACEHOLDER,`<div id="profile">${swap(body,/<div id="ca-list"><\/div>/,`<div id="ca-list">${ca.list}</div>`)}</div>`);
};
for(const [s,g] of groups)files.set(`groups/${s}/index.html`,withProfile(page({attrs:'data-page="group"',nav:'groups',title:`${g} leak group: claims in Canada`,path:`/groups/${s}/`,crumbs:[['Leak groups','/groups/'],[g,`/groups/${s}/`]],desc:`Canadian organizations named on the ${g} leak site since 2020, with dates, sectors and sources. Claims are not confirmed breaches.`}),s,g));

/* map/index.html: the numbers are worked out here, so this has to run after every change to incidents.json. */
const mapBody=mapHTML(data,...['provinces.json','population.json'].map(f=>JSON.parse(readFileSync(join(root,'tools',f),'utf8'))),views);
files.set('map/index.html',page({attrs:'data-page="map"',nav:'map',html:mapBody,crumbs:[['Map','/map/']],title:'Map of Canadian cyberattacks',path:'/map/',desc:'Heat map of confirmed cyberattacks and data breaches in Canada since 2020, with figures for every province and territory.'}));
urls.push(['/map/',added]);
/* sitemap.xml: dates are left out where the page itself doesn't show when it last changed. */
urls.push(...[...groups.keys()].sort().map(s=>[`/groups/${s}/`,latest.get(s)]));
files.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u,d])=>`<url><loc>${SITE}${u}</loc>${d?`<lastmod>${d}</lastmod>`:''}</url>`).join('\n')}
</urlset>
`);
/* 404.html: the template with its own text, no canonical address, and kept out of search results. */
let missing=page({attrs:'data-page="404"',title:'Page not found',path:'/',desc:'This page does not exist.'});
missing=swap(missing,/<link rel="canonical"[^>]*>/,'<meta name="robots" content="noindex">');
missing=swap(missing,/<meta property="og:url"[^>]*>\n/,'');
missing=swap(missing,PLACEHOLDER,'<h1 class="h1">Page not found</h1><p class="sub">There is no page at this address. It may have moved, or the link may be mistyped.</p><div class="flex flex-wrap gap-2"><a class="btn btn-pri" href="/search/">Search the site</a><a class="btn" href="/">See the latest incidents</a><a class="btn" href="/groups/">Browse leak groups</a></div>');
files.set('404.html',missing);
/* _headers: allow the inline script by its hash, so the security policy keeps matching when that script changes. */
const inline=[...template.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if(inline.length!==1)throw Error('template.html: expected exactly one inline script');
const hash=createHash('sha256').update(inline[0][1]).digest('base64');
files.set('_headers',swap(readFileSync(join(root,'_headers'),'utf8'),/'sha256-[^']*'/,`'sha256-${hash}'`));

const bad=views.badLinks();
if(bad.length)throw Error(`incidents.json: "same_as" and "related" must be the date and organization of exactly one incident that has its own page. Check: ${bad.join('; ')}`);
const replies=views.badReplies();
if(replies.length)throw Error(`incidents.json: a "response" needs a status (disputed, false, investigating or confirmed), a note and an https source. Check: ${replies.join('; ')}`);
const facts=views.badFacts();
if(facts.length)throw Error(`incidents.json: "facts" has a data or attack code that views.js does not list, or "none" beside other data. Check: ${facts.join('; ')}`);
const unlisted=views.newSectors();
if(unlisted.length)console.warn(`Note: no sector page lists ${unlisted.map(l=>`"${l}"`).join(', ')}, so those entries are under "Other sectors". Add the label to SECTORS in assets/views.js.`);
const changed=[...files].filter(([f,h])=>!existsSync(join(root,f))||readFileSync(join(root,f),'utf8')!==h).map(([f])=>f);
/* Folders of pages that no longer exist, such as a renamed group. */
const stale=['groups','year','month','province','sector','incident','exposed'].flatMap(d=>existsSync(join(root,d))?readdirSync(join(root,d),{withFileTypes:true}).filter(e=>e.isDirectory()&&!files.has(`${d}/${e.name}/index.html`)).map(e=>`${d}/${e.name}`):[]);
if(check){
  if(changed.length||stale.length){console.error(`Out of date: ${[...changed,...stale].join(', ')}\nRun: node tools/build-groups.mjs`);process.exit(1)}
  console.log(`All ${files.size} generated files are up to date (${groups.size} leak groups, ${urls.length} addresses in sitemap.xml).`);
}else{
  for(const f of changed){mkdirSync(dirname(join(root,f)),{recursive:true});writeFileSync(join(root,f),files.get(f))}
  for(const f of stale)rmSync(join(root,f),{recursive:true});
  console.log(`${files.size} files checked, ${changed.length} written: ${changed.slice(0,40).join(', ')||'none'}${changed.length>40?', …':''}. Old pages removed: ${stale.join(', ')||'none'}.`);
}
