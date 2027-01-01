/* Runs on Cloudflare for addresses under /api/v1/ only (run_worker_first in wrangler.jsonc). Every other address is a plain file and never reaches this.
   The data is the JSON download, packed in with the code at each push, so the API and the files always match. */
import {createApi} from './api.mjs';
import data from '../data/canadian-cyber-incidents.json';
const handle=createApi(data);
export default{async fetch(request,env){
  if(!new URL(request.url).pathname.startsWith('/api/v1/'))return env.ASSETS.fetch(request);
  let r;
  try{r=handle(request.url,request.method)}
  catch(e){r={status:500,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'},body:JSON.stringify({error:{code:'server_error',en:'Something went wrong. Please try again later.',fr:'Une erreur est survenue. Veuillez réessayer plus tard.'}})}}
  return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:r.headers});
}};
