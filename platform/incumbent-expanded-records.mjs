// Current canonical matchups plus official finish receipts; never read archived leader values.
import assert from 'node:assert/strict';
import {buildExpandedRecords} from '../assets/expanded-records-engine.mjs';
const norm=n=>n==='Tom'?'Thommy':n;
export function buildIncumbentExpanded(template,games,placementReceipts,playoff){
 const seasons=placementReceipts.seasons;
 const histories=new Map();
 for(const s of seasons){
  assert.equal(s.finishes.length,s.teams);
  assert.deepEqual(s.finishes.map(f=>f.rank).sort((a,b)=>a-b),Array.from({length:s.teams},(_,i)=>i+1));
  assert.equal(new Set(s.finishes.map(f=>norm(f.manager))).size,s.teams);
  const final=playoff.find(g=>g.year===s.year&&g.round==='final');
  assert(final,s.year);assert.equal(norm(s.finishes.find(f=>f.rank===1).manager),norm(final.winner),'Final placement vs bracket '+s.year);
  for(const f of s.finishes){
   const manager=norm(f.manager);
   if(!histories.has(manager))histories.set(manager,[]);
   histories.get(manager).push({year:s.year,rank:f.rank,teams:s.teams,finishScore:100*(s.teams-f.rank)/(s.teams-1),provider:s.provider});
  }
 }
 const managers=[...histories].map(([manager,history])=>{
  history.sort((a,b)=>a.year-b.year);
  return {manager,history,years:history.map(r=>r.year),seasonsPlayed:history.length,topThree:history.filter(r=>r.rank<=3).length,topHalf:history.filter(r=>r.rank<=r.teams/2).length,meanFinishScore:Math.round(100*history.reduce((n,r)=>n+r.finishScore,0)/history.length)/100};
 });
 const metadata={...template,categories:template.categories.map(({leaders,rankings,...definition})=>definition),signatures:{}};
 const regular=games.filter(g=>g.stage==='regular');
 const latest=[...regular].sort((a,b)=>a.year-b.year||a.week-b.week).at(-1);
 const input=[metadata,{games},{seasons,managers},latest.year+' Week '+latest.week];
 const result=buildExpandedRecords(...input,{fullRankings:true});
 const legacy=buildExpandedRecords(...input);
 assert.deepEqual(result.categories.map(({rankings,...c})=>c),legacy.categories,'Full rankings must preserve existing projection contract');
 const categories=result.categories.map(c=>{
  assert.equal(c.rankings.length,c.entries,c.key);
  assert.deepEqual(c.rankings.slice(0,20),c.leaders,c.key);
  const rankings=c.rankings.map(r=>({...r,manager:norm(r.manager)}));
  const holders=rankings.filter(r=>r.rank===1);assert(holders.length,c.key);
  return {id:c.key,title:c.label,direction:c.direction,unit:c.unit,scope:c.description+' '+(c.qualifier??'')+' '+result.scope,entries:c.entries,rankings,holders,status:'candidate-not-published'};
 });
 assert.equal(categories.length,44);
 return {categories,placementSeasons:seasons,placementManagers:managers,coverage:{regularGames:regular.length,latest:{year:latest.year,week:latest.week},completedSeasons:seasons.length,managerSeasons:seasons.reduce((n,s)=>n+s.teams,0)}};
}
