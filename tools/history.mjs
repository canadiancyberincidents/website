/* data/history.json: the fixed ID of every entry, the day it was added and the day it last changed, for the files in data/. Written by tools/build-groups.mjs, never by hand.
   An incident's ID is the last part of its page address. Updates, notices and claims get one made from the organization and date. Once given, an ID is kept, and never given to another entry. */
import {createHash} from 'node:crypto';
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
export const fingerprint=x=>createHash('sha256').update(JSON.stringify(sorted(x))).digest('hex').slice(0,12);
const keyOf=e=>[e.date,e.org,e.group||''].join('|');
/* old: what the file holds now. today: YYYY-MM-DD in Toronto. Returns the ID and dates of each entry, and the new text of the file. */
export function track(data,v,old,today){
  const info=new Map(),out={};
  const name=s=>v.slug(s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'')).slice(0,60).replace(/-$/,'')||'entry';
  for(const kind of['incidents','claims']){
    const rows=old[kind],used=new Set(Object.keys(rows)),taken=new Set(),byKey=new Map(),ids=new Map();
    for(const [id,r] of Object.entries(rows))byKey.set(r.key,[...(byKey.get(r.key)||[]),id]);
    const give=(e,id)=>{if(taken.has(id))throw Error(`data/history.json: two entries would share the ID "${id}"`);ids.set(e,id);taken.add(id)};
    const main=e=>kind==='incidents'&&v.mainOf(e)===e;
    for(const e of data[kind])if(main(e))give(e,v.incidentUrl(e).split('/')[2]);
    const rest=data[kind].filter(e=>!main(e)),free=e=>(byKey.get(keyOf(e))||[]).filter(id=>!taken.has(id));
    /* The same headline first, so that two updates on one day keep their own IDs. Then any other entry with the same date and organization, whose headline was corrected. */
    for(const e of rest){const id=free(e).find(id=>rows[id].title===fingerprint(e.title||''));if(id)give(e,id)}
    for(const e of rest)if(!ids.has(e)){
      let id=free(e).find(id=>!rows[id].gone);
      if(!id){const base=kind==='claims'?`${name(e.org)}-${name(e.group||'unknown')}-${e.date}`:`${name(e.org)}-${e.date}-${e.status==='update'||e.status==='notice'?e.status:'report'}`;id=base;for(let n=2;used.has(id)||taken.has(id);n++)id=`${base}-${n}`}
      give(e,id);
    }
    out[kind]={};
    for(const e of data[kind]){
      const id=ids.get(e),was=rows[id],hash=fingerprint(e);
      const row={key:keyOf(e),title:fingerprint(e.title||''),added:was?.added||today,changed:was?.hash===hash?was.changed:today,hash};
      out[kind][id]=row;info.set(e,{id,added:row.added,changed:row.changed});
    }
    /* Entries that were removed keep their line, so their ID is not given to a different entry. */
    for(const id of Object.keys(rows))if(!out[kind][id])out[kind][id]={...rows[id],gone:true};
  }
  const list=o=>Object.entries(o).map(([id,r])=>`  ${JSON.stringify(id)}: ${JSON.stringify(r)}`).join(',\n');
  return{info,text:`{\n "incidents": {\n${list(out.incidents)}\n },\n "claims": {\n${list(out.claims)}\n }\n}\n`};
}
