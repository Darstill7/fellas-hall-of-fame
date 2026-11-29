// Provider adapter: stage immutable endpoint receipts; no publication or Fellas constants.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const validId=x=>typeof x==='string'&&/^\d{1,30}$/.test(x);
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
export async function discoverLeagueHistory(id,get){
 assert(validId(id),'Numeric string league ID required');
 const seen=new Set(),chain=[];
 while(id){
  assert(validId(id),'Invalid predecessor ID');
  assert(!seen.has(id),'Cyclic predecessor chain');
  assert(chain.length<100,'History limit exceeded');
  seen.add(id);
  const league=await get('league/'+id);
  assert(league&&String(league.league_id)===id&&league.sport==='nfl','Invalid NFL league response');
  assert(/^\d{4}$/.test(String(league.season)),'Missing season');
  if(chain.length)assert(Number(league.season)<Number(chain.at(-1).season),'Nondecreasing predecessor season');
  chain.push(league);id=league.previous_league_id?String(league.previous_league_id):null;
 }
 return chain;
}
export function seasonEndpoints(league){
 const id=String(league.league_id);assert(validId(id));
 const prefix='league/'+id+'/';
 // Probe all possible NFL fantasy periods; never infer a missing week from an empty array.
 const periods=Number(league.season)<=2020?17:18;
 return ['users','rosters','drafts','winners_bracket','losers_bracket','traded_picks',
 ...Array.from({length:periods},(_,i)=>'matchups/'+(i+1)),
 ...Array.from({length:periods+1},(_,i)=>'transactions/'+i)].map(s=>prefix+s);
}
export async function stageLeague(id,{get,save,now=()=>new Date().toISOString()}){
 const manifest={schema:'league-source-manifest-v1',provider:'sleeper',requestedLeagueId:id,observedAt:now(),status:'staged_not_validated',seasons:[],coverage:[]};
 const collect=async endpoint=>{
  try{
   const payload=await get(endpoint);
   assert(payload!==null&&payload!==undefined,'Null payload');
   const bytes=JSON.stringify(payload);
   const sha256=hash(bytes);
   await save(sha256,bytes);
   manifest.coverage.push({endpoint,sha256,observedAt:now(),status:'observed',count:Array.isArray(payload)?payload.length:null});
   return payload;
  }catch(e){manifest.coverage.push({endpoint,status:'failed',observedAt:now(),error:String(e.message||e)});throw e}
 };
 const chain=await discoverLeagueHistory(id,collect);
 manifest.familyRootId=String(chain.at(-1).league_id);
 for(const league of chain){
  const seasonId=String(league.league_id);
  manifest.seasons.push({seasonId,year:Number(league.season),status:league.status,previousLeagueId:league.previous_league_id??null});
  for(const endpoint of seasonEndpoints(league)){
   let data;
   try{data=await collect(endpoint);assert(Array.isArray(data),'Expected array');}
   catch(e){const row=manifest.coverage.at(-1);if(row.status==='observed'){row.status='failed';row.error=String(e.message||e)}continue;}
   if(endpoint.endsWith('/drafts'))for(const draft of data){
    try{const did=String(draft.draft_id);assert(validId(did),'Invalid draft ID');await collect('draft/'+did+'/picks');}catch(e){manifest.coverage.push({endpoint:'draft-picks-validation',seasonId,status:'failed',error:String(e.message||e)});}
   }
  }
 }
 manifest.completeRequests=manifest.coverage.every(r=>r.status==='observed');
 // Request success is not historical completeness. Normalize, reconcile and certify separately.
 return manifest;
}
async function main(){
 const id=process.argv[2];const dir=process.argv[3]||'platform/staging/'+id;
 assert(validId(id),'Usage: node platform/sleeper-import.mjs LEAGUE_ID [OUTPUT_DIR]');
 await fs.mkdir(path.join(dir,'receipts'),{recursive:true});
 const get=async endpoint=>{
  const r=await fetch('https://api.sleeper.app/v1/'+endpoint,{signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json();
  await new Promise(resolve=>setTimeout(resolve,125));return d;
 };
 const save=async(sha,bytes)=>{
  const p=path.join(dir,'receipts',sha+'.json');
  try{await fs.writeFile(p,bytes,{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;assert.equal(await fs.readFile(p,'utf8'),bytes,'Receipt hash collision');}
 };
 const manifest=await stageLeague(id,{get,save});
 await fs.writeFile(path.join(dir,'manifest-'+manifest.observedAt.replace(/[:.]/g,'-')+'.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({seasons:manifest.seasons.length,requests:manifest.coverage.length,completeRequests:manifest.completeRequests,status:manifest.status}));
 if(!manifest.completeRequests)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
