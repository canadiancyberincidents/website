/* Heroicons from jsDelivr. Each icon is a React component; its element tree is turned into plain SVG. */
const NAMES=['ShieldExclamationIcon','SunIcon','MoonIcon','NewspaperIcon','CalendarDaysIcon','ChartBarIcon','PaperAirplaneIcon','EnvelopeIcon','QuestionMarkCircleIcon','ShieldCheckIcon','MagnifyingGlassIcon','ArrowLeftIcon','ArrowRightIcon','ChevronDownIcon','ArrowUpIcon'];
const svg={};
const node=el=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',el.type);
  for(const[k,v]of Object.entries(el.props)){
    if(k==='children'||k==='ref'||v==null)continue;
    n.setAttribute(/^(viewBox|aria-|data-)/.test(k)?k:k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),v);
  }
  [el.props.children].flat().filter(c=>c&&c.type).forEach(c=>n.append(node(c)));
  return n;
};
const paint=()=>document.querySelectorAll('[data-icon]:empty').forEach(s=>{const i=svg[s.dataset.icon];if(i)s.append(i.cloneNode(true))});
new MutationObserver(paint).observe(document.body,{childList:true,subtree:true});
await Promise.all(NAMES.map(async name=>{
  try{
    const C=(await import(`https://cdn.jsdelivr.net/npm/@heroicons/react@2.2.0/24/outline/esm/${name}.js/+esm`)).default;
    svg[name]=node(C.render({},null));
  }catch(e){}
}));
paint();
