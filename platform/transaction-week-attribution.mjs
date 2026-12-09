// Distinguish immutable provider receipt identity from the configured league week.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import fs from 'node:fs';
function localParts(timestamp,timeZone){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone,weekday:'long',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(timestamp));
 return Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
}
export function validateTransactionWindows(windows,policy){
 assert(Array.isArray(windows)&&windows.length>0,'Missing verified transaction calendar');
 assert(policy.closeAt==='final-game-kickoff'&&policy.attribution==='processed-time','Unsupported transaction policy');
 assert(Number.isInteger(policy.waiverEarlyToleranceSeconds)&&policy.waiverEarlyToleranceSeconds>=0&&policy.waiverEarlyToleranceSeconds<=60,'Invalid waiver batch tolerance');
 let previous;
 return [...windows].sort((a,b)=>a.week-b.week).map(w=>{
  assert(Number.isInteger(w.week)&&w.week>=1&&w.week<=18,'Invalid transaction week');
  assert(typeof w.kickoffSource==='string'&&w.kickoffSource.length>0,'Missing final-game kickoff evidence');
  const opens=Date.parse(w.opensAt),closes=Date.parse(w.finalGameKickoffAt);
  assert(Number.isFinite(opens)&&Number.isFinite(closes)&&closes>opens,'Invalid transaction boundaries');
  const local=localParts(opens,policy.timeZone);
  assert.equal(local.weekday,policy.waiverDay,'Wrong waiver opening day');
  assert.equal(local.hour+':'+local.minute,policy.waiverTime,'Wrong waiver opening time');
  assert.equal(local.second,'00','Waiver opening must have exact minute boundary');
  if(previous){assert.equal(w.week,previous.week+1,'Noncontiguous transaction calendar');assert(opens>previous.closes,'Overlapping transaction windows')}
  const result={...w,opens,closes};previous=result;return result;
 });
}
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export function attributeTransactions({windows,policy,observations}){
 const calendar=validateTransactionWindows(windows,policy),byId=new Map();
 for(const observation of observations){
  assert(Number.isInteger(observation.providerWeek)&&observation.providerWeek>=1&&observation.providerWeek<=18,'Invalid provider window');
  assert(Array.isArray(observation.transactions),'Missing provider receipts');
  const seen=new Set();
  for(const receipt of observation.transactions){
   const id=receipt.transaction_id;
   assert(typeof id==='string'&&/^\d+$/.test(id)&&!seen.has(id),'Invalid or repeated provider receipt identity');seen.add(id);
   const existing=byId.get(id);
   if(existing){assert(isDeepStrictEqual(canonical(existing.receipt),canonical(receipt)),'Conflicting receipt across provider windows: '+id);existing.providerWeeks.add(observation.providerWeek)}
   else byId.set(id,{receipt,providerWeeks:new Set([observation.providerWeek])});
  }
 }
 const attributed=[],pending=[],exceptions=[],lockedPeriodDrops=[];
 const lockedPath='data/trade_receipts_locked_2020_2026_v1.json';
 const locked=fs.existsSync(lockedPath)?JSON.parse(fs.readFileSync(lockedPath,'utf8')).rows:[];
 for(const [id,{receipt,providerWeeks}] of byId){
  const sourceWeeks=[...providerWeeks].sort((a,b)=>a-b);
  if(!['complete','failed'].includes(receipt.status)){pending.push({id,providerWeeks:sourceWeeks,status:receipt.status});continue}
  const processedAt=receipt.status_updated??(receipt.type==='free_agent'?receipt.created:null);
  if(!Number.isFinite(processedAt)){exceptions.push({id,providerWeeks:sourceWeeks,reason:'MISSING_PROCESSED_TIMESTAMP'});continue}
  // A closed, independently verified trade is not a pickup. Preserve its archived week.
  if(receipt.type==='trade'&&receipt.status==='complete'){
   const prior=locked.find(r=>r.id===id);
   if(prior){
    const sides=prior.sides;
    const map=key=>Object.fromEntries(sides.flatMap(s=>s[key].map(p=>[String(p.id),String(s.rosterId)])));
    const pairs=o=>Object.entries(o??{}).map(([k,v])=>[k,String(v)]).sort((a,b)=>a[0].localeCompare(b[0]));
    const same=(a,b)=>isDeepStrictEqual(pairs(a),pairs(b));
    assert.equal(Date.parse(prior.completedAt),processedAt,'Locked trade timestamp changed '+id);
    assert.deepEqual(sides.map(s=>String(s.rosterId)).sort(),receipt.roster_ids.map(String).sort(),'Locked trade owners changed '+id);
    assert(same(map('incoming'),receipt.adds)&&same(map('outgoing'),receipt.drops),'Locked trade player directions changed '+id);
    assert(sourceWeeks.includes(prior.providerWeek),'Locked trade provider week changed '+id);
    assert(calendar.some(w=>w.week===prior.providerWeek),'Locked trade week outside verified calendar '+id);
    attributed.push({id,providerWeeks:sourceWeeks,officialWeek:prior.providerWeek,processedAt,waiverBatchToleranceUsed:false,receipt});continue;
   }
  }
  const match=calendar.filter(w=>processedAt>=w.opens-(receipt.type==='waiver'?policy.waiverEarlyToleranceSeconds*1000:0)&&processedAt<w.closes);
  if(match.length===0&&receipt.type==='free_agent'&&receipt.status==='complete'&&Object.keys(receipt.adds??{}).length===0&&Object.keys(receipt.drops??{}).length>0){
   const previous=calendar.filter(w=>w.closes<=processedAt).at(-1);
   const next=calendar.find(w=>w.opens>processedAt);
   if(previous&&(!next||next.week===previous.week+1)&&processedAt< (next?.opens??previous.closes+3*24*60*60*1000)){
    lockedPeriodDrops.push({id,providerWeeks:sourceWeeks,processedAt,afterWeek:previous.week,beforeWeek:previous.week+1,receipt});continue;
   }
  }
  if(match.length!==1){exceptions.push({id,providerWeeks:sourceWeeks,processedAt,reason:'OUTSIDE_VERIFIED_TRANSACTION_WINDOW'});continue}
  attributed.push({id,providerWeeks:sourceWeeks,officialWeek:match[0].week,processedAt,waiverBatchToleranceUsed:processedAt<match[0].opens,receipt});
 }
 attributed.sort((a,b)=>a.processedAt-b.processedAt||a.id.localeCompare(b.id));
 lockedPeriodDrops.sort((a,b)=>a.processedAt-b.processedAt||a.id.localeCompare(b.id));
 return {attributed,pending,exceptions,lockedPeriodDrops,ready:exceptions.length===0};
}
