/* Writes groups/<slug>/index.html for every leak group in incidents.json, plus groups/index.html, groups/pages.json,
   map/index.html, sitemap.xml, 404.html and the theme script's hash in _headers.
   Each page is index.html with its own title, description and address; the list itself is drawn from incidents.json in the browser.
   Run after changing index.html or incidents.json:                 node tools/build-groups.mjs
   Check that everything is up to date without writing:             node tools/build-groups.mjs --check */
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {profileHTML} from './profile.mjs';
import {mapHTML} from './map.mjs';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),out=join(root,'groups'),check=process.argv.includes('--check');
const SITE='https://canadiancyberincidents.com';
/* Keep the same as slug() in assets/app.js. */
const slug=g=>g.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const template=readFileSync(join(root,'index.html'),'utf8');

function page({attrs,title,desc,path}){
  let h=template;
  const set=(re,to)=>{if((h.match(new RegExp(re,'g'))||[]).length!==1)throw Error(`index.html: expected exactly one ${re}`);h=h.replace(re,()=>to)};
  const url=SITE+path,full=esc(title+' | Canadian cyber incidents');
  set(/<html lang="en">/,`<html lang="en" ${attrs}>`);
  set(/<title>[^<]*<\/title>/,`<title>${full}</title>`);
  set(/<link rel="canonical"[^>]*>/,`<link rel="canonical" href="${url}">`);
  set(/<meta property="og:title"[^>]*>/,`<meta property="og:title" content="${full}">`);
  set(/<meta property="og:url"[^>]*>/,`<meta property="og:url" content="${url}">`);
  set(/<meta name="description"[^>]*>/,`<meta name="description" content="${esc(desc)}">`);
  set(/<meta property="og:description"[^>]*>/,`<meta property="og:description" content="${esc(desc)}">`);
  return h;
}

const groups=new Map(),latest=new Map(),data=JSON.parse(readFileSync(join(root,'incidents.json'),'utf8'));
for(const {group,date} of data.claims){
  if(!group)continue;
  const s=slug(group);
  if(!s)throw Error(`No usable address for group "${group}"`);
  if(groups.has(s)&&groups.get(s)!==group)throw Error(`"${group}" and "${groups.get(s)}" would share /groups/${s}/`);
  groups.set(s,group);
  if(date>(latest.get(s)||''))latest.set(s,date);
}
const files=new Map([
  ['index.html',page({attrs:'data-page="groups"',title:'Leak groups',path:'/groups/',desc:'Ransomware and extortion groups that have named Canadian organizations on their leak sites since 2020.'})],
  ['pages.json',JSON.stringify([...groups.keys()].sort(),null,1)+'\n']]);
const figures=existsSync(join(root,'profiles','figures.json'))?JSON.parse(readFileSync(join(root,'profiles','figures.json'),'utf8')):{groups:{}};
const withProfile=(h,s,g)=>{
  const f=join(root,'profiles',s+'.json');if(!existsSync(f))return h;
  const p=JSON.parse(readFileSync(f,'utf8')),live={fig:figures.groups[s],checked:figures.checked,url:figures.source,ca:data.claims.filter(c=>c.group===g).length,caLatest:latest.get(s)};p.reviewedText=new Date(p.reviewed+'T12:00Z').toLocaleDateString('en-CA',{dateStyle:'long',timeZone:'UTC'});
  const back='<nav aria-label="Leak groups"><a class="btn" href="/groups/"><span data-icon="ArrowLeftIcon" class="!size-4" aria-hidden="true"><svg fill="none" stroke="currentColor" stroke-width="1.5"><use href="#ArrowLeftIcon"/></svg></span>All groups</a></nav>';
  return h.replace(/<p class="empty min-h-screen" role="status">[^<]*<\/p>/,()=>`<div id="profile">${profileHTML(p,back,g,live)}</div>`);
};
for(const [s,g] of groups)files.set(`${s}/index.html`,withProfile(page({attrs:`data-page="group" data-group="${esc(g)}"`,title:g,path:`/groups/${s}/`,desc:`Canadian organizations named on the ${g} leak site since 2020, with dates, sectors and sources. Claims are not confirmed breaches.`}),s,g));


