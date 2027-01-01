/* The Canadian Cyber Incidents API, /api/v1/. tools/worker.mjs runs it on Cloudflare; tools/api-page.mjs writes its documentation, /api/. Check it with: node tools/api.test.mjs
   createApi(data) takes data/canadian-cyber-incidents.json, and returns handle(address, method) -> {status, headers, body}. Read-only: it never changes or stores anything. */
const SITE='https://canadiancyberincidents.com',LANGS=['both','en','fr'],MAX=500;
const fold=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019]/g,"'").toLowerCase();
/* Spaces, hyphens, periods, accents and capitals make no difference: "B.C.", "bc" and "BC" are the same. */
const key=s=>fold(s).replace(/[^a-z0-9]/g,'');
/* Short forms of the provinces and territories, in English and French, written as key() leaves them. Full names and two-letter codes are accepted anyway. */
const SHORT={AB:'alta alb',BC:'cb britcol',MB:'man manit',NB:'newb',NL:'nfld newfoundland labrador nf nfl nfldlab nfldlabrador nfldandlabrador newfoundlandlabrador nflab terreneuve terreneuvelabrador tnl tn',NS:'ne nsco novascot',NT:'nwt tno northwestterritory territoiresdunordouest',NU:'nvt nun nunavt',ON:'ont',PE:'pei ipe peisland princeedwardisl',QC:'que pq',SK:'sask',YT:'yk yn yuk yukonterritory territoireduyukon'};
const two=(en,fr)=>({en,fr});
class Bad extends Error{constructor(status,code,en,fr){super(en);Object.assign(this,{status,code,text:two(en,fr)})}}
/* Text in one language: {en, fr} becomes a string, and a code keeps its code: {code, name}. */
const flat=(x,l)=>{
  if(Array.isArray(x))return x.map(y=>flat(y,l));
  if(!x||typeof x!=='object')return x;
  if('en'in x){const{en,fr,code,...rest}=x,t=x[l]??en;return code?{code,name:t}:Object.keys(rest).length?{text:t,...rest}:t}
  return Object.fromEntries(Object.entries(x).map(([k,y])=>[k,flat(y,l)]));
};
export function createApi(data){
  const {about,codes}=data,lists={incidents:data.incidents,claims:data.claims};
  const text=new Map(),words=r=>{let t=text.get(r);if(!t)text.set(r,t=fold([r.id,r.organization,r.group,r.title?.en,r.title?.fr,r.summary?.en,r.summary?.fr,r.response?.note?.en,r.response?.note?.fr].filter(Boolean).join(' ')));return t};
  for(const k in lists)lists[k].forEach(words);/* Prepared once, when the code starts, so that no visitor waits for it. */
  /* A code can be given as the code, or as its name in English or French, with or without accents: on, Ontario, quebec, sante. */
  const names=Object.fromEntries(Object.entries(codes).map(([k,l])=>[k,new Map(l.flatMap(c=>[[key(c.code),c.code],[key(c.en),c.code],[key(c.fr),c.code]]))]));
  for(const[c,l]of Object.entries(SHORT))for(const s of l.split(' ')){const was=names.province.get(s);if(was&&was!==c)throw Error(`"${s}" is short for two provinces`);names.province.set(s,c)}
  names.group=new Map(data.claims.map(c=>[key(c.group),c.group]));
  const COMMON=['q','from','to','changed_since','sector','lang','limit','offset','format'];
  const KINDS={
    incidents:{params:[...COMMON,'province','status','data','attack','counted'],pick:{province:r=>[r.province?.code],status:r=>[r.status.code],data:r=>(r.facts?.data||[]).map(c=>c.code),attack:r=>[r.facts?.attack?.code]}},
    claims:{params:[...COMMON,'group','response'],pick:{group:r=>[r.group],response:r=>[r.response?.status.code]}}
  };
  const credit=(l,path='/data/')=>{
    const url=SITE+(l==='fr'?'/fr':'')+path,name=about.name[l],s=l==='fr'?'Source\u00a0:':'Source:',lic=about.licence;
    return{text:`${s} ${name}, ${url} (${lic.name})`,html:`${s} <a href="${url}">${name}</a> (<a href="${lic.url}" rel="license">${lic.name}</a>)`,markdown:`${s} [${name}](${url}) ([${lic.name}](${lic.url}))`};
  };
  const both=(f,l)=>l==='both'?{en:f('en'),fr:f('fr')}:f(l);
  const say=(t,l)=>l==='both'?t:t[l];
  const CLAIMS=two('A claim is what a criminal group says. It is not a confirmed breach.','Une revendication est ce qu’affirme un groupe criminel. Ce n’est pas une fuite confirmée.');
  function read(p,kind){
    const spec=KINDS[kind],seen=new Set();
    for(const k of p.keys()){
      if(!spec.params.includes(k))throw new Bad(400,'unknown_parameter',`Unknown parameter "${k.slice(0,40)}". Use: ${spec.params.join(', ')}.`,`Paramètre inconnu «\u00a0${k.slice(0,40)}\u00a0». Utilisez\u00a0: ${spec.params.join(', ')}.`);
      if(seen.has(k))throw new Bad(400,'repeated_parameter',`"${k}" is given twice. Separate several values with commas.`,`«\u00a0${k}\u00a0» est donné deux fois. Séparez plusieurs valeurs par des virgules.`);seen.add(k);
    }
    const one=(k,list,def)=>{const v=p.get(k)??def;if(!list.includes(v))throw new Bad(400,'bad_value',`"${k}" must be one of: ${list.join(', ')}.`,`«\u00a0${k}\u00a0» doit être l’une de ces valeurs\u00a0: ${list.join(', ')}.`);return v};
    const day=k=>{const v=p.get(k);if(v===null)return;const d=/^\d{4}-\d\d-\d\d$/.test(v)&&new Date(v+'T00:00Z');if(!d||isNaN(d)||d.toISOString().slice(0,10)!==v)throw new Bad(400,'bad_date',`"${k}" must be a real date written YYYY-MM-DD.`,`«\u00a0${k}\u00a0» doit être une vraie date au format AAAA-MM-JJ.`);return v};
    const num=(k,def,lo,hi)=>{const v=p.get(k);if(v===null)return def;if(!/^\d{1,6}$/.test(v)||+v<lo||+v>hi)throw new Bad(400,'bad_number',`"${k}" must be a whole number from ${lo} to ${hi}.`,`«\u00a0${k}\u00a0» doit être un nombre entier de ${lo} à ${hi}.`);return +v};
    const many=(k,map)=>{const v=p.get(k);if(v===null)return;return new Set(v.split(',').map(x=>{const c=map.get(key(x));if(c===undefined){const ok=[...new Set(map.values())];throw new Bad(400,'bad_value',`"${x.slice(0,40)}" is not a known ${k}.${ok.length<30?` Use: ${ok.join(', ')}.`:` See ${SITE}/groups/.`}`,`«\u00a0${x.slice(0,40)}\u00a0» n’est pas une valeur connue pour ${k}.${ok.length<30?` Utilisez\u00a0: ${ok.join(', ')}.`:` Voir ${SITE}/fr/groups/.`}`)}return c}))};
    const q=p.get('q')||'';if(q.length>100)throw new Bad(400,'too_long','"q" can have at most 100 characters.','«\u00a0q\u00a0» peut avoir au plus 100 caractères.');
    const f={q:fold(q).split(/[\s,]+/).filter(Boolean),from:day('from'),to:day('to'),since:day('changed_since'),sets:{}};
    const s=many('sector',names.sector_group);if(s)f.sets.sector=s;
    for(const k in spec.pick){const v=many(k,names[k]);if(v)f.sets[k]=v}
    f.counted=p.has('counted')&&one('counted',['yes','no'],'');
    return{f,lang:one('lang',LANGS,'both'),limit:num('limit',100,1,MAX),offset:num('offset',0,0,999999),format:one('format',['json','md','csv'],'json')};
  }
  const find=(kind,f)=>{
    const pick={...KINDS[kind].pick,sector:r=>[r.sector_group.code]},sets=Object.entries(f.sets);
    return lists[kind].filter(r=>(!f.from||r.date>=f.from)&&(!f.to||r.date<=f.to)&&(!f.since||r.last_changed>=f.since)&&(!f.counted||r.counted===(f.counted==='yes'))&&sets.every(([k,s])=>pick[k](r).some(c=>s.has(c)))&&(!f.q.length||f.q.every(w=>words(r).includes(w))));
  };
  const cell=v=>{const t=String(v??'').replace(/^([=+\-@\t\r])/,"'$1");return/[",\n\r]/.test(t)?`"${t.replace(/"/g,'""')}"`:t};
  function csv(kind,rows,l){
    const ls=l==='both'?['en','fr']:[l],per=(n,g)=>ls.map(x=>[ls.length>1&&x==='fr'?n+'_fr':n,r=>g(r)?.[x]]);
    const inc=kind==='incidents',cols=[['id',r=>r.id],...(inc?[['parent_id',r=>r.parent_id]]:[['group',r=>r.group]]),['date',r=>r.date],['date_precision',r=>r.date_precision],['organization',r=>r.organization],
      ...(inc?[...per('title',r=>r.title),...per('summary',r=>r.summary),['province',r=>r.province?.code],...per('status',r=>r.status),['counted',r=>r.counted?'yes':'no'],...per('people_affected',r=>r.facts?.people),['people_min',r=>r.facts?.people?.min],['people_max',r=>r.facts?.people?.max],['data_codes',r=>r.facts?.data.map(c=>c.code).join('; ')],['attack_code',r=>r.facts?.attack?.code],...per('page',r=>r.page)]:[['response',r=>r.response?.status.code],...per('response_note',r=>r.response?.note),['related_incident_id',r=>r.related_incident?.id]]),
      ...per('sector',r=>r.sector_group),['sources',r=>r.sources.map(s=>s.url).join(' ')],['added',r=>r.added],['last_changed',r=>r.last_changed]];
    return'\ufeff'+[cols.map(c=>c[0]),...rows.map(r=>cols.map(c=>c[1](r)))].map(x=>x.map(cell).join(',')).join('\r\n')+'\r\n';
  }
  function md(kind,rows,l,total,next){
    const esc=s=>String(s??'').replace(/([\\`*_[\]<>|])/g,'\\$1');
    const fr=l==='fr',T=(en,f)=>fr?f:en,at=x=>x?.[l]??x?.en;
    const row=r=>{const where=[r.province&&at(r.province),at(r.sector_group)].filter(Boolean).join(', ');
      return kind==='incidents'?`## [${esc(at(r.title))}](${at(r.page)})\n\n- **${r.date_precision==='month'?r.date.slice(0,7):r.date}** · ${esc(r.organization)} · ${where} · ${at(r.status)}${r.summary?`\n- ${esc(at(r.summary))}`:''}${r.facts?.people?`\n- ${T('People affected:','Personnes touchées\u00a0:')} ${esc(at(r.facts.people))}`:''}${r.facts?.data.length?`\n- ${T('Data:','Données\u00a0:')} ${r.facts.data.map(at).join('; ')}`:''}\n- ${T('Sources:','Sources\u00a0:')} ${r.sources.map(s=>`[${esc(s.name)}](${s.url})`).join(', ')}`
      :`- **${r.date}** · ${esc(r.organization)} · ${T('claimed by','revendiqué par')} ${esc(r.group)} · ${where}${r.response?` · ${at(r.response.status)}`:''} · [${esc(r.sources[0].name)}](${r.sources[0].url})`};
    return`# ${about.name[l]}\n\n${credit(l).markdown}\n\n${T(`${total} found, ${rows.length} shown. Data updated ${about.updated}.`,`${total} trouvés, ${rows.length} affichés. Données mises à jour le ${about.updated}.`)}${kind==='claims'?`\n\n> ${CLAIMS[l]}`:''}\n\n${rows.map(row).join(kind==='claims'?'\n':'\n\n')}${next?`\n\n[${T('Next page','Page suivante')}](${next})`:''}\n`;
  }
  const TYPE={json:'application/json; charset=utf-8',md:'text/markdown; charset=utf-8',csv:'text/csv; charset=utf-8'};
  const head={'access-control-allow-origin':'*','x-content-type-options':'nosniff','x-robots-tag':'noindex'};
  /* The credit comes after the results, so the data is what people see first. */
  const last=({attribution,...rest})=>attribution?{...rest,attribution}:rest;
  const reply=(status,body,format='json',extra={})=>({status,headers:{'content-type':TYPE[format],'cache-control':status===200?'public, max-age=900':'no-store',...head,...extra},body:format==='json'?JSON.stringify(last(body)):body});
  const meta=(l,note)=>({api_version:1,data_updated:about.updated,attribution:both(x=>credit(x),l),...(note?{notice:say(note,l)}:{})});
  function route(url,method){
    if(method==='OPTIONS')return{status:204,headers:{...head,'access-control-allow-methods':'GET, HEAD, OPTIONS','access-control-max-age':'86400'},body:null};
    if(method!=='GET'&&method!=='HEAD')throw new Bad(405,'read_only','This API is read-only. Use GET.','Cette API est en lecture seule. Utilisez GET.');
    const p=url.searchParams,m=/^\/api\/v1\/(incidents|claims|stats|codes)(?:\/([a-z0-9-]{1,120}))?\/?$/.exec(url.pathname);
    const lost=()=>new Bad(404,'not_found',`Nothing at this address. See ${SITE}/api/.`,`Rien à cette adresse. Voir ${SITE}/fr/api/.`);
    if(!m||m[2]&&m[1]!=='incidents'&&m[1]!=='claims')throw lost();
    const [,kind,id]=m,onlyLang=()=>{for(const k of p.keys())if(k!=='lang')throw new Bad(400,'unknown_parameter','Only "lang" can be used here.','Seul «\u00a0lang\u00a0» peut être utilisé ici.');const l=p.get('lang')??'both';if(!LANGS.includes(l))throw new Bad(400,'bad_value',`"lang" must be one of: ${LANGS.join(', ')}.`,`«\u00a0lang\u00a0» doit être l’une de ces valeurs\u00a0: ${LANGS.join(', ')}.`);return l};
    const as=(x,l)=>l==='both'?x:flat(x,l);
    if(kind==='codes'){const l=onlyLang();return reply(200,{...meta(l),codes:as(codes,l),groups:[...new Set(names.group.values())].sort((a,b)=>a.localeCompare(b,'en'))})}
    if(id){
      const l=onlyLang(),r=lists[kind].find(x=>x.id===id);if(!r)throw new Bad(404,'not_found',`No ${kind==='claims'?'claim':'incident'} has the id "${id}".`,`Aucun${kind==='claims'?'e revendication':' incident'} n’a l’id «\u00a0${id}\u00a0».`);
      const path=r.page&&new URL(r.page.en).pathname,more=kind==='incidents'?{updates:as(lists.incidents.filter(x=>x.parent_id===id),l),claims:as(lists.claims.filter(x=>x.related_incident?.id===id),l)}:{};
      return reply(200,{...meta(l,kind==='claims'||more.claims?.length?CLAIMS:null),attribution:both(x=>credit(x,path||undefined),l),result:as(r,l),...more});
    }
    if(kind==='stats'){
      const q=new URLSearchParams(p);if(q.has('limit')||q.has('offset')||q.has('format'))throw new Bad(400,'unknown_parameter','"limit", "offset" and "format" don’t apply to stats.','«\u00a0limit\u00a0», «\u00a0offset\u00a0» et «\u00a0format\u00a0» ne s’appliquent pas à stats.');
      const{f,lang:l}=read(q,'incidents'),rows=find('incidents',f).filter(r=>r.counted);
      const count=(list,get)=>list.map(c=>({...as(c,l),incidents:rows.filter(r=>get(r).includes(c.code)).length})).filter(c=>c.incidents).sort((a,b)=>b.incidents-a.incidents);
      const y={};for(const r of rows)y[r.date.slice(0,4)]=(y[r.date.slice(0,4)]||0)+1;
      return reply(200,{...meta(l,two('Each incident counts once per organization. Claims are not counted.','Chaque incident compte une fois par organisation. Les revendications ne sont pas comptées.')),incidents:rows.length,by_year:y,by_province:count(codes.province,r=>[r.province?.code]),by_sector:count(codes.sector_group,r=>[r.sector_group.code]),by_data:count(codes.data,r=>(r.facts?.data||[]).map(c=>c.code)),by_attack:count(codes.attack,r=>[r.facts?.attack?.code])});
    }
    const{f,lang,limit,offset,format}=read(p,kind),all=find(kind,f),rows=all.slice(offset,offset+limit);
    let next=null;if(offset+limit<all.length){const q=new URLSearchParams(p);q.set('offset',offset+limit);next=`${SITE}/api/v1/${kind}?${q}`}
    if(format==='csv')return reply(200,csv(kind,rows,lang),'csv',{'content-disposition':`attachment; filename="${kind}.csv"`,...(next?{link:`<${next}>; rel="next"`}:{})});
    if(format==='md')return reply(200,md(kind,rows,lang==='fr'?'fr':'en',all.length,next),'md');
    return reply(200,{...meta(lang,kind==='claims'?CLAIMS:null),total:all.length,...(kind==='incidents'?{total_incidents:all.filter(r=>r.counted).length}:{}),count:rows.length,limit,offset,next,results:as(rows,lang)});
  }
  return(address,method='GET')=>{
    try{return route(new URL(address,SITE),method)}
    catch(e){if(e instanceof Bad)return reply(e.status,{error:{code:e.code,...e.text}},'json',e.status===405?{allow:'GET, HEAD, OPTIONS'}:{});throw e}
  };
}
