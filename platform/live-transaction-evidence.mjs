// Load explicitly reviewed provider windows into the central evidence layer.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
import {attributeTransactions} from './transaction-week-attribution.mjs';
import {reconcileLiveTransactions} from '../scripts/reconcile-live-transactions.mjs';
export function loadLiveTransactionEvidence({identity,matchups,transactions,claims,acquisitions,root=process.cwd()}){
 const dir='data-integrity/reviewed-live-transaction-evidence';
 const files=fs.readdirSync(path.join(root,dir)).sort();
 const sources={},observations=[];
 for(const name of files){
  assert(/^2026-week(?:[1-9]|1[0-8])\.json$/.test(name),'Unexpected reviewed evidence file '+name);
  const file=dir+'/'+name,bytes=fs.readFileSync(path.join(root,file));
  sources[file]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  const o=JSON.parse(bytes.toString('utf8'));assert.equal(name,'2026-week'+o.week+'.json');observations.push(o);
 }
 // Original observations remain immutable; official week overrides are independently replayed.
 const officialWeeks=new Map(),originalWindows=new Map();
 const officialPath='data-integrity/official-transaction-attribution-2026.json';
 if(fs.existsSync(path.join(root,officialPath))){
  const bytes=fs.readFileSync(path.join(root,officialPath)),doc=JSON.parse(bytes);
  const policyPath='config/autonomous-league-policy.json',policyBytes=fs.readFileSync(path.join(root,policyPath)),policy=JSON.parse(policyBytes);
  assert.equal(doc.schema,'fellas-official-transaction-attribution-v1');assert.equal(doc.year,2026);
  assert.equal(policy.year,2026);assert.equal(policy.league,'1340027406009761792');
  for(const [file,b] of [[officialPath,bytes],[policyPath,policyBytes]])sources[file]=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  for(const batch of doc.batches){
   const result=attributeTransactions({windows:batch.windows,policy:policy.transactionPolicy,observations:batch.observations});
   assert(result.ready&&result.pending.length===0,'Uncertified official attribution evidence');
   for(const r of result.attributed){
    for(const o of observations){
     const raw=o.rawTransactions.find(t=>String(t.transaction_id)===r.id);
     if(!raw)continue;
     assert.equal(raw.status,r.receipt.status);assert.equal(raw.type,r.receipt.type);
     assert.equal(raw.status_updated??raw.created,r.processedAt);
     for(const key of ['adds','drops'])assert.deepEqual(Object.entries(raw[key]??{}).sort(),Object.entries(r.receipt[key]??{}).sort());
     assert.deepEqual(raw.roster_ids.map(String).sort(),r.receipt.roster_ids.map(String).sort());
     assert.equal(raw.settings?.waiver_bid,r.receipt.settings?.waiver_bid);
     assert(r.providerWeeks.includes(o.week),'Original provider window not verified');
     if(officialWeeks.has(r.id))assert.equal(officialWeeks.get(r.id),r.officialWeek,'Conflicting official week');
     officialWeeks.set(r.id,r.officialWeek);originalWindows.set(r.id,o.week);
    }
   }
  }
 }
 const owners=new Map(identity.filter(r=>r.year===2026).map(r=>[String(r.roster),r.manager]));
 assert.equal(owners.size,10);
 for(const o of observations)for(const r of o.rawTransactions)assert(r.roster_ids.length&&r.roster_ids.every(id=>owners.has(String(id))),'Unknown live transaction roster');
 const finalizedWeek=Math.max(0,...matchups.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
 const report=reconcileLiveTransactions({finalizedWeek,transactions:transactions.filter(r=>r.year===2026),waivers:claims.filter(r=>r.year===2026).map(r=>r.payload),acquisitions:acquisitions.filter(r=>r.year===2026).map(r=>r.payload),observations,officialWeeks});
 const byWeek=new Map(observations.map(o=>[o.week,o]));
 const wrap=(rows,kind)=>rows.map(r=>({year:2026,id:r.id,week:r.week,providerWeek:originalWindows.get(r.id)??r.week,kind,source:dir+'/2026-week'+(originalWindows.get(r.id)??r.week)+'.json',observedAt:byWeek.get(originalWindows.get(r.id)??r.week).observedAt,managers:(r.teamIds??r.rosterIds).map(id=>owners.get(String(id))),status:'RECONCILED_EVIDENCE_NOT_PUBLISHED',payload:r}));
 return {sources,report,observations:observations.map(o=>({year:2026,week:o.week,source:dir+'/2026-week'+o.week+'.json',observedAt:o.observedAt,finalizedScoringThroughWeek:o.finalizedScoringThroughWeek,terminalRows:o.rawTransactions.length,pendingRows:o.pendingRowCount})),facts:[...wrap(report.newTransactions,'completed_transaction'),...wrap(report.newWaivers,'waiver_claim'),...wrap(report.newAcquisitions,'acquisition')]};
}
