import {readFileSync,existsSync,writeFileSync,renameSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {configFor,normalizeWeek,replay,completedWeek} from './gm-weekly.mjs';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
export function sources(){
 return {draftReceipts:read('data/fellas-central-draft-receipts-v1.json'),
  gmEvidenceV1:read('data/fellas-gm-evidence-v1.json')};
}
async function api(path){
 for(let i=0;i<3;i++){
  try{
   const response=await fetch('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error(path+' returned '+response.status);
   return await response.json();
  }catch(e){if(i===2)throw e;await delay(1500*(i+1))}
 }
}
export async function collect(inputs,year,through,get=api){
 const {rules}=configFor(inputs,year);
 assert(/^\d+$/.test(rules.leagueId));
 const base='league/'+rules.leagueId;
 const league=await get(base);
 assert.equal(league.league_id,rules.leagueId);
 assert.equal(Number(league.season),year);
 assert.equal(league.settings.playoff_week_start-1,rules.weeks);
 assert.equal(league.total_rosters,rules.teams);
 assert.equal(league.roster_positions.filter(p=>p!=='BN'&&p!=='IR').length,rules.starterSlots);
 assert(league.settings.last_scored_leg>=through,'Provider scoring not final');
 const draft=await get('draft/'+league.draft_id);
 assert.equal(draft.status,'complete');
 assert.equal(draft.last_picked,rules.draftEnd,'Draft completion changed');
 const weeks=[];
 for(let w=1;w<=through;w++){
  const raw=await Promise.all(['matchups','transactions'].map(k=>get(base+'/'+k+'/'+w)));
  weeks.push(normalizeWeek(...raw));
 }
 const evidence=inputs.gmEvidenceV1.seasons[year];
 const missing=[...new Set(weeks.flatMap(w=>w.games.flatMap(g=>g.starters)).filter(id=>id!=='0'&&!evidence.positions[id]))];
 if(missing.length){
  const players=await get('players/nfl');
  for(const id of missing){
   assert(players[id]?.position,'Missing position for '+id);
   evidence.positions[id]=players[id].position;
  }
 }
 return weeks;
}
export function validateHistory(year,weeks,prior,regularWeeks){
 assert(weeks.length>0&&weeks.length<=regularWeeks);
 if(prior){
  assert.equal(prior.year,year);
  assert.equal(prior.regularWeeks,regularWeeks);
  assert(prior.weeks.length<=weeks.length,'Cannot roll back a completed week');
  // Only the current regular-season cutoff can be corrected automatically.
  const locked=prior.weeks.length===regularWeeks?regularWeeks:Math.min(prior.weeks.length,weeks.length-1);
  assert.deepEqual(weeks.slice(0,locked),prior.weeks.slice(0,locked),'Previously locked grades changed');
 }
 const lock='scripts/fixtures/gm-'+year+'-published.json';
 if(weeks.length===regularWeeks&&existsSync(lock)){
  assert.deepEqual(weeks.at(-1).reports.map(({ranks,...report})=>report),read(lock),'Published grades diverged');
 }
 return {schema:'fellas-gm-weekly-v1',year,regularWeeks,throughWeek:weeks.length,weeks};
}
async function main(){
 const args=process.argv.slice(2),live=args.includes('--live'),inputs=sources();
 const requested=args.find(x=>/^\d{4}$/.test(x));
 const state=live?await api('state/nfl'):null;
 const year=Number(requested??state?.season);
 assert(Number.isInteger(year),'Specify a replay year or use --live');
 if(live&&Number(state.season)!==year)throw Error('Cannot live-sync another season');
 const config=configFor(inputs,year),regularWeeks=config.rules.weeks;
 const file='data/fellas-gm-weeks-'+year+'.json';
 const prior=existsSync(file)?read(file):null;
 const through=live?completedWeek(config,state,Date.now()):regularWeeks;
 if(!through){console.log('No completed regular-season week');return}
 if(live&&prior?.throughWeek===regularWeeks&&!args.includes('--verify-final')){
  console.log('Final grades locked for '+year);return;
 }
 const raw=live?await collect(inputs,year,through):read('scripts/fixtures/gm-'+year+'-replay.json');
 const next=validateHistory(year,replay(inputs,year,raw),prior,regularWeeks);
 const bytes=JSON.stringify(next)+'\n';
 if(args.includes('--check'))assert.deepEqual(next,prior,'Weekly projection is stale');
 else if(JSON.stringify(next)!==JSON.stringify(prior)){
  writeFileSync(file+'.tmp',bytes);
  renameSync(file+'.tmp',file);
 }
 console.log(year+' through week '+next.throughWeek+' verified, '+next.weeks.length*config.rules.teams+' manager-weeks');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
