// Primary record book: derive all collections from approved projections.
export function buildPrimaryRecordBook(ledger,career,guide,draft,trades,brackets){
 const games=ledger.games.filter(g=>g.stage==='regular');
 if(games.length!==career.regularSeasonGames)throw Error('Career/matchup coverage mismatch');
 const throughWeek=Math.max(...games.filter(g=>g.year===2026).map(g=>g.week));
 const champions=brackets.seasons.map(s=>{const finals=s.matches.filter(m=>m.round==='final');if(finals.length!==1||guide[s.year]?.champion!==finals[0].winner)throw Error('Championship mismatch '+s.year);return {year:s.year,manager:finals[0].winner};});
 const scores=games.flatMap(g=>[{year:g.year,week:g.week,manager:g.home,opponent:g.away,points:g.homeScore},{year:g.year,week:g.week,manager:g.away,opponent:g.home,points:g.awayScore}]);
 const margins=games.filter(g=>g.homeScore!==g.awayScore).map(g=>({year:g.year,week:g.week,winner:g.homeScore>g.awayScore?g.home:g.away,loser:g.homeScore>g.awayScore?g.away:g.home,margin:Math.round(Math.abs(g.homeScore-g.awayScore)*100)/100}));
 const sort=(a,k,dir)=>[...a].sort((x,y)=>dir*(x[k]-y[k])||x.year-y.year||(x.week??0)-(y.week??0)||String(x.manager??x.winner??'').localeCompare(String(y.manager??y.winner??'')));
 const careerRows=career.managers.map(m=>({manager:m.manager,...m.regular,annual:m.annual,titles:champions.filter(c=>c.manager===m.manager).length}));
 const counts=new Map();for(const t of trades)counts.set(t.year,(counts.get(t.year)||0)+1);
 const norm=n=>({Tom:'Thommy',EvansBrandon:'Evans'})[n]??n;
 const draftRows=draft.filter(p=>p.year>=2020&&p.year<=2025&&!p.keeper&&Number.isFinite(p.reg_starter_points)).map(p=>({year:p.year,manager:norm(p.manager),player:p.player,round:p.round,overall:p.overall,points:p.reg_starter_points,starts:p.reg_starts}));
 const playoff=brackets.seasons.flatMap(s=>s.matches.flatMap(m=>[{year:s.year,week:m.week,manager:m.home,opponent:m.away,points:m.homeScore,aggregate:m.aggregate,weeksCovered:m.weeksCovered},{year:s.year,week:m.week,manager:m.away,opponent:m.home,points:m.awayScore,aggregate:m.aggregate,weeksCovered:m.weeksCovered}]));
 return {throughWeek,champions,career:careerRows,weekly:{high:sort(scores,'points',-1),low:sort(scores,'points',1),big:sort(margins,'margin',-1),close:sort(margins,'margin',1)},draft:sort(draftRows,'points',-1),trades:[...counts].map(([year,count])=>({year,count})).sort((a,b)=>a.year-b.year),playoff:playoff.sort((a,b)=>b.year-a.year||b.week-a.week||a.manager.localeCompare(b.manager))};
}
