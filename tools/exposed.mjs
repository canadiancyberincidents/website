/* /exposed/: what to do if your data was exposed, and one page per type of data with its incidents. Used by build-groups.mjs. v is assets/views.js, already given the data.
   Every step comes from the official page linked beside it, last read on the date in READ. */
/* T`...` gives the French text when assets/fr.js was loaded first; see the top of assets/views.js. */
const FRENCH=!!globalThis.T,T=globalThis.T||((s,...v)=>s.raw?s.reduce((a,b,n)=>a+v[n-1]+b):s);
const LOC=FRENCH?'fr-CA':'en-CA',one=n=>FRENCH?n<2:n===1;
const READ=T`December 28, 2026`;
const S={
  opc:[T`Privacy Commissioner of Canada: Identity theft`,T('https://www.priv.gc.ca/en/privacy-topics/identities/identity-theft/guide_idt/')],
  sin:[T`Service Canada: SIN fraud and data breaches`,T('https://www.canada.ca/en/employment-social-development/services/sin/fraud-data-breaches.html')],
  fcac:[T`Financial Consumer Agency of Canada: Data breaches`,T('https://www.canada.ca/en/financial-consumer-agency/services/protect-financial-information-data-breach.html')],
  card:[T`Financial Consumer Agency of Canada: Credit card fraud`,T('https://www.canada.ca/en/financial-consumer-agency/services/credit-fraud.html')],
  cafc:[T`Canadian Anti-Fraud Centre: If you’re a victim of fraud`,T('https://antifraudcentre-centreantifraude.ca/scams-fraudes/victim-victime-eng.htm')],
  report:[T`Canadian Anti-Fraud Centre: Report fraud and cybercrime`,T('https://antifraudcentre-centreantifraude.ca/report-signalez-eng.htm')],
  cra:[T`Canada Revenue Agency: Protect your account`,T('https://www.canada.ca/en/revenue-agency/corporate/scams-fraud/protect-account.html')]
};
const src=k=>`<a class="lnk" href="${S[k][1]}">${S[k][0]}</a>`;
/* code, address, name, short line, steps [text, source] */
const TYPES=[
  ['sin','social-insurance-number',T`Social insurance number`,T`Can be used to open accounts or claim benefits in your name.`,[
    [T`Ask Equifax (1-800-465-7166) and TransUnion (1-800-663-9980) for your credit report, and consider a fraud alert. There may be a fee.`,'sin'],
    [T`Watch your credit reports, bank and card statements, and mail for anything you don’t recognize.`,'sin'],
    [T`You don’t need to tell the SIN Program that your number was in a breach. A new number is issued only if there is proof that yours was used for fraud.`,'sin'],
    [T`Check your CRA account for changes to your address, direct deposit or representatives, and turn on email notifications.`,'cra']]],
  ['id','identity-documents',T`Driver’s licence, passport or other ID`,T`Can be used to impersonate you.`,[
    [T`For a driver’s licence, contact the province or territory that issued it and ask whether to replace it.`,'opc'],
    [T`For a passport, call 1-800-O-Canada (1-800-622-6232).`,'opc'],
    [T`Ask Equifax and TransUnion for a fraud alert, so that lenders check it is really you.`,'fcac']]],
  ['bank','banking-and-tax',T`Banking, income or tax details`,T`Can be used for fraud or convincing scams.`,[
    [T`Tell your bank or credit union, and follow its advice about your accounts.`,'fcac'],
    [T`Check statements often, and report transactions you didn’t make right away.`,'fcac'],
    [T`Check your CRA account for changes you didn’t make.`,'cra'],
    [T`Ask Equifax and TransUnion for a fraud alert.`,'fcac']]],
  ['card','payment-cards',T`Payment card`,T`Can be used to buy things with your money.`,[
    [T`Contact the card issuer right away and ask for a new card with a new number.`,'opc'],
    [T`Report any transaction you didn’t make, and check every statement.`,'card'],
    [T`If someone may know your PIN, change it immediately.`,'card']]],
  ['health','health-information',T`Health information or health card number`,T`Can be used for scams, embarrassment or misuse of your health card.`,[
    [T`If your health card number was exposed, contact your province or territory and ask what to do.`,'opc'],
    [T`Be careful with calls or messages that mention your health. Someone who knows these details is not necessarily who they say they are.`,''],
    [T`If you are worried about who has your records, you can complain to your provincial or territorial privacy commissioner.`,'']]],
  ['password','passwords',T`Password or security answers`,T`Can be used to get into your accounts.`,[
    [T`Change the password right away, and on every other account where you used the same one.`,'opc'],
    [T`Use a strong, different password for each account.`,'opc'],
    [T`Turn on multi-factor authentication where you can.`,'card']]],
  ['contact','contact-details',T`Name, address, email or phone number`,T`Mostly used for phishing: messages that look real and ask for more.`,[
    [T`Expect convincing emails, texts and calls, including some that mention the breach. Don’t use the links or numbers in them.`,''],
    [T`Contact the organization using details from its own website or an old bill.`,''],
    [T`Never pay someone who offers to recover lost money or data for you.`,'cafc']]]
];
const steps=a=>`<ol class="max-w-[72ch] list-decimal space-y-2.5 pl-5">${a.map(([t,k])=>`<li>${t}${k?` <span class="mute text-sm">(${src(k)})</span>`:''}</li>`).join('')}</ol>`;
const card=(h,b)=>`<section class="card p-4 sm:p-6"><h2 class="mb-3 text-xl font-extrabold tracking-tight">${h}</h2>${b}</section>`;

