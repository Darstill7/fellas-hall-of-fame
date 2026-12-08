// Postseason editorial evidence boundary. No inferred bracket results, invented bye scores,
// or regular-season standings updates. Input must be an immutable reviewed provider receipt.
import assert from 'node:assert/strict';
const names=['Birch','JMid','Kuhl','Mitch','Scott','Stew','Stilly','Stover','Thommy','Tony'].sort();
const cents=n=>{assert(Number.isFinite(n),'Finite provider score required');return Math.round(n*100)};
export function validatePostseasonEvidence(d){
 assert.equal(d.schema,'fellas-postseason-editorial-evidence-v1');
 assert.equal(d.year,2026);assert(Number.isInteger(d.week)&&d.week>=15&&d.week<=17);
 assert.equal(d.league,'1340027406009761792');
 assert(['Sleeper','Flaim normalized Sleeper'].includes(d.provider));
 assert(['preview','final'].includes(d.status));
 assert(Number.isFinite(Date.parse(d.observedAt)));
 assert(/^[a-f0-9]{40}$/.test(d.regularSeasonCommit),'Immutable final regular-season snapshot required');
 assert(Array.isArray(d.evidence)&&d.evidence.length>=2);
 for(const r of d.evidence){assert(typeof r.label==='string'&&r.label.trim());const u=new URL(r.url);assert.equal(u.protocol,'https:');assert(['api.sleeper.app','github.com'].includes(u.hostname))}
 assert.equal(d.round,({15:'opening',16:'semifinal',17:'final'})[d.week]);
 assert(Array.isArray(d.seeds)&&d.seeds.length===6);
 assert.deepEqual(d.seeds.map(x=>x.seed).sort((a,b)=>a-b),[1,2,3,4,5,6]);
 assert.equal(new Set(d.seeds.map(x=>x.manager)).size,6);
 assert(d.seeds.every(x=>names.includes(x.manager)));
 assert(Array.isArray(d.titleGames));assert.equal(d.titleGames.length,d.week===17?1:2);
 assert(Array.isArray(d.priorRounds),'Prior reviewed bracket rounds required');
 assert.deepEqual(d.priorRounds.map(x=>x.week),Array.from({length:d.week-15},(_,i)=>15+i));
 let eligible=d.seeds.filter(x=>x.seed>2).map(x=>x.manager).sort();
 for(const round of d.priorRounds){
  assert(Array.isArray(round.games)&&round.games.length===2);
  assert.deepEqual(round.games.flatMap(g=>[g.home,g.away]).sort(),eligible,'Prior round participant mismatch');
  for(const g of round.games){
   const h=cents(g.homeScore),a=cents(g.awayScore);
   assert(h!==a,'Prior tied result requires reviewed tiebreak');
   assert.equal(g.winner,h>a?g.home:g.away);
  }
  eligible=round.games.map(g=>g.winner);
  if(round.week===15)eligible.push(...d.seeds.filter(x=>x.seed<=2).map(x=>x.manager));
  eligible.sort();
 }
 assert.deepEqual(d.titleGames.flatMap(g=>[g.home,g.away]).sort(),eligible,'Current title bracket progression mismatch');
 const played=new Set(),seedByManager=new Map(d.seeds.map(x=>[x.manager,x.seed]));
 for(const g of d.titleGames){
  for(const n of [g.home,g.away]){assert(seedByManager.has(n)&&!played.has(n),'Duplicate or ineligible title participant');played.add(n)}
  if(d.week===15)assert(seedByManager.get(g.home)>2&&seedByManager.get(g.away)>2);
  if(d.status==='final'){const h=cents(g.homeScore),a=cents(g.awayScore);assert(h!==a,'Tied bracket result requires separate reviewed tiebreak policy');assert.equal(g.winner,h>a?g.home:g.away)}
  else assert(g.homeScore==null&&g.awayScore==null&&g.winner==null,'Preview cannot contain final results');
 }
 assert(Array.isArray(d.byes));assert.deepEqual([...d.byes].sort(),d.week===15?d.seeds.filter(x=>x.seed<=2).map(x=>x.manager).sort():[]);
 assert(Array.isArray(d.shitterBowl));assert.equal(d.shitterBowl.length,4);
 assert.deepEqual(d.shitterBowl.map(x=>x.manager).sort(),names.filter(n=>!seedByManager.has(n)));
 for(const x of d.shitterBowl){
  assert(Array.isArray(x.weeks));
  const last=d.status==='final'?d.week:d.week-1;
  assert.deepEqual(x.weeks.map(w=>w.week),Array.from({length:last-14},(_,i)=>i+15),'Missing or duplicated consolation week');
  const total=x.weeks.reduce((n,w)=>n+cents(w.points),0);
  assert.equal(cents(x.cumulativePoints),total,'Shitter Bowl cumulative mismatch');
 }
 const totals=d.shitterBowl.map(x=>({manager:x.manager,cumulativePoints:x.cumulativePoints})).sort((a,b)=>a.cumulativePoints-b.cumulativePoints||a.manager.localeCompare(b.manager));
 return {round:d.round,titleGames:d.titleGames,byes:d.byes,shitterBowl:totals,lowestCumulative:totals.filter(x=>cents(x.cumulativePoints)===cents(totals[0].cumulativePoints)).map(x=>x.manager),finalShitterEligible:d.week===17&&d.status==='final'};
}
