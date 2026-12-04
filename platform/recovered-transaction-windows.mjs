// Reconcile archived provider windows without claiming unverified completeness.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
export function loadRecoveredTransactionWindows(identity,existing){
 const owners=new Set(identity.map(r=>r.year+':'+r.roster));
 const sources={},observations=[],coverage=[],facts=[];
 const known=new Map(existing.map(r=>[r.year+':'+r.id,r]));
 const canonical=r=>JSON.stringify([r.type,r.timestamp,[...r.teamIds].sort(),[...r.adds].map(String).sort(),[...r.drops].map(String).sort()]);
 const seen=new Map();
 for(const year of [...new Set(identity.map(r=>r.year))].sort((a,b)=>a-b)){
  if(year<2023||year>2025)continue;
  for(let week=1;week<=18;week++){
   const path='data-integrity/provider-recovered-transactions-'+year+'-week'+week+'.json';
   const bytes=fs.readFileSync(path);sources[path]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
   const d=JSON.parse(bytes.toString('utf8'));
   assert.equal(d.year,year);assert.equal(d.week,week);assert.equal(d.normalizedRows,d.transactions.length);
   coverage.push({year,week,reportedRows:d.reportedRows,normalizedRows:d.normalizedRows,coverageStatus:d.coverageStatus,source:path});
   for(const t of d.transactions){
    assert(t.transactionId&&t.status&&Array.isArray(t.teamIds),path);
    const row={year,id:String(t.transactionId),type:t.type,week:t.week,date:t.date,timestamp:t.timestamp,teamIds:t.teamIds.map(String),adds:(t.added??[]).map(p=>String(p.id)),drops:(t.dropped??[]).map(p=>String(p.id)),faabBid:t.faabBid??null,tradeRef:t.type==='trade'?String(t.transactionId):null,sourceStatus:'recovered_provider_observation'};
    assert(row.teamIds.every(id=>owners.has(year+':'+id)),row.id);
    const key=year+':'+row.id;
    const signature=JSON.stringify([t.status,canonical(row)]);
    if(seen.has(key)){assert.equal(seen.get(key),signature,'Conflicting repeated observation '+key);continue}
    seen.set(key,signature);
    const prior=known.get(key);
    const reconciliation=prior?(canonical(prior)===canonical(row)?'matches-existing':'requires-review'):t.status==='complete'?'new-completed-observation':'not-completed';
    observations.push({year,id:row.id,status:t.status,source:path,reconciliation,payload:t});
    // Preserve new nontrade facts. Never silently extend or overwrite locked trade inventory.
    if(!prior&&t.status==='complete'&&t.type!=='trade'){facts.push(row);known.set(key,row)}
   }
  }
 }
 return {sources,observations,coverage,facts};
}
