// Distinct established achievements from the central completed championship brackets.
export function buildPostseasonAchievements(playoffs,guide){
 if(playoffs.schema!=='fellas-central-playoffs-v1')throw Error('Unexpected playoff schema');
 const definitions=[
 ['career-championships','Most championships','titles'],
 ['career-playoff-appearances','Most championship-bracket playoff appearances','berths'],
 ['career-final-appearances','Most championship-game appearances','finals']
 ];
 const maps=definitions.map(()=>new Map()),years=new Set();
 const add=(map,manager,year,matches)=>{if(!map.has(manager))map.set(manager,[]);map.get(manager).push({year,matchupIds:matches.map(m=>m.matchupId)});};
 for(const season of playoffs.seasons){
  const {year,matches}=season;
  if(years.has(year))throw Error('Duplicate bracket year '+year);years.add(year);
  const finals=matches.filter(m=>m.round==='final');
  if(finals.length!==1)throw Error('Missing unique final '+year);
  const final=finals[0],champion=final.winner;
  if(guide[year]?.champion!==champion)throw Error('Champion mismatch '+year);
  const entrants=new Set(matches.flatMap(m=>[m.home,m.away]));
  const membership=new Set(guide[year].standings.map(r=>r.name));
  if(entrants.size!==matches.length+1||[...entrants].some(n=>!membership.has(n)))throw Error('Incomplete or invalid bracket '+year);
  const eliminated=matches.map(m=>m.loser);
  if(new Set(eliminated).size!==matches.length||eliminated.includes(champion))throw Error('Invalid elimination tree '+year);
  add(maps[0],champion,year,[final]);
  for(const manager of entrants)add(maps[1],manager,year,matches.filter(m=>[m.home,m.away].includes(manager)));
  for(const manager of [final.home,final.away])add(maps[2],manager,year,[final]);
 }
 const categories=definitions.map(([id,label,unit],i)=>{
  const rankings=[...maps[i]].map(([manager,evidence])=>({manager,owners:[manager],value:evidence.length,evidence:evidence.sort((a,b)=>a.year-b.year)})).sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager));
  rankings.forEach((r,i)=>r.rank=i&&r.value===rankings[i-1].value?rankings[i-1].rank:i+1);
  return {id,label,unit,direction:'high',family:'Playoffs',classification:'positive',status:'established-reconciled',rankings,holders:rankings.filter(r=>r.rank===1).map(r=>r.manager)};
 });
 return {categories,coverage:{years:[...years].sort((a,b)=>a-b),championships:maps[0].size,seasonCount:years.size}};
}
