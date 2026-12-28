/* Refreshes profiles/figures.json (each group's latest listing and listing counts) from a saved copy of ransomware.live's group list.
     curl -sS -m 60 -o /tmp/groups.html https://www.ransomware.live/groups
     node tools/update-figures.mjs /tmp/groups.html
     node tools/build-groups.mjs
   It changes nothing if the page looks wrong, and keeps the old figures of a group that is missing from the page. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..'),out=join(root,'profiles','figures.json');
/* Keep the same as slug() in assets/views.js. */
const slug=g=>g.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Toronto'});
const file=process.argv[2];if(!file)throw Error('Give the path of the saved group list.');
const seen={};
for(const b of readFileSync(file,'utf8').split('rl-group-item').slice(1)){
  const path=b.match(/href="\/group\/([^"#]+)"/)?.[1],latest=b.match(/Last victim:<\/strong>\s*(\d{4}-\d\d-\d\d)/)?.[1],total=b.match(/<\/i>\s*([\d,]+) victims?\b/)?.[1],recent=b.match(/([\d,]+)\s*last\s*30d/)?.[1];
  if(!path||!latest||!total)continue;
  const num=s=>+(s||'0').replace(/,/g,'');
  seen[slug(decodeURIComponent(path.replace(/&#39;/g,"'").replace(/&amp;/g,'&')))]={latest,total:num(total),recent:num(recent)};
}
const n=Object.keys(seen).length;
if(n<300)throw Error(`Only ${n} groups found in the page, expected 300 or more. Nothing changed.`);
if(Object.values(seen).some(x=>Date.parse(x.latest)>Date.now()+2*864e5))throw Error('The page has a date in the future. Nothing changed.');
const old=existsSync(out)?JSON.parse(readFileSync(out,'utf8')):{groups:{}};
const ours=[...new Set(JSON.parse(readFileSync(join(root,'incidents.json'),'utf8')).claims.map(c=>c.group).filter(Boolean).map(slug))].sort();
const missing=ours.filter(s=>!seen[s]),groups={};
if(missing.length>ours.length/4)throw Error(`${missing.length} of our ${ours.length} groups are missing from the page. Nothing changed.`);
for(const s of ours){const v=seen[s]||old.groups[s];if(v)groups[s]=v}
writeFileSync(out,JSON.stringify({checked:today,source:'https://www.ransomware.live/groups',groups},null,1)+'\n');
console.log(`${Object.keys(groups).length} groups updated from ${n} on the page.${missing.length?` Not on the page: ${missing.join(', ')}.`:''}`);