export function exposedPages(data,v){
  const mains=data.incidents.filter(i=>v.counts(i)),done=v.reviewed();
  const by=c=>done.filter(i=>i.facts.data?.includes(c)),n=x=>`${x} ${one(x)?T`incident`:T`incidents`}`;
  const scope=T`We have reviewed ${done.length} of ${mains.length} incidents so far, newest first. Where the sources don’t say what was exposed, an incident is not on these pages.`;
  const fine=`<p class="mute mt-8 max-w-[80ch] text-sm">${T`This is general information, not legal or financial advice. Steps without a source beside them are our own suggestions. We last read the official pages on ${READ}; if they now say something different, follow them.`}</p>`;
  const hub={path:'/exposed/',title:T`What to do if your data was exposed in a breach`,desc:T`Steps to take in Canada if your SIN, ID, bank details, card, health information or password was exposed, with the incidents involved.`,crumbs:[[T`If your data was exposed`,'/exposed/']],
    html:`<h1 class="h1">${T`If your data was exposed`}</h1><p class="sub">${T`Start with what the organization told you: its notice should say what was involved and what it offers, such as free credit monitoring. Then pick each type of information that applies to you.`}</p>
<ul role="list" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">${TYPES.map(([c,a,name,why])=>`<li><a class="card flex h-full flex-col p-4 no-underline transition hover:border-slate-500 dark:hover:border-amber-300" href="/exposed/${a}/"><b class="text-lg leading-snug font-extrabold">${name}</b><span class="mute mt-1 text-[15px]">${why}</span><span class="mt-auto pt-3 text-sm font-semibold">${T`${n(by(c).length)}, and what to do`}</span></a></li>`).join('')}</ul>
<div class="mt-6 grid gap-4 lg:grid-cols-2">${card(T`For any breach`,steps([
      [T`Take up free credit monitoring if the organization offers it, before the deadline in its notice.`,''],
      [T`Change the password for that account, and anywhere else you used it.`,'opc'],
      [T`Check your bank and card statements, and your credit report, for anything you don’t recognize.`,'fcac'],
      [T`Consider a fraud alert with both Equifax (1-800-465-7166) and TransUnion (1-800-663-9980). Lenders then have to confirm it is you. Ask them too whether you can freeze your credit file where you live.`,'fcac'],
      [T`Keep the notice and a record of what you did and when.`,'opc']]))}${card(T`If someone has already used your information`,steps([
      [T`Tell your bank and any company where an account was opened or used.`,'fcac'],
      [T`Report it to your local police and ask for a file number.`,'cafc'],
      [T`Report it to the Canadian Anti-Fraud Centre online or at 1-888-495-8501, Monday to Friday, 10 am to 4:45 pm Eastern.`,'report'],
      [T`Tell Equifax and TransUnion.`,'cafc'],
      [T`If mail has gone missing, contact Canada Post. For tax or benefits, call the CRA at 1-800-959-8281.`,'cafc']]))}</div>
<p class="mt-6 max-w-[80ch]">${scope} ${T`You can also <a class="lnk" href="/search/">search the whole list</a> for an organization.`}</p>${fine}`};
  return[hub,...TYPES.map(([c,a,name,why,st])=>{
    const l=by(c),path=`/exposed/${a}/`;
    return{path,title:T`${c==='contact'?T`Contact details`:name} exposed: what to do`,desc:T`What to do in Canada if this was exposed: ${name.toLowerCase()}. With ${n(l.length)} where it was or may have been involved.`,crumbs:[[T`If your data was exposed`,'/exposed/'],[name,path]],lastmod:l[0]?.date,
      html:`<nav class="mt-5" aria-label="${T`If your data was exposed`}"><a class="btn" href="/exposed/"><span data-icon="ArrowLeftIcon" class="!size-4" aria-hidden="true"><svg fill="none" stroke="currentColor" stroke-width="1.5"><use href="#ArrowLeftIcon"/></svg></span>${T`All types`}</a></nav>
<h1 class="h1">${name}</h1><p class="sub">${why}</p>
${card(T`What to do`,steps(st)+`<p class="mt-4"><a class="lnk" href="/exposed/">${T`Steps for any breach, and if someone has already used your information`}</a></p>`)}
<section class="mt-10"><h2 class="h2">${T`${n(l.length)} where this was, or may have been, exposed`}</h2><p class="mute mb-4 max-w-[80ch]">${T`Being on this list does not mean that everyone who dealt with the organization is affected. ${scope}`}</p>
<div class="card divide-y divide-slate-200 px-4 sm:px-5 dark:divide-slate-800">${l.map(i=>`<div class="py-4"><p class="mute text-sm font-bold">${v.fmtFull(i)}${i.facts.people?` · ${v.txt(i.facts,'people')}`:''}</p>${v.itemHTML(i,3).replace('py-4 first:pt-0 last:pb-0','mt-1')}</div>`).join('')}</div></section>${fine}`}})];
}
