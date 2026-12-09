// Prepare a successor season without modifying active season or historical data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function initializeSuccessorSeason({policy,closeout,successor,identity}){
 if(closeout?.status!=='SEASON_CLOSEOUT_CERTIFIED')return {status:'PRIOR_SEASON_NOT_CLOSED'};
 assert.equal(closeout.closeoutHash,digest(closeout.record));
 assert.equal(closeout.record.year,policy.year);
 assert.equal(closeout.record.league,policy.league);
 if(successor?.status!=='SUCCESSOR_IDENTITY_VERIFIED')return {status:'SUCCESSOR_NOT_READY'};
 assert.equal(successor.priorCloseoutHash,closeout.closeoutHash);
 assert.equal(successor.activationEnabled,false);
 const next=successor.proposedPolicy;
 assert.equal(next.year,policy.year+1);
 assert(typeof next.league==='string'&&/^\d+$/.test(next.league)&&next.league!==policy.league);
 for(const k of ['provider','regularSeasonWeeks','postseasonWeeks','playoffTeams','playoffByes','starterSlots','rosterIds','transactionPolicy','minObservationGapMs'])assert.deepEqual(next[k],policy[k],'Unexpected successor policy change '+k);
 const old=identity.filter(r=>r.year===policy.year);
 assert.equal(old.length,policy.rosterIds.length);
 const owners=new Map(old.map(r=>[policy.rosterOwners[r.roster],r.manager]));
 assert.equal(owners.size,old.length);
 assert(old.every(r=>policy.rosterIds.includes(Number(r.roster))&&typeof r.manager==='string'&&r.manager));
 assert.equal(new Set(old.map(r=>r.manager)).size,old.length);
 assert.deepEqual(Object.values(next.rosterOwners).sort(),[...owners.keys()].sort());
 assert(!identity.some(r=>r.year===next.year),'Successor identities already installed');
 const rows=next.rosterIds.map(roster=>({year:next.year,roster:String(roster),manager:owners.get(next.rosterOwners[roster]),providerOwner:next.rosterOwners[roster]}));
 assert(rows.every(r=>r.manager));
 const record={schema:'fellas-prepared-season-v1',year:next.year,league:next.league,previousYear:policy.year,previousLeague:policy.league,priorCloseoutHash:closeout.closeoutHash,policy:next,identity:rows,coverage:{regularWeeks:0,postseasonWeeks:0,draft:'NOT_COLLECTED',transactions:'NOT_COLLECTED'},activationEnabled:false};
 return {status:'SUCCESSOR_SEASON_PREPARED',record,initializationHash:digest(record)};
}
