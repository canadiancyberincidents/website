/* What runs in the browser. Every page is already complete HTML (tools/build-groups.mjs); this adds filters, search, the tip form and the map switch. */
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Filters and search. The code and the full data are only downloaded when someone goes to use them. */
const scope=JSON.parse($('view').dataset.scope||'null');
if(scope){
  const st={filter:'all',q:'',more:0};
  let views,timer,turn=0;
  const load=()=>views??=Promise.all([import('./views.js'),fetch('/incidents.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})]).then(([v,d])=>{v.init(d);return v}).catch(e=>{views=null;throw e});
  const warm=()=>load().catch(()=>{});
  const draw=async()=>{
    const me=++turn;let v;
    try{v=await load()}catch(e){$('count').textContent='Could not load the incident list. Check your connection and try again.';return}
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
    $('gcount').textContent=n===cards.length?`${n} groups`:`${n} of ${cards.length} groups match`;$('gnone').hidden=n>0;
  };
  let term='';try{term=decodeURIComponent(location.hash.slice(1))}catch(e){}
  const hit=term&&cards.map(c=>c.firstElementChild).find(a=>a.getAttribute('href')===`/groups/${term}/`);
  if(hit)location.replace(hit.href);else if(term)$('gq').value=term;
  $('gq').addEventListener('input',draw);addEventListener('pageshow',draw);draw();
}

/* Tip and correction forms: each builds an email; nothing is stored on the site. p is the start of the field ids. */
const mailForm=(form,p,subject,what)=>$(form)?.addEventListener('submit',e=>{
  const mail=e.target.dataset.mail;
  e.preventDefault();
  const v={kind:$(p+'kind')?.value,org:$(p+'org').value.trim(),date:$(p+'date').value,what:$(p+'what').value.trim(),url:$(p+'url').value.trim()};
  const bad=[['org',!v.org,'Enter the organization affected.'],['what',!v.what,what[1]],['url',v.url&&!/^https?:\/\//.test(v.url),'Start the link with https://']].filter(([f,no,t])=>{$('e-'+f).textContent=no?t:'';no?$(p+f).setAttribute('aria-invalid','true'):$(p+f).removeAttribute('aria-invalid');return no});
  if(bad.length){$('t-msg').className='';$('t-msg').textContent='';$(p+bad[0][0]).focus();return}
  const body=[v.kind&&'About: '+v.kind,'Organization: '+v.org,v.date&&'Date: '+v.date,what[0]+v.what,v.url&&'Source: '+v.url].filter(Boolean).join('\n');
  const href=`mailto:${mail}?subject=${encodeURIComponent(subject+v.org)}&body=${encodeURIComponent(body)}`;
  const a=document.createElement('a');a.href=href;a.click();
  $('t-msg').className='mt-4 rounded-lg border border-amber-300 bg-amber-300 px-3.5 py-3 text-slate-900';
  $('t-msg').innerHTML=`Your email app should open with the message ready. Press Send there to submit it. If nothing opened, <a class="font-bold underline" href="${esc(href)}">open the email again</a> or write to ${esc(mail)}.`;
});
mailForm('tip','t-','[Tip form] New tip: ',['What happened: ','Describe what happened.']);
mailForm('fix','f-','[Correction] ',['What is wrong or missing: ','Tell us what is wrong or what to add.']);
/* "Correct this" links carry the organization and date after the #. */
if($('fix')&&location.hash){
  try{const [org,date]=decodeURIComponent(location.hash.slice(1)).split('|');$('f-org').value=org;if(/^\d{4}-\d\d-\d\d$/.test(date))$('f-date').value=date}catch(e){}
}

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
if($('head-upd').dataset.live&&matchMedia('(min-width:64rem)').matches)fetch('/updated.json',{cache:'no-cache'}).then(r=>r.json()).then(u=>{$('head-upd').textContent=u.text}).catch(()=>{});
$('skip').addEventListener('click',e=>{e.preventDefault();$('view').focus({preventScroll:true});$('view').scrollIntoView()});
$('top').addEventListener('click',()=>{scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});document.querySelector('header a').focus({preventScroll:true})});
$('cyear').textContent=Math.max(2026,new Date().getFullYear());
