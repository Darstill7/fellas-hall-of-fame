// Close a season from independently certified central facts, never a guessed result.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function closeSeason({policy,postseason,regularGames}){
 const end=policy.regularSeasonWeeks+policy.postseasonWeeks;
 if(!postseason||!postseason.complete||postseason.throughWeek!==end)return {status:'SEASON_INCOMPLETE',year:policy.year};
 assert.equal(postseason.year,policy.year);
 assert(/^[a-f0-9]{64}$/.test(postseason.evidenceHash));
 assert.equal(regularGames.length,policy.regularSeasonWeeks*policy.rosterIds.length/2);
 const qualifiers=postseason.qualifiers;
 assert.equal(qualifiers.length,policy.playoffTeams);
 const all=new Set(qualifiers.map(q=>q.roster));
 assert.equal(all.size,policy.playoffTeams);
 const finals=postseason.games.filter(g=>g.round==='final');
 assert.equal(postseason.games.length,policy.playoffTeams-1);
 assert.equal(finals.length,1);assert.equal(finals[0].week,end);
 assert.equal(finals[0].winnerManager,postseason.champion);
 const consolation=postseason.consolation;
 assert.equal(consolation.scoring,'cumulative-postseason-points');
 assert.equal(consolation.standings.length,policy.rosterIds.length-policy.playoffTeams);
 for(const r of consolation.standings){assert(policy.rosterIds.includes(r.roster)&&!all.has(r.roster));all.add(r.roster);assert(Number.isFinite(r.points)&&typeof r.manager==='string'&&r.manager)}
 assert.equal(all.size,policy.rosterIds.length);
 const lowest=Math.min(...consolation.standings.map(r=>r.points));
 const losers=consolation.standings.filter(r=>r.points===lowest);
 assert.deepEqual([...consolation.lowestManagers].sort(),losers.map(r=>r.manager).sort());
 if(losers.length!==1)return {status:'SHITTER_TIE_REQUIRES_RESOLUTION',year:policy.year,managers:losers.map(r=>r.manager),points:lowest};
 const record={year:policy.year,league:policy.league,throughWeek:end,regularGames:regularGames.length,regularEvidenceHash:digest(regularGames),postseasonEvidenceHash:postseason.evidenceHash,champion:postseason.champion,runnerUp:finals[0].homeManager===postseason.champion?finals[0].awayManager:finals[0].homeManager,shitter:losers[0].manager,shitterPoints:lowest,qualifiers,championshipGames:postseason.games,consolation:consolation.standings};
 assert(record.champion&&record.runnerUp&&record.champion!==record.runnerUp);
 return {status:'SEASON_CLOSEOUT_CERTIFIED',record,closeoutHash:digest(record)};
}
export function assessSuccessor({policy,closeout,league,rosters,users}){
 if(closeout?.status!=='SEASON_CLOSEOUT_CERTIFIED')return {status:'PRIOR_SEASON_NOT_CLOSED'};
 assert.equal(closeout.record.year,policy.year);assert.equal(closeout.record.league,policy.league);
 assert.equal(closeout.closeoutHash,digest(closeout.record));
 if(!league)return {status:'SUCCESSOR_NOT_CREATED'};
 assert.equal(String(league.previous_league_id),policy.league,'Incorrect predecessor league');
 assert.equal(String(league.season),String(policy.year+1),'Incorrect successor season');
 assert(typeof league.league_id==='string'&&/^\d+$/.test(league.league_id)&&league.league_id!==policy.league);
 assert.equal(league.total_rosters,policy.rosterIds.length);
 assert.equal(league.settings?.playoff_week_start,policy.regularSeasonWeeks+1);
 assert.equal(league.settings?.playoff_teams,policy.playoffTeams);
 assert.equal(league.roster_positions?.filter(p=>!['BN','IR','TAXI'].includes(p)).length,policy.starterSlots);
 const names=new Map(users.map(u=>[u.user_id,String(u.username||u.display_name||'').toLowerCase()]));
 assert.equal(rosters.length,policy.rosterIds.length);
 assert.equal(new Set(rosters.map(r=>r.roster_id)).size,rosters.length);
 assert.deepEqual(rosters.map(r=>Number(r.roster_id)).sort((a,b)=>a-b),[...policy.rosterIds].sort((a,b)=>a-b));
 const rosterOwners=Object.fromEntries(rosters.map(r=>[r.roster_id,names.get(r.owner_id)]));
 assert.deepEqual(Object.values(rosterOwners).sort(),Object.values(policy.rosterOwners).sort(),'Manager membership changed');
 return {status:'SUCCESSOR_IDENTITY_VERIFIED',priorCloseoutHash:closeout.closeoutHash,proposedPolicy:{...policy,year:policy.year+1,league:league.league_id,rosterOwners},activationEnabled:false};
}
