// The legacy archive is a view of the approved central facts, never a data authority.
export function buildRecordsArchive(ledger,career,guide){
 const current=ledger.games.filter(g=>g.year===2026&&g.stage==='regular');
 const throughWeek=Math.max(...current.map(g=>g.week));
 if(!Number.isInteger(throughWeek)||throughWeek<1||throughWeek>14||current.length!==5*throughWeek)throw Error('Incomplete current matchup archive');
 const scores=[],decided=[];
 for(const g of current){
  if(!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore))throw Error('Invalid matchup score');
  scores.push({manager:g.home,opponent:g.away,points:g.homeScore,week:g.week,id:g.id},{manager:g.away,opponent:g.home,points:g.awayScore,week:g.week,id:g.id});
  if(g.homeScore!==g.awayScore){const h=g.homeScore>g.awayScore;decided.push({week:g.week,winner:h?g.home:g.away,loser:h?g.away:g.home,winner_pts:Math.max(g.homeScore,g.awayScore),loser_pts:Math.min(g.homeScore,g.awayScore),margin:Math.round(Math.abs(g.homeScore-g.awayScore)*100)/100,a:g.home,b:g.away,id:g.id});}
 }
 const chronology=Object.values(guide).filter(s=>s.champion&&s.year<=2025).sort((a,b)=>a.year-b.year).map(s=>({year:s.year,manager:s.champion}));
 if(chronology.length!==10||new Set(chronology.map(s=>s.year)).size!==10)throw Error('Incomplete title chronology');
 if(career.regularSeasonGames!==ledger.games.filter(g=>g.stage==='regular').length)throw Error('Career and matchup coverage differ');
 const currentStandings=guide['2026']?.standings;
 if(currentStandings?.length!==10||currentStandings.some(r=>r.games!==throughWeek))throw Error('Season coverage mismatch');
 const career_records=career.managers.map(m=>{const {w,l,t,games}=m.regular;if(games!==w+l+t)throw Error('Invalid career totals');return {manager:m.manager,w,l,t,pct:games?(w+t/2)/games:0,titles:chronology.filter(s=>s.manager===m.manager).length};}).sort((a,b)=>b.pct-a.pct||a.manager.localeCompare(b.manager));
 const sort=(rows,key,dir)=>[...rows].sort((a,b)=>dir*(a[key]-b[key])||a.week-b.week||String(a.id).localeCompare(String(b.id))||String(a.manager||a.winner).localeCompare(String(b.manager||b.winner))).slice(0,20);
 return {throughWeek,high_scores:sort(scores,'points',-1),low_scores:sort(scores,'points',1),biggest_wins:sort(decided,'margin',-1),closest_games:sort(decided,'margin',1),career_records,championships:chronology};
}
