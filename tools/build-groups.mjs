/* Writes groups/<slug>/index.html for every leak group in incidents.json, plus groups/index.html and groups/pages.json.
   Each page is index.html with its own title, description and address; the list itself is drawn from incidents.json in the browser.
   Run after changing index.html or adding a claim by a new group:  node tools/build-groups.mjs
   Check that everything is up to date without writing:             node tools/build-groups.mjs --check */
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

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

const groups=new Map();
for(const {group} of JSON.parse(readFileSync(join(root,'incidents.json'),'utf8')).claims){
  if(!group)continue;
  const s=slug(group);
  if(!s)throw Error(`No usable address for group "${group}"`);
  if(groups.has(s)&&groups.get(s)!==group)throw Error(`"${group}" and "${groups.get(s)}" would share /groups/${s}/`);
  groups.set(s,group);
}
const files=new Map([
  ['index.html',page({attrs:'data-page="groups"',title:'Leak groups',path:'/groups/',desc:'Ransomware and extortion groups that have named Canadian organizations on their leak sites since 2020.'})],
  ['pages.json',JSON.stringify([...groups.keys()].sort(),null,1)+'\n']]);
for(const [s,g] of groups)files.set(`${s}/index.html`,page({attrs:`data-page="group" data-group="${esc(g)}"`,title:g,path:`/groups/${s}/`,desc:`Canadian organizations named on the ${g} leak site since 2020, with dates, sectors and sources. Claims are not confirmed breaches.`}));

const changed=[...files].filter(([f,h])=>!existsSync(join(out,f))||readFileSync(join(out,f),'utf8')!==h).map(([f])=>f);
const stale=existsSync(out)?readdirSync(out,{withFileTypes:true}).filter(d=>d.isDirectory()&&!groups.has(d.name)).map(d=>d.name):[];
if(check){
  if(changed.length||stale.length){console.error(`Out of date: ${[...changed,...stale].join(', ')}\nRun: node tools/build-groups.mjs`);process.exit(1)}
  console.log(`${groups.size} group pages are up to date.`);
}else{
  for(const f of changed){mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),files.get(f))}
  for(const s of stale)rmSync(join(out,s),{recursive:true});
  console.log(`${groups.size} groups: ${changed.length} files written, ${stale.length} old pages removed.`);
}
