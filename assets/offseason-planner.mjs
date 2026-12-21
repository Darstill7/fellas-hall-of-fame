import {fellasLeague} from './league-config.mjs';
import {keeperPairAssessment} from './keeper-candidate-evidence.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function buildOffseasonPlanner(candidates,selections,rules,budget){
 const cfg=rules?.confirmed;
 check(candidates?.season===fellasLeague.season+1&&Number.isFinite(Date.parse(candidates.rosterObservedAt)),'Invalid keeper season');
 check(cfg?.keepersPerTeam===2&&cfg.maxConsecutiveKeeperYears===3&&cfg.minimumKeeperRound===1&&cfg.keeperTenureResetWhenPlayerTradedToNewManager===true,'Keeper rule mismatch');
 check(budget?.season===fellasLeague.season&&budget.observedAt===candidates.rosterObservedAt,'Roster and FAAB dates differ');
 check(budget.rows?.length===10&&new Set(budget.rows.map(r=>r.manager)).size===10&&budget.rows.every(r=>fellasLeague.managers.includes(r.manager)),'Incomplete FAAB balances');
 check(Array.isArray(candidates.rows)&&new Set(candidates.rows.map(r=>r.playerId)).size===candidates.rows.length&&candidates.rows.every(r=>fellasLeague.managers.includes(r.manager)&&r.player&&r.position&&r.eligibleAtLock===null&&(r.conditionalRound===null||Number.isInteger(r.conditionalRound)&&r.conditionalRound>=1)),'Invalid candidate roster');
 check(Array.isArray(selections?.rows),'Keeper history unavailable');
 const years=[...new Set(selections.rows.map(r=>r.year))].sort((a,b)=>a-b);
 // A complete keeper archive must contain two original selections for every manager.
 const complete=new Set(years.filter(y=>fellasLeague.managers.every(m=>selections.rows.filter(r=>r.year===y&&r.manager===m).length===cfg.keepersPerTeam)&&new Set(selections.rows.filter(r=>r.year===y).map(r=>String(r.playerId))).size===20));
 const year=fellasLeague.season;
 check(complete.has(year),'Current keeper archive incomplete');
 const rows=candidates.rows.map(r=>{
  let recorded=0,missing=null;
  for(let y=year;y>year-cfg.maxConsecutiveKeeperYears;y--){
   if(!complete.has(y)){missing=y;break}
   if(!selections.rows.some(s=>s.year===y&&s.manager===r.manager&&String(s.playerId)===r.playerId))break;
   recorded++;
  }
  const move=r.lastArchivedMovement;
  // A verified new owner via trade resets tenure. A waiver resets cost, but
  // the confirmed rules do not explicitly reset an existing keeper's tenure.
  let tenureStatus='known';
  if(move?.kind==='trade'&&move.manager===r.manager){recorded=0;missing=null;}
  else if(move?.kind==='acquisition'&&move.manager===r.manager&&recorded>0){tenureStatus='review_reacquisition';}
  if(tenureStatus==='known'&&missing!==null)tenureStatus='missing_history';
  if(recorded>=cfg.maxConsecutiveKeeperYears&&tenureStatus==='known')tenureStatus='exhausted';
  return {...r,recordedConsecutiveSelections:recorded,tenureStatus,missingTenureYear:missing};
 });
 const managers=fellasLeague.managers.map(manager=>{
  const pool=rows.filter(r=>r.manager===manager);
  check(pool.length,'Missing roster '+manager);
  const funds=budget.rows.find(r=>r.manager===manager);
  check(Number.isSafeInteger(funds.remaining)&&funds.remaining>=0,'Invalid FAAB');
  return {manager,rows:pool,remaining2026:funds.remaining,knownCosts:pool.filter(r=>r.conditionalRound!==null).length,tenureReview:pool.filter(r=>r.tenureStatus!=='known').length};
 });
 return {season:year+1,observedAt:candidates.rosterObservedAt,completeKeeperYears:[...complete].sort(),managers,rows,rules};
}
export function assessOffseasonPair(planner,manager,ids){
 if(!ids.length)return {status:'empty',reason:'Select up to two players.'};
 const selected=ids.map(id=>planner.rows.find(r=>r.manager===manager&&r.playerId===String(id)));
 const result=keeperPairAssessment(planner,manager,ids,planner.rules);
 if(result.status==='conflict')return result;
 if(selected.some(r=>r?.tenureStatus==='exhausted'))return {status:'conflict',reason:'Recorded keeper tenure exhausted'};
 if(result.status==='unresolved')return result;
 if(selected.some(r=>r.tenureStatus!=='known'))return {status:'unresolved',reason:'Keeper tenure needs historical or rule review',rounds:result.rounds};
 return result;
}
export function pairInventory(planner,manager){
 const pool=planner.managers.find(m=>m.manager===manager)?.rows??[];
 const counts={conditional:0,unresolved:0,conflict:0};
 for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++)counts[assessOffseasonPair(planner,manager,[pool[i].playerId,pool[j].playerId]).status]++;
 return counts;
}
