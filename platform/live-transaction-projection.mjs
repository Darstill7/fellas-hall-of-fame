// Live transaction evidence is independent of finalized weekly archives.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {normalizeTransactionWindow} from '../scripts/transaction-window-evidence.mjs';
export function projectLiveTransactions({policy,identity,windows,players,observedAt,currentWeek}){
 assert(Number.isInteger(currentWeek)&&currentWeek>=1&&currentWeek<=18);
 assert(Number.isFinite(Date.parse(observedAt)));
 const names=new Map(identity.filter(r=>r.year===policy.year).map(r=>[Number(r.roster),r.manager]));
 assert.equal(names.size,policy.rosterIds.length);
 const expected=currentWeek===1?[1]:[currentWeek-1,currentWeek];
 assert.deepEqual(windows.map(w=>w.week).sort((a,b)=>a-b),expected);
 const byId=new Map();
 for(const w of windows)for(const t of w.transactions){
  assert(typeof t.transaction_id==='string'&&/^\d+$/.test(t.transaction_id));
  const prior=byId.get(t.transaction_id);
  if(prior){assert(isDeepStrictEqual(prior.raw,t),'Conflicting provider transaction '+t.transaction_id);prior.weeks.push(w.week)}
  else byId.set(t.transaction_id,{raw:t,weeks:[w.week]});
 }
 const rows=[],acquisitions=[],claims=[];
 for(const [id,{raw,weeks}] of byId){
  if(!['complete','failed'].includes(raw.status))continue; // pending claims are not completed activity
  const providerWeek=Math.max(...weeks);
  const n=normalizeTransactionWindow({week:providerWeek,transactions:[raw],players,rosterNames:names});
  for(const r of n.completedTransactions)rows.push({...r,providerWeeks:[...new Set(weeks)].sort((a,b)=>a-b)});
  for(const r of n.waiverReceipts)claims.push({...r,providerWeeks:[...new Set(weeks)].sort((a,b)=>a-b)});
  for(const receipt of n.acquisitionWeek.tx)acquisitions.push({year:policy.year,manager:names.get(Number(receipt.teamIds[0])),roster:receipt.teamIds[0],bid:raw.type==='waiver'?raw.settings.waiver_bid:null,receipt});
 }
 const sort=(a,b)=>a.id.localeCompare(b.id);
 rows.sort(sort);claims.sort(sort);acquisitions.sort((a,b)=>sort(a.receipt,b.receipt));
 return {schema:'fellas-live-transaction-observation-v1',year:policy.year,league:policy.league,observedAt,currentWeek,providerWeeks:expected,scope:'Observed completed and failed receipts only; provider week labels are not finalized historical attribution.',rows,claims,acquisitions};
}
export function mergeLiveAcquisitions({prior,observation,canonical}){
 assert.equal(prior.schema,'fellas-keeper-live-acquisition-evidence-v1');
 const byId=new Map();
 const signature=r=>({year:r.year,manager:r.manager,roster:String(r.roster),bid:r.bid??null,type:r.receipt.type,players:r.receipt.players.map(p=>String(p.id)).sort()});
 for(const r of [...prior.rows,...observation.acquisitions]){
  const id=r.receipt.id,old=byId.get(id);
  if(old){assert.deepEqual(signature(old),signature(r),'Conflicting supplemental receipt '+id);continue}
  byId.set(id,r);
 }
 for(const r of canonical.rows){
  const old=byId.get(r.receipt.id);
  if(old){assert.deepEqual(signature(old),signature(r),'Canonical acquisition conflicts with supplemental '+r.receipt.id);byId.delete(r.receipt.id)}
 }
 return {...prior,observedOn:observation.observedAt.slice(0,10),source:'Independently observed Sleeper API transaction windows',rows:[...byId.values()].sort((a,b)=>a.receipt.id.localeCompare(b.receipt.id))};
}
