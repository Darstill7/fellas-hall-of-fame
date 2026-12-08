// Full NFL-season ranking model. Never rank a partial roster population as NFL-wide.
import assert from 'node:assert/strict';
export const positions=['QB','RB','WR','TE','DEF'];
export function rankSeason(receipt){
 assert.equal(receipt.schema,'fellas-nfl-season-scoring-v1');
 assert.equal(receipt.population,'all-eligible-nfl-players');
 assert.equal(receipt.scoring,'half-ppr');
 assert(Number.isInteger(receipt.year)&&receipt.year>=2019);
 assert(Number.isInteger(receipt.throughWeek)&&receipt.throughWeek>=1&&receipt.throughWeek<=(receipt.year<=2020?17:18));
 assert(typeof receipt.complete==='boolean');
 if(receipt.complete)assert.equal(receipt.throughWeek,receipt.year<=2020?17:18);
 assert(typeof receipt.source==='string'&&receipt.source.length>0);
 assert(Array.isArray(receipt.players)&&receipt.players.length>=100);
 const ids=new Set();
 const rows=receipt.players.map(p=>{
  assert(typeof p.playerId==='string'&&p.playerId&&!ids.has(p.playerId));ids.add(p.playerId);
  assert(positions.includes(p.position)&&Number.isFinite(p.points)&&Number.isInteger(p.games)&&p.games>=1&&p.games<=receipt.throughWeek);
  const cents=Math.round(p.points*100);assert(Math.abs(p.points*100-cents)<1e-6);
  return {playerId:p.playerId,position:p.position,points:cents/100,games:p.games,pointsPerGame:Math.round(cents/p.games)/100};
 });
 for(const pos of positions)assert(rows.some(r=>r.position===pos),'Missing position '+pos);
 const rank=(list,key,cmp)=>{list.sort(cmp);let n=0;for(let i=0;i<list.length;i++){if(i===0||cmp(list[i-1],list[i])!==0)n=i+1;list[i][key]=n}};
 const byPoints=(a,b)=>Math.round(b.points*100)-Math.round(a.points*100);
 rank(rows,'overallRank',byPoints);
 for(const pos of positions)rank(rows.filter(r=>r.position===pos),'positionRank',byPoints);
 return rows.sort((a,b)=>a.playerId.localeCompare(b.playerId)).map(r=>({...r,year:receipt.year,throughWeek:receipt.throughWeek,complete:receipt.complete,scoring:receipt.scoring}));
}
