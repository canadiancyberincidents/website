/* Lists the next group profiles to translate into French: those with no file in profiles/fr/, most Canadian claims first.
   Run:   node tools/next-french.mjs [how many, 5 if left out] */
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

const root=join(dirname(fileURLToPath(import.meta.url)),'..'),read=f=>JSON.parse(readFileSync(join(root,f),'utf8'));
const claims={};for(const c of read('incidents.json').claims)claims[c.group]=(claims[c.group]||0)+1;
const left=readdirSync(join(root,'profiles')).filter(f=>f.endsWith('.json')&&f!=='figures.json'&&!existsSync(join(root,'profiles','fr',f)))
  .map(f=>({f,n:claims[read('profiles/'+f).group]||0})).sort((a,b)=>b.n-a.n||a.f.localeCompare(b.f));
console.log(left.length?`${left.length} left. Next:\n${left.slice(0,+process.argv[2]||5).map(p=>`profiles/${p.f} (${p.n} Canadian claims)`).join('\n')}`:'Every group profile has a French version.');