/* Files at the site root, and the map. */
const swap=(h,re,to)=>{if(!re.test(h))throw Error(`index.html: ${re} not found`);return h.replace(re,()=>to)};
const rootFiles=new Map();
/* sitemap.xml: the home page, map and group list carry the date entries were last added; a group page, the date of its latest claim. */
const added=(data.last_added||data.updated).slice(0,10);
const urls=[['/',added],['/map/',added],['/groups/',added],...[...groups.keys()].sort().map(s=>[`/groups/${s}/`,latest.get(s)])];
rootFiles.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u,d])=>`<url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}
</urlset>
`);
/* map/index.html: the numbers are worked out here, so this has to run after every change to incidents.json. */
let map=page({attrs:'data-page="map"',title:'Map of cyberattacks and data breaches by province',path:'/map/',desc:'Heat map of confirmed cyberattacks and data breaches in Canada since 2020, with figures for every province and territory.'});
map=swap(map,/<p class="empty min-h-screen" role="status">[^<]*<\/p>/,mapHTML(data,...['provinces.json','population.json'].map(f=>JSON.parse(readFileSync(join(root,'tools',f),'utf8')))));
map=swap(map,/id="n-map"/,'id="n-map" aria-current="page"');
rootFiles.set('map/index.html',map);
/* 404.html: index.html with its own text, no canonical address, and kept out of search results. */
let missing=page({attrs:'data-page="404"',title:'Page not found',path:'/',desc:'This page does not exist.'});
missing=swap(missing,/<link rel="canonical"[^>]*>/,'<meta name="robots" content="noindex">');
missing=swap(missing,/<meta property="og:url"[^>]*>\n/,'');
missing=swap(missing,/<p class="empty min-h-screen" role="status">[^<]*<\/p>/,'<h1 class="h1">Page not found</h1><p class="sub">There is no page at this address. It may have moved, or the link may be mistyped.</p><div class="flex flex-wrap gap-2"><a class="btn btn-pri" href="/">See the latest incidents</a><a class="btn" href="/groups/">Browse leak groups</a></div>');
rootFiles.set('404.html',missing);
/* _headers: allow the inline theme script by its hash, so the security policy keeps matching when that script changes. */
const inline=[...template.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if(inline.length!==1)throw Error('index.html: expected exactly one inline script');
const hash=createHash('sha256').update(inline[0][1]).digest('base64');
rootFiles.set('_headers',swap(readFileSync(join(root,'_headers'),'utf8'),/'sha256-[^']*'/,`'sha256-${hash}'`));

const changed=[...files].filter(([f,h])=>!existsSync(join(out,f))||readFileSync(join(out,f),'utf8')!==h).map(([f])=>f);
const rootChanged=[...rootFiles].filter(([f,h])=>!existsSync(join(root,f))||readFileSync(join(root,f),'utf8')!==h).map(([f])=>f);
const stale=existsSync(out)?readdirSync(out,{withFileTypes:true}).filter(d=>d.isDirectory()&&!groups.has(d.name)).map(d=>d.name):[];
if(check){
  if(changed.length||stale.length||rootChanged.length){console.error(`Out of date: ${[...changed,...stale,...rootChanged].join(', ')}\nRun: node tools/build-groups.mjs`);process.exit(1)}
  console.log(`${groups.size} group pages, map/index.html, sitemap.xml, 404.html and _headers are up to date.`);
}else{
  for(const f of changed){mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),files.get(f))}
  for(const f of rootChanged){mkdirSync(dirname(join(root,f)),{recursive:true});writeFileSync(join(root,f),rootFiles.get(f))}
  for(const s of stale)rmSync(join(out,s),{recursive:true});
  console.log(`${groups.size} groups: ${changed.length} files written, ${stale.length} old pages removed. Root files written: ${rootChanged.join(', ')||'none'}.`);
}
