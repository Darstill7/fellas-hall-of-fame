// Validate live data against current roster snapshot and finalized season context.
export function validateLiveData(doc,rosters,context){
 const fail=m=>{throw Error(m)};
 if(doc?.schema!=='fellas-central-live-v1'||doc.year!==context.year||rosters.season!==doc.year)fail('Live season mismatch');
 if(!/^[a-f0-9]{64}$/.test(doc.evidenceHash)||!Number.isFinite(Date.parse(doc.observedAt))||doc.observedAt!==rosters.collectedAt)fail('Live observation timestamp mismatch');
 const {transactions:t,faab:f}=doc;
 if(t.year!==doc.year||f.year!==doc.year||t.league!==rosters.leagueId||f.league!==rosters.leagueId||t.observedAt!==doc.observedAt||f.observedAt!==doc.observedAt)fail('Mixed live release');
 const names=new Map(rosters.teams.map(r=>[String(r.rosterId),r.manager]));
 if(names.size!==context.managers.length||f.rows.length!==names.size||new Set(f.rows.map(r=>String(r.roster))).size!==names.size)fail('Incomplete FAAB coverage');
 for(const r of f.rows)if(names.get(String(r.roster))!==r.manager||!Number.isSafeInteger(r.remaining)||r.remaining<0||f.initialBudget-r.providerBudgetUsed!==r.remaining)fail('Invalid FAAB row');
 for(const rows of [t.rows,t.claims])if(new Set(rows.map(r=>r.id)).size!==rows.length)fail('Duplicate live receipt');
 for(const r of t.claims)if(!['complete','failed'].includes(r.status)||!Number.isSafeInteger(r.bid)||r.bid<0||r.rosterIds.length!==1||!names.has(String(r.rosterIds[0])))fail('Invalid waiver receipt');
 return {...doc,managerNames:Object.fromEntries(names)};
}
export function liveFreshness(observedAt,now=Date.now()){
 const age=now-Date.parse(observedAt);
 if(!Number.isFinite(age)||age< -300000)return 'unavailable';
 return age>90*60*1000?'stale':'recent';
}
