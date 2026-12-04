// Load explicitly reviewed provider windows into the central evidence layer.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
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
 const owners=new Map(identity.filter(r=>r.year===2026).map(r=>[String(r.roster),r.manager]));
 assert.equal(owners.size,10);
 for(const o of observations)for(const r of o.rawTransactions)assert(r.roster_ids.length&&r.roster_ids.every(id=>owners.has(String(id))),'Unknown live transaction roster');
 const finalizedWeek=Math.max(0,...matchups.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
 const report=reconcileLiveTransactions({finalizedWeek,transactions:transactions.filter(r=>r.year===2026),waivers:claims.filter(r=>r.year===2026).map(r=>r.payload),acquisitions:acquisitions.filter(r=>r.year===2026).map(r=>r.payload),observations});
 const byWeek=new Map(observations.map(o=>[o.week,o]));
 const wrap=(rows,kind)=>rows.map(r=>({year:2026,id:r.id,week:r.week,kind,source:dir+'/2026-week'+r.week+'.json',observedAt:byWeek.get(r.week).observedAt,managers:(r.teamIds??r.rosterIds).map(id=>owners.get(String(id))),status:'RECONCILED_EVIDENCE_NOT_PUBLISHED',payload:r}));
 return {sources,report,observations:observations.map(o=>({year:2026,week:o.week,source:dir+'/2026-week'+o.week+'.json',observedAt:o.observedAt,finalizedScoringThroughWeek:o.finalizedScoringThroughWeek,terminalRows:o.rawTransactions.length,pendingRows:o.pendingRowCount})),facts:[...wrap(report.newTransactions,'completed_transaction'),...wrap(report.newWaivers,'waiver_claim'),...wrap(report.newAcquisitions,'acquisition')]};
}
