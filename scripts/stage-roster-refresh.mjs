import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {normalizeTransactionWindow} from './transaction-window-evidence.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const rosterPath='data/current-rosters-v1.json',keeperPath='data/keeper_ownership_snapshot_2026_v1.json';
const proofPath='data-integrity/roster-faab-observation-2026.json';
const league='1340027406009761792';
const pathFor=w=>'data-integrity/reviewed-live-transaction-evidence/2026-week'+w+'.json';
const sortBy=key=>(a,b)=>String(a[key]).localeCompare(String(b[key]));
async function get(path){
 const r=await fetch('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(30000)});
 assert(r.ok,path+' HTTP '+r.status);
 return r.json();
}
async function sample(){
 const state=await get('state/nfl');
 const week=Number(state.week);
 assert.equal(String(state.season),'2026');
 assert(Number.isInteger(week)&&week>=15&&week<=17,'Outside playoff refresh window');
 const base='league/'+league;
 const teams=await get(base+'/rosters');
 const windows={};
 for(let w=15;w<=week;w++){
  const rows=await get(base+'/transactions/'+w);
  assert(Array.isArray(rows));
  windows[w]=rows.map(({transaction_id,status,type,leg,created,status_updated,roster_ids,adds,drops,settings,waiver_budget,draft_picks})=>
   ({transaction_id,status,type,leg,created,status_updated,roster_ids,adds,drops,settings,waiver_budget,draft_picks})).sort(sortBy('transaction_id'));
 }
 return {week,windows,teams:teams.map(t=>({
  roster_id:t.roster_id,league_id:t.league_id,players:[...t.players].sort(),starters:t.starters,
  reserve:[...(t.reserve??[])].sort(),taxi:[...(t.taxi??[])].sort(),used:t.settings.waiver_budget_used
 })).sort(sortBy('roster_id'))};
}
export function refresh(first,second,players,at){
 assert.deepEqual(first,second,'Sleeper changed during collection');
 const {week,teams,windows}=first;
 const proof=read(proofPath),roster=read(rosterPath),keepers=read(keeperPath);
 assert(week>=proof.counts.length&&week<=17&&Number.isInteger(week));
 assert(Date.parse(at)>Date.parse(proof.collectedAt),'Stale observation');
 assert.equal(teams.length,10);
 assert.equal(league,proof.leagueId);
 const changes={};
 for(let w=15;w<=week;w++){
  const rows=windows[w],path=pathFor(w);
  const prior=existsSync(path)?read(path).rawTransactions:[];
  assert.equal(prior.length,proof.counts[w-1]??0);
  for(const old of prior){
   const next=rows.find(r=>r.transaction_id===old.transaction_id);
   assert(next,'Missing previous transaction '+old.transaction_id);
   for(const k of ['type','status','roster_ids','adds','drops','created','status_updated','settings'])
    assert.deepEqual(next[k]??null,old[k]??null,'Correction requires review '+old.transaction_id+' '+k);
  }
  for(const r of rows){
   assert.equal(r.leg,w);
   assert(['waiver','free_agent'].includes(r.type)&&!r.waiver_budget?.length&&!r.draft_picks?.length);
   assert(r.status==='complete'||(r.status==='failed'&&r.type==='waiver'),'Pending or unsupported transaction');
   assert.equal(r.roster_ids.length,1);
   assert(Object.values({...r.adds,...r.drops}).every(id=>id===r.roster_ids[0]));
   assert((r.status_updated??r.created)<=Date.parse(at));
  }
  const normalized=normalizeTransactionWindow({week:w,transactions:rows,players,rosterNames});
  proof.counts[w-1]=rows.length;
  if(rows.length!==prior.length||!existsSync(path))changes[path]={
   schema:'fellas-live-transaction-observation-v1',league,year:2026,week:w,observedAt:at,
   finalizedScoringThroughWeek:14,source:'Sleeper explicit postseason transaction window',
   providerRowCount:rows.length,pendingRowCount:0,...normalized,rawTransactions:rows};
 }
 const describe=id=>{
  const p=players[id];
  const name=p?.full_name||[p?.first_name,p?.last_name].filter(Boolean).join(' ').trim();
  assert(p?.position&&name,'Missing player metadata '+id);
  return {id,name,position:p.position,team:p.team??null};
 };
 const budget=read('data/fellas-central-roster-budget-2026.json').budget;
 for(const t of roster.teams){
  const r=teams.find(x=>x.roster_id===t.rosterId);
  assert.equal(r.league_id,league);
  assert(Number.isSafeInteger(r.used));
  proof.balances.find(b=>b.roster===t.rosterId).remaining=budget-r.used;
  const assigned=[...r.starters.filter(id=>id!=='0'),...r.reserve,...r.taxi];
  assert.equal(r.starters.length,9);
  assert.equal(new Set(assigned).size,assigned.length);
  assert(assigned.every(id=>id!=='0'&&r.players.includes(id)));
  t.startersWeek=week;
  t.starters=r.starters.map(id=>id==='0'?{id,name:'Empty slot',position:null,team:null}:describe(id));
  for(const key of ['reserve','taxi'])t[key]=r[key].map(describe);
  t.bench=r.players.filter(id=>!assigned.includes(id)).map(describe);
 }
 proof.collectedAt=roster.collectedAt=at;
 proof.source='Sleeper API roster balances and postseason transactions with reviewed draft and regular season evidence';
 roster.source='Sleeper API';
 keepers.observedOn=at.slice(0,10);
 keepers.providerSnapshot.startersWeek=week;
 keepers.source='Sleeper roster replay and confirmed 2026 keeper tracker';
 return {...changes,[proofPath]:proof,[rosterPath]:roster,[keeperPath]:keepers};
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 assert(process.env.RUNNER_TEMP&&process.env.GITHUB_ACTIONS==='true','Use an isolated Actions checkout');
 const first=await sample();
 const players=await get('players/nfl');
 await new Promise(resolve=>setTimeout(resolve,15000));
 const changes=refresh(first,await sample(),players,new Date().toISOString());
 for(const [path,data] of Object.entries(changes))writeFileSync(path,JSON.stringify(data,null,2)+'\n');
 for(const args of [[],['--check']])execFileSync(process.execPath,['scripts/build-roster-budget-2026.mjs',...args],{stdio:'inherit'});
 const report=read('data/fellas-central-roster-budget-2026.json');
 console.log('Verified Week',report.throughWeek,'remaining FAAB',report.rows.reduce((n,r)=>n+r.remaining,0));
 console.log('Verified roster refresh for review only. Scoring and published data unchanged.');
}
