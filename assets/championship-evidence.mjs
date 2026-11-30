// Title evidence uses classified winners-bracket receipts, never an inferred last postseason appearance.
export function championshipEvidence(year,guide,ledger,playoffs){
 const season=guide[year],rounds=playoffs.seasons.find(s=>s.year===year)?.matches;
 if(!season?.champion||!Array.isArray(rounds))throw Error('Missing title evidence '+year);
 const finals=rounds.filter(m=>m.round==='final');
 if(finals.length!==1||finals[0].winner!==season.champion)throw Error('Championship disagreement '+year);
 const champion=season.champion,final=finals[0];
 const regular=ledger.games.filter(m=>m.year===year&&m.stage==='regular'&&[m.home,m.away].includes(champion)).sort((a,b)=>a.week-b.week);
 const standing=season.standings.find(x=>x.name===champion);
 if(!standing||regular.length!==standing.games)throw Error('Incomplete champion regular season '+year);
 const postseason=rounds.filter(m=>m.winner===champion).sort((a,b)=>['opening','semifinal','final'].indexOf(a.round)-['opening','semifinal','final'].indexOf(b.round)).map(m=>({...m,twoWeekAggregate:m.aggregate}));
 if(postseason.at(-1)?.matchupId!==final.matchupId)throw Error('Incomplete title route '+year);
 return {champion,runner:final.loser,regular,postseason,final:postseason.at(-1)};
}
