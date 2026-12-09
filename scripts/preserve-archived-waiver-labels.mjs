// Keep accurate archived waiver labels rather than migrate historical statistics.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {normalizeTransactionWindow} from './transaction-window-evidence.mjs';
import {paths} from './prepare-weekly-domain-evidence.mjs';
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const identity=r=>canonical(Object.fromEntries(Object.entries(r).filter(([k])=>k!=='week')));
export function preserveArchivedWaiverLabels({week,attribution,players,rosterNames,read}){
 const tx=read(paths.tx),waivers=read(paths.waivers),acq=read(paths.acq);
 const sources=attribution.attributed;
 const byId=new Map(sources.map(r=>[String(r.receipt.transaction_id),r]));
 assert.equal(byId.size,sources.length,'Duplicate attributed receipt');
 const txBy=new Map(tx.rows.map(r=>[r.id,r])),claimBy=new Map(waivers.receipts.map(r=>[r.id,r])),acqBy=new Map(acq.weeks.flatMap(w=>w.tx.map(r=>[r.id,r])));
 const selected=[],preserved=[];
 for(const r of sources){
  const raw=r.receipt,id=String(raw.transaction_id),prior=claimBy.get(id);
  let assigned=r.officialWeek;
  if(raw.type==='waiver'&&prior){
   const n=normalizeTransactionWindow({week:assigned,transactions:[raw],players,rosterNames});
   assert(isDeepStrictEqual(identity(prior),identity(n.waiverReceipts[0])),'Archived waiver identity changed '+id);
   for(const [old,fresh,label] of [[txBy.get(id),n.completedTransactions[0],'transaction'],[acqBy.get(id),n.acquisitionWeek.tx[0],'acquisition']]){
    assert(Boolean(old)===Boolean(fresh),'Archived waiver '+label+' coverage changed '+id);
    if(old){assert.equal(old.week,prior.week,'Inconsistent archived waiver labels '+id);assert(isDeepStrictEqual(identity(old),identity(fresh)),'Archived waiver '+label+' identity changed '+id)}
   }
   assigned=prior.week;
   if(assigned!==r.officialWeek)preserved.push({id,archivedWeek:assigned,officialWeek:r.officialWeek});
  }else if(raw.type==='waiver'&&(txBy.has(id)||acqBy.has(id)))throw Error('Incomplete archived waiver receipt '+id);
  if(assigned===week)selected.push(raw);
 }
 // Never hide an archived receipt missing from observed provider evidence.
 for(const r of waivers.receipts.filter(r=>r.week===week))assert(byId.has(r.id),'Archived waiver missing from live observation '+r.id);
 return {transactions:selected,preserved};
}
