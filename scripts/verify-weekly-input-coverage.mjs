// Read-only preflight: a reviewed score candidate must have independently collected domain receipts.
import fs from 'node:fs';
import assert from 'node:assert/strict';
export function verifyWeeklyInputCoverage(week,read=p=>JSON.parse(fs.readFileSync(p,'utf8'))){
 const starters=read('data/player_starts_2026.json'),extension=read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json');
 const tx=read('data-integrity/keeper-2026-transaction-source-v1.json'),waivers=read('data-integrity/faab-provider-receipts-2026.json'),acq=read('data/acquisitions_2026.json');
 const gaps=[];
 const contiguous=(rows,label,valid)=>{const by=new Map();for(const r of rows){assert(!by.has(r.week),'Duplicate '+label+' W'+r.week);by.set(r.week,r)}for(let w=1;w<=week;w++)if(!by.has(w)||!valid(by.get(w)))gaps.push(label+' W'+w);};
 contiguous([...starters.weeks,...extension.weeks],'starters',r=>Array.isArray(r.teams)&&r.teams.length===10&&new Set(r.teams.map(t=>String(t.roster))).size===10&&r.teams.every(t=>Array.isArray(t.players)&&t.players.length>0));
 contiguous(tx.coverage,'transactions',r=>r.limitations==null&&Number.isInteger(r.count)&&r.count>=0);
 contiguous(waivers.weeks,'waivers',r=>r.ok===true&&Number.isInteger(r.count)&&r.count>=0);
 contiguous(acq.weeks,'acquisitions',r=>Array.isArray(r.tx));
 assert.equal(gaps.length,0,'Weekly input coverage lag: '+gaps.join('; '));
 return {week,domains:['starters','transactions','waivers','acquisitions']};
}
