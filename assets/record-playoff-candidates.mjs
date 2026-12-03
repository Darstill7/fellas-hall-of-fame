// Seeded playoff candidates from the canonical winners-bracket projection.
export function buildPlayoffRecordCandidates(playoffs,ledger){
 if(playoffs.schema!=='fellas-central-playoffs-v1'||ledger.schema!=='fellas-central-matchups-v1')throw Error('Unexpected central schemas');
 const ids=new Set(),games=[],lookup=new Map(ledger.games.map(g=>[g.id,g]));
 for(const season of playoffs.seasons){
  for(const m of season.matches){
   if(ids.has(m.matchupId)||m.year!==season.year||!['opening','semifinal','final'].includes(m.round))throw Error('Invalid bracket receipt '+m.matchupId);
   ids.add(m.matchupId);
   const source=lookup.get(m.matchupId);
   if(!source||source.year!==m.year||![m.home,m.away].includes(source.home)||![m.home,m.away].includes(source.away)||source.home===source.away)throw Error('Unmatched bracket receipt '+m.matchupId);
   if(!Number.isInteger(m.homeSeed)||!Number.isInteger(m.awaySeed)||m.homeSeed<1||m.awaySeed<1||m.homeSeed===m.awaySeed)throw Error('Invalid seed '+m.matchupId);
   const homeWins=m.homeScore>m.awayScore;
   if(m.homeScore===m.awayScore||m.winner!==(homeWins?m.home:m.away)||m.loser!==(homeWins?m.away:m.home))throw Error('Invalid result '+m.matchupId);
   const winnerSeed=homeWins?m.homeSeed:m.awaySeed,loserSeed=homeWins?m.awaySeed:m.homeSeed;
   if(m.seedUpset!==(winnerSeed>loserSeed))throw Error('Upset mismatch '+m.matchupId);
   games.push({...m,winnerSeed,loserSeed,gap:winnerSeed-loserSeed});
  }
 }
 const upset=games.filter(g=>g.gap>0);
 const events=(rows,value)=>rows.map(g=>({manager:g.winner,year:g.year,value:value(g),evidence:[g]}));
 const counts=(rows,owner)=>{const group=new Map();for(const g of rows){const n=g[owner];if(!group.has(n))group.set(n,[]);group.get(n).push(g)}return [...group].map(([manager,evidence])=>({manager,value:evidence.length,evidence}));};
 const definitions=[
 ['playoff-biggest-semifinal-seed-upset','Largest semifinal seed upset','positive','seed places',events(upset.filter(g=>g.round==='semifinal'),g=>g.gap)],
 ['playoff-career-seed-upsets','Most career playoff seed upsets','positive','games',counts(upset,'winner')],
 ['playoff-top-two-seed-upsets','Most upsets of top-two seeds','positive','games',counts(upset.filter(g=>g.loserSeed<=2),'winner')],
 ['playoff-one-seed-eliminations','Most No. 1 seeds eliminated','positive','games',counts(games.filter(g=>g.loserSeed===1),'winner')],
 ['playoff-one-seed-seasons-lost','Most playoff eliminations as No. 1 seed','shame','seasons',counts(games.filter(g=>g.loserSeed===1),'loser')]
 ];
 const categories=definitions.map(([id,label,classification,unit,rankings])=>{
  rankings.sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0));
  rankings.forEach((r,i)=>{r.rank=i&&r.value===rankings[i-1].value?rankings[i-1].rank:i+1});
  return {id,label,classification,unit,direction:'high',rankings,holders:rankings.filter(r=>r.rank===1).map(r=>({manager:r.manager,...(r.year?{year:r.year}:{})}))};
 });
 return {schema:'fellas-record-playoff-candidates-v1',status:'research-not-published',coverage:{seasons:playoffs.seasons.length,matchups:games.length,upsets:upset.length},categories};
}
