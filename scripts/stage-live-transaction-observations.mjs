// Collect independent, review-only transaction windows. No canonical writes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeTransactionWindow} from './transaction-window-evidence.mjs';
import {mergeTransactionObservation} from './merge-transaction-observation.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';
const league='1340027406009761792',year=2026;
const api=async p=>{const r=await fetch('https://api.sleeper.app/v1/'+p,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(p+' HTTP '+r.status);return r.json()};
const [state,rosters,users]=await Promise.all([api('state/nfl'),api('league/'+league+'/rosters'),api('league/'+league+'/users')]);
assert.equal(Number(state.season),year,'Manual season rollover required');
const owners=new Map(users.map(u=>[u.user_id,String(u.username||u.display_name||'').toLowerCase()]));
const expected=['','darstill','jmidd','thommy','dsylvester9','sheffla','huppdawg80','tsteg','dillionpanthers15','ckuhl5','birchhh'];
assert.equal(rosters.length,10);assert.equal(new Set(rosters.map(r=>r.roster_id)).size,10);
for(const r of rosters)assert.equal(owners.get(r.owner_id),expected[r.roster_id],'Roster identity changed');
const current=Number(state.week);assert(Number.isInteger(current)&&current>=1&&current<=18);
const ledger=JSON.parse(fs.readFileSync('data/unified_record_book_2016_2026.json','utf8'));
const finalized=Math.max(0,...ledger.games.filter(g=>g.year===year&&g.stage==='regular').map(g=>g.week));
const first=Math.max(1,Math.min(current-1,finalized+1));
const weeks=Array.from({length:current-first+1},(_,i)=>first+i);
const dir='data-integrity/live-transaction-observations';
const players=await api('players/nfl');
const updates=[];
for(const week of weeks){
 const raw=await api('league/'+league+'/transactions/'+week);
 assert(Array.isArray(raw),'Incomplete provider response');
 // Pending claims/trades are not terminal receipts and are never counted as spend.
 const terminal=raw.filter(r=>['complete','failed'].includes(r.status));
 const normalized=normalizeTransactionWindow({week,transactions:terminal,players,rosterNames});
 const file=dir+'/'+year+'-week'+week+'.json';
 const previous=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
 const next={schema:'fellas-live-transaction-observation-v1',league,year,week,observedAt:new Date().toISOString(),finalizedScoringThroughWeek:finalized,source:'Sleeper public API explicit transaction window',providerRowCount:raw.length,pendingRowCount:raw.length-terminal.length,...normalized,rawTransactions:terminal};
 const merged=mergeTransactionObservation(previous,next);
 // Avoid review PR churn if only the collection timestamp changes.
 if(previous&&JSON.stringify({...previous,observedAt:null})===JSON.stringify({...merged,observedAt:null}))continue;
 updates.push([file,merged]);
}
fs.mkdirSync(dir,{recursive:true});
for(const [file,doc] of updates)fs.writeFileSync(file,JSON.stringify(doc,null,2)+'\n');
console.log('Observed windows '+weeks.join(', ')+'; '+updates.length+' changed; finalized scoring remains Week '+finalized+'. Review only.');
