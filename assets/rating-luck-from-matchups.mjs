// All-play evidence derived only from centrally classified regular-season matchups.
export function deriveRatingLuck(ledger,careers){
 const weeks=new Map(),rows=new Map(),seen=new Set();
 for(const g of ledger.games){
  if(g.stage!=='regular')continue;
  if(!Number.isInteger(g.year)||!Number.isInteger(g.week)||g.week<1||g.home===g.away||![g.homeScore,g.awayScore].every(Number.isFinite))throw Error('Invalid rating matchup');
  const key=g.year+':'+g.week,group=weeks.get(key)||[];
  for(const [manager,pf,pa] of [[g.home,g.homeScore,g.awayScore],[g.away,g.awayScore,g.homeScore]]){
   const id=key+':'+manager;if(seen.has(id))throw Error('Duplicate rating matchup '+id);seen.add(id);
   group.push({manager,pf:Math.round(pf*100),pa:Math.round(pa*100)});
  }
  weeks.set(key,group);
 }
 for(const [key,group] of weeks){
  const year=key.split(':')[0];
  for(const own of group){
   const r=rows.get(own.manager)||{manager:own.manager,games:0,actualWins:0,expectedWins:0,bySeason:{}};
   const s=r.bySeason[year]??={games:0,actualWins:0,expectedWins:0};
   const actual=own.pf>own.pa?1:own.pf===own.pa?.5:0;
   const expected=group.reduce((n,o)=>n+(o.manager===own.manager?0:own.pf>o.pf?1:own.pf===o.pf?.5:0),0)/(group.length-1);
   for(const v of [r,s]){v.games++;v.actualWins+=actual;v.expectedWins+=expected}
   rows.set(own.manager,r);
  }
 }
 if(rows.size!==Object.keys(careers.managers).length)throw Error('Rating manager coverage mismatch');
 for(const [manager,c] of Object.entries(careers.managers)){
  const r=rows.get(manager);
  if(!r||r.games!==c.games||r.actualWins!==c.w+.5*(c.t??0)||Object.keys(r.bySeason).length!==Object.keys(c.annual).length)throw Error('Rating career evidence mismatch '+manager);
  for(const [year,a] of Object.entries(c.annual)){const s=r.bySeason[year];if(!s||s.games!==a.games||s.actualWins!==a.w+.5*(a.t??0))throw Error('Rating season evidence mismatch '+manager+' '+year)}
 }
 return {schema:'fellas-central-rating-luck-v1',method:'Same-week paired regular-season participants; ties count half; excluded postseason and unpaired rosters',ranked:[...rows.values()].sort((a,b)=>a.manager.localeCompare(b.manager))};
}
