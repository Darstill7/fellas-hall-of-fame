// Provider budget and spend are separate from archived waiver totals.
// FAAB transfers can change available budget; never assume a fixed 100-dollar balance.
import assert from 'node:assert/strict';
export function projectLiveFaab({policy,identity,config,rosters,observedAt}){
 assert.equal(String(config.league_id),policy.league);
 assert.equal(String(config.season),String(policy.year));
 const initialBudget=config.settings?.waiver_budget;
 assert(Number.isSafeInteger(initialBudget)&&initialBudget>=0,'Missing provider waiver budget');
 const names=new Map(identity.filter(r=>r.year===policy.year).map(r=>[Number(r.roster),r.manager]));
 assert.deepEqual(rosters.map(r=>r.roster_id).sort((a,b)=>a-b),[...policy.rosterIds].sort((a,b)=>a-b));
 const rows=rosters.map(r=>{
  const used=r.settings?.waiver_budget_used;
  assert(Number.isSafeInteger(used),'Missing provider FAAB used for roster '+r.roster_id);
  assert(names.has(r.roster_id));
  const remaining=initialBudget-used;
  assert(remaining>=0,'Negative provider-derived FAAB balance');
  return {manager:names.get(r.roster_id),roster:String(r.roster_id),providerBudgetUsed:used,remaining};
 }).sort((a,b)=>Number(a.roster)-Number(b.roster));
 return {schema:'fellas-live-faab-v1',year:policy.year,league:policy.league,observedAt,initialBudget,scope:'Provider-reported budget usage; net adjustments may include FAAB transfers. Archived successful claims are gross spend, not the remaining balance.',rows};
}
