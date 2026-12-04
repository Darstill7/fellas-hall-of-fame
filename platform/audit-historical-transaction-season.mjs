// Run from repository root: node platform/audit-historical-transaction-season.mjs 2023
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {reviewTransactionWindows} from './review-historical-transaction-windows.mjs';
const year=Number(process.argv[2]);
assert([2023,2024,2025].includes(year),'Select one season');
const sources={};
function read(path){
 const bytes=fs.readFileSync(path);
 sources[path]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 return JSON.parse(bytes);
}
const waiver=read('data-integrity/faab-provider-receipts-'+year+'.json');
const acquisition=read('data/acquisitions_'+year+'.json');
const locked=read('data/trade_receipts_locked_2020_2026_v1.json');
assert.equal(waiver.year,year);assert.equal(acquisition.year,year);
const claims=waiver.receipts.map(x=>({...x,year}));
const acquisitions=acquisition.weeks.flatMap(w=>w.tx.map(x=>({...x,year})));
const transactions=[...locked.rows,...locked.cashOnlyTransfers].filter(x=>x.year===year).map(x=>({year,id:x.id,type:'trade',teamIds:x.sides.map(s=>s.rosterId),adds:x.sides.flatMap(s=>s.incoming.map(p=>p.id)),drops:x.sides.flatMap(s=>s.outgoing.map(p=>p.id))}));
const coverage=[],observations=[],seen=new Set();
for(let week=1;week<=18;week++){
 const d=read('data-integrity/provider-recovered-transactions-'+year+'-week'+week+'.json');
 assert.equal(d.year,year);assert.equal(d.week,week);assert.equal(d.leagueId,waiver.leagueId);assert.equal(d.normalizedRows,d.transactions.length);
 coverage.push({year,week,reportedRows:d.reportedRows,normalizedRows:d.normalizedRows});
 for(const t of d.transactions){
  assert(!seen.has(t.transactionId),'Duplicate transaction '+t.transactionId);seen.add(t.transactionId);
  observations.push({year,id:t.transactionId,status:t.status,payload:t});
 }
}
const [review]=reviewTransactionWindows({observations,coverage,claims,acquisitions,transactions,selectedYears:[year]});
console.log(JSON.stringify({schema:'fellas-historical-transaction-cross-receipt-audit-v1',sources,review,limitations:['Trade comparison checks aggregate player and roster IDs only, not directional allocation, picks or FAAB transfers.','Matching archived receipts does not independently establish provider completeness.','No publication or locked receipt mutation.']},null,2));
