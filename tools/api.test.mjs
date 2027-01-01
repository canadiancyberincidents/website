/* Checks tools/api.mjs against the current data: node tools/api.test.mjs */
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createApi} from './api.mjs';
const d=JSON.parse(readFileSync(new URL('../data/canadian-cyber-incidents.json',import.meta.url),'utf8')),api=createApi(d);
let n=0;const ok=(c,m)=>{assert(c,m);n++},get=u=>{const r=api('/api/v1/'+u);return{status:r.status,j:JSON.parse(r.body)}},total=u=>get(u).j.total;
ok(total('incidents')===d.incidents.length&&get('incidents').j.total_incidents===d.about.counts.incidents);ok(total('claims')===d.claims.length);
/* Every way to name a province gives the same answer as its code. */
const P={AB:['ab','alberta','Alta','Alta.','Alb.'],BC:['bc','B.C.','british columbia','british-columbia','Colombie-Britannique','C.-B.','CB'],MB:['mb','Manitoba','Man','man.','MAN'],NB:['N.B.','new brunswick','Nouveau-Brunswick','N.-B.'],NL:['nl','Nfld','Nfld.','newfoundland','Labrador','newfoundland and labrador','Terre-Neuve','T.-N.-L.','TNL'],NS:['N.S.','nova scotia','Nouvelle-Écosse','nouvelle-ecosse','N.-É.'],NT:['NWT','N.W.T.','northwest territories','T.N.-O.','TNO'],NU:['nunavut','Nvt'],ON:['on','Ont','ont.','ONTARIO'],PE:['PEI','P.E.I.','pei','prince edward island','Î.-P.-É.','IPE','ÎPÉ','ile-du-prince-edouard'],QC:['qc','Que','Qué.','quebec','québec','QUÉBEC','PQ','P.Q.'],SK:['Sask','sask.','saskatchewan'],YT:['Yukon','yuk','Y.T.','Yn']};
ok(Object.keys(P).sort().join()===d.codes.province.map(c=>c.code).sort().join());
for(const[c,l]of Object.entries(P)){const t=d.incidents.filter(r=>r.province?.code===c).length;for(const x of[c,...l]){const r=get('incidents?limit=500&province='+encodeURIComponent(x));ok(r.status===200&&r.j.total===t&&r.j.results.every(i=>i.province.code===c),x)}}
ok(total('incidents?province=Ont,man')===total('incidents?province=ON')+total('incidents?province=MB'));
/* Every code, by code and by both names. */
for(const[p,k]of[['sector','sector_group'],['status','status'],['data','data'],['attack','attack']])for(const c of d.codes[k]){const t=total(`incidents?${p}=${c.code}`);for(const x of[c.en,c.fr])if(!x.includes(','))ok(total(`incidents?${p}=${encodeURIComponent(x)}`)===t,x)}
for(const g of new Set(d.claims.map(c=>c.group)))ok(total('claims?group='+encodeURIComponent(g.toLowerCase()))===d.claims.filter(c=>c.group===g).length,g);
ok(total('incidents?q=energir')===total('incidents?q=%C3%89nergir')&&total('incidents?q=energir')>0);
let u='incidents?limit=200';const seen=new Set();while(u){const r=get(u).j;r.results.forEach(x=>seen.add(x.id));u=r.next&&r.next.split('/v1/')[1]}ok(seen.size===d.incidents.length,'paging');
const one=d.incidents.find(i=>d.claims.some(c=>c.related_incident?.id===i.id)),fr=get(`incidents/${one.id}?lang=fr`).j;ok(fr.result.title===one.title.fr&&fr.claims.length>0&&fr.notice&&!JSON.stringify(fr.result).includes('"en":'));
ok(get(`claims/${d.claims[0].id}`).j.result.id===d.claims[0].id);ok(get('stats').j.incidents===d.about.counts.incidents);ok(get('codes?lang=fr').j.codes.province.find(c=>c.code==='QC').name==='Québec');
for(const[x,s,c]of[['incidents?provnce=ON',400,'unknown_parameter'],['incidents?province=ZZ',400,'bad_value'],['incidents?province=',400,'bad_value'],['incidents?from=2026-02-30',400,'bad_date'],['incidents?limit=501',400,'bad_number'],['incidents?q='+'a'.repeat(101),400,'too_long'],['incidents?lang=en&lang=fr',400,'repeated_parameter'],['incidents?status=constructor',400,'bad_value'],['incidents/__proto__',404,'not_found'],['incidents/nope',404,'not_found'],['nope',404,'not_found'],['stats?limit=1',400,'unknown_parameter']]){const r=get(x);ok(r.status===s&&r.j.error.code===c&&r.j.error.en&&r.j.error.fr,x)}
ok(api('/api/v1/incidents','POST').status===405&&api('/api/v1/incidents','OPTIONS').status===204);
ok(api('/api/v1/claims?format=md&lang=fr').body.includes('n’est pas une fuite confirmée'));ok(api('/api/v1/incidents?format=csv&limit=500').body.split('\r\n').length===502);
console.log(`The API passed ${n} checks.`);
