// Plan a central correction from official-week normalized receipts. Pure, no writes.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {reconcileLateTransactions} from './reconcile-late-transactions.mjs';
import {classifyOfficialReceiptChanges} from '../platform/official-receipt-change-classifier.mjs';
import {paths} from './prepare-weekly-domain-evidence.mjs';
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
export function planOfficialTransactionAdditions({year,normalized,read}){
 const overlay=new Map(),summaries=[];
 const get=p=>overlay.has(p)?overlay.get(p):read(p);
 assert(Array.isArray(normalized)&&normalized.length>0,'Missing official transaction windows');
 const classification=classifyOfficialReceiptChanges({archived:read(paths.tx).rows,observed:normalized.flatMap(n=>n.completedTransactions),weeks:normalized.map(n=>n.transactionWindow.week)});
 assert(classification.ready,'Official transaction discrepancy: '+JSON.stringify(classification.exceptions));
 assert.equal(classification.moves.length,0,'Verified week moves require coordinated reclassification before applying additions');
 const weeks=new Set(),ids=new Set();
 for(const n of normalized){
  const week=n.transactionWindow.week;
  assert(!weeks.has(week),'Duplicate official week');weeks.add(week);
  assert.equal(n.transactionWindow.ok,true);
  for(const r of n.completedTransactions){assert.equal(r.week,week);assert(!ids.has(r.id),'Duplicate official transaction');ids.add(r.id)}
  assert.equal(n.acquisitionWeek.week,week);
  const old=get(paths.tx).rows.filter(r=>r.week===week);
  for(const r of old){
   const next=n.completedTransactions.find(x=>x.id===r.id);
   assert(next,'Existing official week receipt missing or moved: '+r.id);
   assert(isDeepStrictEqual(stable(r),stable(next)),'Existing transaction changed: '+r.id);
  }
  const result=reconcileLateTransactions({year,week,evidence:n,read:get});
  for(const [p,doc] of Object.entries(result.updates))overlay.set(p,doc);
  summaries.push(result.summary);
 }
 return {classification,updates:Object.fromEntries(overlay),summaries,changed:summaries.some(s=>s.newCompleted+s.newClaims+s.newAcquisitions>0)};
}
