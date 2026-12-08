import assert from 'node:assert/strict';
import {validatePostseasonEvidence as validate} from './postseason-editorial-evidence.mjs';
const seeds=['Stew','Mitch','Tony','Birch','JMid','Stover'].map((manager,i)=>({manager,seed:i+1}));
const game=(home,away)=>({home,away,homeScore:120,awayScore:100,winner:home});
const opening=[game('Tony','Stover'),game('Birch','JMid')],semi=[game('Stew','Birch'),game('Tony','Mitch')],final=[game('Stew','Tony')];
const fixture=(week,status)=>({schema:'fellas-postseason-editorial-evidence-v1',year:2026,week,league:'1340027406009761792',provider:'Sleeper',status,observedAt:'2026-12-29T12:00:00Z',regularSeasonCommit:'a'.repeat(40),evidence:[{label:'Synthetic test only',url:'https://api.sleeper.app/test'},{label:'Synthetic test only',url:'https://github.com/test'}],round:({15:'opening',16:'semifinal',17:'final'})[week],seeds,priorRounds:[{week:15,games:opening},{week:16,games:semi}].slice(0,week-15),titleGames:({15:opening,16:semi,17:final})[week].map(g=>status==='final'?{...g}:{home:g.home,away:g.away}),byes:week===15?['Stew','Mitch']:[],shitterBowl:['Stilly','Scott','Thommy','Kuhl'].map((manager,i)=>{const weeks=Array.from({length:week-14-(status==='preview'?1:0)},(_,j)=>({week:15+j,points:90+i+j}));return {manager,weeks,cumulativePoints:weeks.reduce((s,w)=>s+w.points,0)}})});
for(const week of [15,16,17])for(const status of ['preview','final']){
 const d=fixture(week,status),r=validate(d);assert.equal(r.finalShitterEligible,week===17&&status==='final');
 assert.equal(r.titleGames.length,week===17?1:2);
 for(const mutate of [x=>x.shitterBowl[0].cumulativePoints++,x=>x.shitterBowl[0].manager='Tony',x=>x.titleGames[0].home='Kuhl',x=>x.byes.push('Scott'),x=>x.regularSeasonCommit='fake']){
  const bad=structuredClone(d);mutate(bad);assert.throws(()=>validate(bad));
 }
 if(week>15){const bad=structuredClone(d);bad.priorRounds[0].games[0].winner='Stover';assert.throws(()=>validate(bad))}
 if(status==='final'){const bad=structuredClone(d);bad.titleGames[0].awayScore=bad.titleGames[0].homeScore;assert.throws(()=>validate(bad))}
 console.log('PASS synthetic postseason '+week+' '+status+' and rejected malformed receipts');
}
const tie=fixture(17,'final');tie.shitterBowl[1].weeks=structuredClone(tie.shitterBowl[0].weeks);tie.shitterBowl[1].cumulativePoints=tie.shitterBowl[0].cumulativePoints;assert.deepEqual(validate(tie).lowestCumulative,['Scott','Stilly']);
console.log('PASS shared lowest cumulative score retained for commissioner tie review');
