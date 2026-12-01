import assert from 'node:assert/strict';
import {buildWeeklyEvidence} from './weekly-domain-evidence.mjs';
// Synthetic isolated fixture, never published as real player or score evidence.
const rosterNames=new Map(Array.from({length:10},(_,i)=>[i+1,'Fixture '+(i+1)])),players={};
const matchups=Array.from(rosterNames.keys(),roster_id=>{
 const starters=Array.from({length:9},(_,i)=>String(roster_id*100+i+1));
 for(const id of starters)players[id]={full_name:'Fixture player '+id,position:'WR'};
 return {roster_id,points:90,starters,starters_points:Array(9).fill(10)};
});
const games=Array.from({length:5},(_,i)=>({year:2026,week:12,stage:'regular',home:rosterNames.get(i*2+1),away:rosterNames.get(i*2+2),homeScore:90,awayScore:90}));
const transaction=(id,status,bid,type='waiver')=>({transaction_id:id,status,type,roster_ids:[1],adds:{101:1},drops:{},status_updated:1796000000000,settings:{waiver_bid:bid}});
const input={league:'1340027406009761792',year:2026,week:12,providerWeek:13,matchups,transactions:[transaction('1001','complete',5),transaction('1002','failed',9),transaction('1003','complete',0),transaction('1004','complete',null,'add'),transaction('1006','complete',null,'free_agent')],players,rosterNames,games};
const d=buildWeeklyEvidence(input);
assert.equal(d.starterWeek.teams.length,10);assert.equal(d.starterWeek.teams.flatMap(t=>t.players).length,90);
assert.equal(d.waiverReceipts.length,3);assert.equal(d.waiverReceipts.filter(t=>t.status==='complete').reduce((n,t)=>n+t.bid,0),5);
assert.equal(d.acquisitionWeek.tx.length,4);assert.equal(d.completedTransactions.length,4);assert(!d.acquisitionWeek.tx.some(t=>t.id==='1002'));assert.equal(d.acquisitionWeek.tx.find(t=>t.id==='1006').type,'add');
assert.throws(()=>buildWeeklyEvidence({...input,providerWeek:12}),/not finalized/);
assert.throws(()=>buildWeeklyEvidence({...input,transactions:[transaction('1005','failed',null)]}),/Missing explicit waiver bid/);
assert.throws(()=>buildWeeklyEvidence({...input,matchups:matchups.slice(1)}));
const wrong=structuredClone(matchups);wrong[0].starters_points[0]=11;assert.throws(()=>buildWeeklyEvidence({...input,matchups:wrong}),/Starter score sum mismatch/);
assert.throws(()=>buildWeeklyEvidence({...input,transactions:[input.transactions[0],input.transactions[0]]}),/duplicate transaction ID/);
console.log('PASS: staged weekly evidence distinguishes failed bids, zero-dollar wins, free agents, starter totals and incomplete source windows');
