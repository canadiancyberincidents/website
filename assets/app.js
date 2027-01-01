/* What runs in the browser. Every page is already complete HTML (tools/build-groups.mjs); this adds filters, search, the tip form and the map switch. */
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* French pages (/fr/): the texts below, and assets/fr.js for the lists. */
const FRENCH=document.documentElement.lang.startsWith('fr'),say=(en,fr)=>FRENCH?fr:en,home=FRENCH?'/fr':'';

/* Filters and search. The code and the full data are only downloaded when someone goes to use them. */
const scope=JSON.parse($('view').dataset.scope||'null');
if(scope){
  const st={filter:'all',q:'',more:0};
  let views,timer,turn=0;
  const load=()=>views??=Promise.all([(FRENCH?import('./fr.js'):Promise.resolve()).then(()=>import('./views.js')),fetch('/incidents.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})]).then(([v,d])=>{v.init(d);return v}).catch(e=>{views=null;throw e});
  const warm=()=>load().catch(()=>{});
  const draw=async()=>{
    const me=++turn;let v;
    try{v=await load()}catch(e){$('count').textContent=say('Could not load the incident list. Check your connection and try again.','Impossible de charger la liste des incidents. Vérifiez votre connexion et réessayez.');return}
    if(me!==turn)return;
    /* The search page starts with links to browse, and shows matching pages above the entries. */
    if(scope.search){
      const none=!st.q&&st.filter==='all';$('browse').hidden=!none;
      history.replaceState(null,'',location.pathname+(st.q?'#'+encodeURIComponent(st.q):''));
      if(none){clearTimeout(timer);$('list').innerHTML=$('count').textContent='';return}
    }
    const r=v.listHTML(scope,st);$('list').innerHTML=(scope.search?v.pageHits(st.q):'')+r.html;
    clearTimeout(timer);timer=setTimeout(()=>{$('count').textContent=r.text},400);
  };
  const chips=document.querySelectorAll('[data-f]');
  chips.forEach(b=>{b.addEventListener('pointerenter',warm,{once:true});b.addEventListener('click',()=>{st.filter=b.dataset.f;st.more=0;chips.forEach(x=>x.setAttribute('aria-pressed',x===b));draw()})});
  $('q').addEventListener('focus',warm,{once:true});
  $('q').addEventListener('input',e=>{st.q=e.target.value.trim();st.more=0;draw()});
  $('list').addEventListener('click',async e=>{
    if(!e.target.closest('#more')||e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();const at=$('list').querySelectorAll('h2 a').length;st.more++;await draw();$('list').querySelectorAll('h2 a')[at]?.focus();
  });
  /* Enter puts the phone's keyboard away so the results show. */
  $('q').addEventListener('keydown',e=>{if(e.key==='Enter'&&matchMedia('(pointer:coarse)').matches)e.target.blur()});
  /* The browser can put typed text back when someone returns to the page. On the search page the words are in the address. */
  const fromHash=()=>{try{$('q').value=decodeURIComponent(location.hash.slice(1))}catch(e){}};
  if(scope.search){if(location.hash)fromHash();else $('q').focus();addEventListener('hashchange',()=>{fromHash();st.q=$('q').value.trim();st.more=0;draw()})}
  addEventListener('pageshow',()=>{if($('q').value){st.q=$('q').value.trim();draw()}});
}

/* Leak groups: search the list. /groups/#name opens that group, or searches for it when several match. */
if($('gq')){
  const cards=[...$('glist').children];
  const draw=()=>{
    const t=$('gq').value.trim().toLowerCase();let n=0;
    cards.forEach(c=>{c.hidden=!c.dataset.s.includes(t);n+=!c.hidden});
    $('gcount').textContent=n===cards.length?say(`${n} groups`,`${n} groupes`):say(`${n} of ${cards.length} groups match`,`${n} ${n<2?'groupe':'groupes'} sur ${cards.length} ${n<2?'correspond':'correspondent'}`);$('gnone').hidden=n>0;
  };
  let term='';try{term=decodeURIComponent(location.hash.slice(1))}catch(e){}
  const hit=term&&cards.map(c=>c.firstElementChild).find(a=>a.getAttribute('href')===`${home}/groups/${term}/`);
  if(hit)location.replace(hit.href);else if(term)$('gq').value=term;
  $('gq').addEventListener('input',draw);addEventListener('pageshow',draw);draw();
}

/* Tip and correction forms: each builds an email; nothing is stored on the site. p is the start of the field ids. */
const mailForm=(form,p,subject,what)=>$(form)?.addEventListener('submit',e=>{
  const mail=e.target.dataset.mail;
  e.preventDefault();
  const v={kind:$(p+'kind')?.value,org:$(p+'org').value.trim(),date:$(p+'date').value,what:$(p+'what').value.trim(),url:$(p+'url').value.trim()};
  const bad=[['org',!v.org,say('Enter the organization affected.','Indiquez l’organisation touchée.')],['what',!v.what,what[1]],['url',v.url&&!/^https?:\/\//.test(v.url),say('Start the link with https://','Le lien doit commencer par https://')]].filter(([f,no,t])=>{$('e-'+f).textContent=no?t:'';no?$(p+f).setAttribute('aria-invalid','true'):$(p+f).removeAttribute('aria-invalid');return no});
  if(bad.length){$('t-msg').className='';$('t-msg').textContent='';$(p+bad[0][0]).focus();return}
  const body=[v.kind&&say('About: ','Sujet : ')+v.kind,say('Organization: ','Organisation : ')+v.org,v.date&&say('Date: ','Date : ')+v.date,what[0]+v.what,v.url&&say('Source: ','Source : ')+v.url].filter(Boolean).join('\n');
  const href=`mailto:${mail}?subject=${encodeURIComponent(subject+v.org)}&body=${encodeURIComponent(body)}`;
  const a=document.createElement('a');a.href=href;a.click();
  $('t-msg').className='mt-4 rounded-lg border border-amber-300 bg-amber-300 px-3.5 py-3 text-slate-900';
  const again=t=>`<a class="font-bold underline" href="${esc(href)}">${t}</a>`;
  $('t-msg').innerHTML=say(`Your email app should open with the message ready. Press Send there to submit it. If nothing opened, ${again('open the email again')} or write to ${esc(mail)}.`,`Votre application de courriel devrait s’ouvrir avec le message prêt. Appuyez sur Envoyer pour le transmettre. Si rien ne s’est ouvert, ${again('ouvrez de nouveau le courriel')} ou écrivez à ${esc(mail)}.`);
});
mailForm('tip','t-','[Tip form] New tip: ',[say('What happened: ','Ce qui s’est passé : '),say('Describe what happened.','Décrivez ce qui s’est passé.')]);
mailForm('fix','f-','[Correction] ',[say('What is wrong or missing: ','Ce qui est inexact ou manquant : '),say('Tell us what is wrong or what to add.','Dites-nous ce qui est inexact ou ce qu’il faut ajouter.')]);
/* "Correct this" links carry the organization and date after the #. */
if($('fix')&&location.hash){
  try{const [org,date]=decodeURIComponent(location.hash.slice(1)).split('|');$('f-org').value=org;if(/^\d{4}-\d\d-\d\d$/.test(date))$('f-date').value=date}catch(e){}
}

/* Data page: the copy buttons beside the credit. If the browser refuses, the text is selected instead, ready to copy by hand. */
document.querySelectorAll('[data-copy]').forEach(b=>{
  const label=b.textContent;let timer;b.hidden=false;
  const tell=(short,long)=>{b.textContent=short;$('copied').textContent=long;clearTimeout(timer);timer=setTimeout(()=>{b.textContent=label;$('copied').textContent=''},3000)};
  b.addEventListener('click',async()=>{
    const code=$(b.dataset.copy);
    try{await navigator.clipboard.writeText(code.textContent);tell(say('Copied','Copié'),say('Credit copied.','Mention copiée.'))}
    catch(e){getSelection().selectAllChildren(code);tell(say('Selected','Sélectionné'),say('The text is selected. Copy it with your keyboard or menu.','Le texte est sélectionné. Copiez-le avec le clavier ou le menu.'))}
  });
});

/* API page: runs an address and shows the answer. Without this, the examples are plain links to it. */
if($('api-form')){
  const out=$('api-out'),stat=$('api-stat');let turn=0;
  for(const e of [$('api-form'),out,stat])e.hidden=false;
  const run=async()=>{
    let a=$('api-addr').value.trim().replace(/^(GET\s+)?(https?:\/\/[^/]+)?/i,'');if(!a.startsWith('/api/v1/')){stat.textContent=say('The address must start with /api/v1/','L’adresse doit commencer par /api/v1/');return}
    const me=++turn;stat.textContent=say('Loading…','Chargement…');
    try{
      const r=await fetch(a);let t=await r.text();if(me!==turn)return;
      if(r.status===429){stat.textContent=say('Too many requests (status 429). Wait a few seconds and try again.','Trop de demandes (statut 429). Attendez quelques secondes et réessayez.');return}
      const kb=Math.max(1,Math.round(new Blob([t]).size/1024));let n='';
      if(/json/.test(r.headers.get('content-type'))){const j=JSON.parse(t);if(j.total!==undefined)n=say(`${j.total} found · `,`${j.total} ${j.total<2?'résultat':'résultats'} · `);t=JSON.stringify(j,null,2)}
      stat.textContent=`${n}${say('status','statut')} ${r.status} · ${kb} ${say('KB','ko')}`;
      out.textContent=t.length>20000?t.slice(0,20000)+'\n\n'+say('… Shortened here. Open the address to see everything.','… Abrégé ici. Ouvrez l’adresse pour tout voir.'):t;out.scrollTop=0;
    }catch(e){if(me===turn)stat.textContent=say('No answer. Check your connection and try again.','Aucune réponse. Vérifiez votre connexion et réessayez.')}
  };
  $('api-form').addEventListener('submit',e=>{e.preventDefault();run()});
  document.querySelectorAll('[data-try]').forEach(l=>l.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();$('api-addr').value=decodeURI(l.getAttribute('href'));run();$('try').scrollIntoView({block:'nearest'})}));
  run();
}

/* A link to one question on the FAQ page, such as /faq/#security, opens it. */
const openAsked=()=>{const d=/^#[\w-]+$/.test(location.hash)&&$(location.hash.slice(1));if(d&&d.tagName==='DETAILS'){d.open=true;d.scrollIntoView()}};
addEventListener('hashchange',openAsked);openAsked();

/* Map page: this adds the switch between totals and rates, and the label that follows the pointer. */
function mapTip(){
  const map=$('map'),tip=$('tip');if(!map||!tip)return;
  const sw=$('mapsw'),btns=[...sw.children];sw.hidden=false;
  btns.forEach(b=>b.addEventListener('click',()=>{$('mapfig').dataset.show=b.dataset.show;btns.forEach(x=>x.setAttribute('aria-pressed',x===b))}));
  const box=map.parentElement,hide=()=>{tip.hidden=true};
  const show=(a,x,y)=>{
    tip.replaceChildren(...a.dataset.tip.split('|').map((t,n)=>{const d=document.createElement('div');d.textContent=t;if(!n)d.className='font-bold';return d}));
    tip.hidden=false;const r=box.getBoundingClientRect();
    tip.style.left=Math.max(4,Math.min(x-r.left+14,r.width-tip.offsetWidth-4))+'px';
    tip.style.top=Math.max(4,y-r.top-tip.offsetHeight-12)+'px';
  };
  map.addEventListener('pointermove',e=>{const a=e.target.closest('a');a&&e.pointerType!=='touch'?show(a,e.clientX,e.clientY):hide()});
  map.addEventListener('pointerleave',hide);
  map.addEventListener('focusin',e=>{const a=e.target.closest('a');if(a?.matches(':focus-visible')){const r=a.getBoundingClientRect();show(a,r.left+r.width/2,r.top+r.height/2)}});
  map.addEventListener('focusout',hide);
}
mapTip();

/* The time of the last update, on wide screens where the header shows it. The home page already has it. */
if($('head-upd').dataset.live&&matchMedia('(min-width:64rem)').matches)fetch('/updated.json',{cache:'no-cache'}).then(r=>r.json()).then(u=>{$('head-upd').textContent=say(u.text,u.fr)}).catch(()=>{});
$('skip').addEventListener('click',e=>{e.preventDefault();$('view').focus({preventScroll:true});$('view').scrollIntoView()});
$('top').addEventListener('click',()=>{scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});document.querySelector('header a').focus({preventScroll:true})});
/* The language link keeps what comes after the #, such as the words searched for. */
$('lang')?.addEventListener('click',e=>{e.currentTarget.hash=location.hash});
$('cyear').textContent=Math.max(2026,new Date().getFullYear());
