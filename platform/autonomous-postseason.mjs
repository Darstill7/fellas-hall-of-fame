// Provider-independent postseason projection. Does not modify regular-season standings.
import assert from 'node:assert/strict';
export function projectPostseason({policy,qualifiers,rounds,weeklyScores,throughWeek}){
 const {year,regularSeasonWeeks,rosterIds,playoffTeams,postseasonWeeks}=policy;
 const start=regularSeasonWeeks+1,end=regularSeasonWeeks+postseasonWeeks;
 assert(Number.isInteger(throughWeek)&&throughWeek>=regularSeasonWeeks&&throughWeek<=end,'Invalid postseason cutoff');
 assert.equal(qualifiers.length,playoffTeams);
 assert.equal(new Set(qualifiers).size,playoffTeams);
 assert(qualifiers.every(id=>rosterIds.includes(id)),'Unknown qualifier');
 assert.equal(playoffTeams,6,'Unsupported playoff format');
 assert.equal(postseasonWeeks,3,'Unsupported postseason length');
 const expectedRounds=['opening','semifinal','final'],expectedCounts=[2,2,1];
 let remaining=new Set(qualifiers);
 for(let week=start;week<=throughWeek;week++){
  const index=week-start,weekGames=rounds.filter(g=>g.week===week);
  assert.equal(weekGames.length,expectedCounts[index],'Incomplete championship round '+week);
  assert(weekGames.every(g=>g.round===expectedRounds[index]),'Incorrect championship round label');
  const participants=weekGames.flatMap(g=>[g.home,g.away]);
  assert.equal(new Set(participants).size,participants.length,'Duplicate championship participant');
  const eligible=index===0?qualifiers.slice(2):[...remaining];
  assert.deepEqual([...participants].sort((a,b)=>a-b),[...eligible].sort((a,b)=>a-b),'Incorrect bracket advancement or bye');
  for(const g of weekGames){assert([g.home,g.away].includes(g.winner),'Invalid bracket winner');remaining.delete(g.winner===g.home?g.away:g.home)}
 }
 const consolation=rosterIds.filter(id=>!qualifiers.includes(id));
 const scores=new Map();
 for(const row of weeklyScores){
  assert(row.week>=start&&row.week<=throughWeek&&rosterIds.includes(row.roster),'Invalid postseason scoring row');
  assert(Number.isFinite(row.points),'Invalid postseason points');
  const key=row.week+':'+row.roster;assert(!scores.has(key),'Duplicate postseason score');
  scores.set(key,Math.round(row.points*100));
 }
 for(let week=start;week<=throughWeek;week++)for(const id of rosterIds)assert(scores.has(week+':'+id),'Incomplete postseason score coverage');
 const games=[],ids=new Set(),participants=new Set(),eliminated=new Set();
 for(const round of [...rounds].sort((a,b)=>a.week-b.week)){
  assert(round.week>=start&&round.week<=throughWeek,'Unfinalized bracket game');
  assert(['opening','semifinal','final'].includes(round.round),'Unknown championship round');
  assert(qualifiers.includes(round.home)&&qualifiers.includes(round.away)&&round.home!==round.away,'Invalid championship participants');
  assert(!eliminated.has(round.home)&&!eliminated.has(round.away),'Eliminated team reentered championship bracket');
  assert(!ids.has(round.id),'Duplicate championship game');ids.add(round.id);
  for(const id of [round.home,round.away]){const key=round.week+':'+id;assert(!participants.has(key),'Duplicate weekly championship participant');participants.add(key)}
  const home=scores.get(round.week+':'+round.home),away=scores.get(round.week+':'+round.away);
  assert(home!==away,'Tied playoff game requires verified provider tiebreak evidence');
  const winner=home>away?round.home:round.away,loser=home>away?round.away:round.home;
  assert.equal(round.winner,winner,'Provider bracket result differs from finalized scores');
  eliminated.add(loser);games.push({...round,homeScore:home/100,awayScore:away/100,winner,loser});
 }
 const finals=games.filter(g=>g.round==='final');
 assert(finals.length<=1,'Duplicate championship final');
 const complete=throughWeek===end;
 if(complete){assert.equal(games.length,playoffTeams-1,'Incomplete championship bracket');assert.equal(finals.length,1,'Missing championship final');assert.equal(finals[0].week,end,'Incorrect final week')}
 const punishment=consolation.map(roster=>({roster,points:Array.from({length:throughWeek-regularSeasonWeeks},(_,i)=>scores.get((start+i)+':'+roster)).reduce((a,b)=>a+b,0)/100})).sort((a,b)=>a.points-b.points||a.roster-b.roster);
 const lowest=punishment.filter(r=>r.points===punishment[0]?.points).map(r=>r.roster);
 return {year,throughWeek,complete,games,champion:complete?finals[0].winner:null,consolation:{scoring:'cumulative-postseason-points',standings:punishment,lowest:complete?lowest:[],tieRequiresResolution:complete&&lowest.length>1}};
}
