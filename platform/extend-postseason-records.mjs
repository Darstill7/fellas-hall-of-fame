// Extend the audited historical record snapshot using completed central championship seasons.
// Current consolation scores have no verified opponent pairing and are deliberately excluded
// from historical head-to-head records until a complete placement receipt is available.
import assert from 'node:assert/strict';
export function extendPostseasonRecords(archive,current){
 const d=structuredClone(archive);
 const seasons=current.seasons.filter(s=>s.complete).sort((a,b)=>a.year-b.year);
 const aliases=n=>n==='Thommy'?'Tom':n;
 const fields=['appearances','semifinals','finals','byes','championships','runnerUps','topSeeds'];
 const add=(m,k,y)=>{assert(!m[k].includes(y),'Duplicate postseason achievement');m[k].push(y);m[k].sort((a,b)=>a-b)};
 const round=n=>Math.round(n*100)/100;
 const streak=years=>{let best=0,n=0,last=null;for(const y of years){n=y===last+1?n+1:1;best=Math.max(best,n);last=y}return best};
 const best=(a,b,key,dir)=>!a||dir*(b[key]-a[key])<0?b:a;
 for(const s of seasons){
  assert(!d.brackets.some(b=>b.year===s.year),'Duplicate postseason season');
  assert.equal(s.games.length,5);assert.equal(s.qualifiers.length,6);
  const participants=s.qualifiers.map(q=>aliases(q.manager));
  const byes=s.qualifiers.slice(0,2).map(q=>aliases(q.manager));
  const semifinals=s.games.filter(g=>g.round==='semifinal').flatMap(g=>[g.homeManager,g.awayManager]).map(aliases);
  const final=s.games.find(g=>g.round==='final');assert(final&&s.champion===final.winnerManager);
  const finalists=[final.homeManager,final.awayManager].map(aliases);
  const champion=aliases(s.champion),runnerUp=finalists.find(n=>n!==champion);
  const managers=new Map(d.managers.map(m=>[m.manager,m]));
  for(const n of participants){
   if(!managers.has(n)){const m={manager:n,...Object.fromEntries(fields.map(k=>[k,[]])),bestSingleWeek:null,lowestSingleWeek:null,biggestPostseasonWin:null,closestPostseasonWin:null,recordedSingleWeekAppearances:0,recordedSingleWeekWins:0,longestPlayoffBerthStreak:0};d.managers.push(m);managers.set(n,m)}
   const m=managers.get(n);add(m,'appearances',s.year);
   for(const [k,yes] of [['semifinals',semifinals.includes(n)],['finals',finalists.includes(n)],['byes',byes.includes(n)],['championships',n===champion],['runnerUps',n===runnerUp],['topSeeds',n===participants[0]]])if(yes)add(m,k,s.year);
   m.longestPlayoffBerthStreak=streak(m.appearances);
  }
  for(const g of s.games){
   const home=aliases(g.homeManager),away=aliases(g.awayManager),winner=aliases(g.winnerManager),loser=winner===home?away:home;
   const row={year:s.year,week:g.week,home,away,homeScore:g.homeScore,awayScore:g.awayScore,winner,loser,margin:round(Math.abs(g.homeScore-g.awayScore)),stage:'Verified championship bracket',source:'central postseason certification',era:'Sleeper'};
   for(const [manager,opponent,points,opponentPoints] of [[home,away,g.homeScore,g.awayScore],[away,home,g.awayScore,g.homeScore]]){
    const m=managers.get(manager),r={year:s.year,week:g.week,manager,opponent,points,opponentPoints,stage:row.stage,era:row.era};
    m.recordedSingleWeekAppearances++;m.bestSingleWeek=best(m.bestSingleWeek,r,'points',-1);m.lowestSingleWeek=best(m.lowestSingleWeek,r,'points',1);
    d.records.highestSingleWeek.push(r);d.records.lowestSingleWeek.push(r);
    if(manager===winner){m.recordedSingleWeekWins++;m.biggestPostseasonWin=best(m.biggestPostseasonWin,row,'margin',-1);m.closestPostseasonWin=best(m.closestPostseasonWin,row,'margin',1)}
   }
   d.records.biggestWins.push(row);d.records.closestGames.push(row);
  }
  d.brackets.push({year:s.year,participants,semifinalists:semifinals,finalists,byes,champion});
  d.qualifiedPostseasonMatchups+=s.games.length;d.seasonCount++;
 }
 if(!seasons.length)return d;
 const rank=(key,field,dir)=>{d.records[key].sort((a,b)=>dir*(a[field]-b[field])||a.year-b.year||a.week-b.week);d.records[key]=d.records[key].slice(0,15)};
 rank('highestSingleWeek','points',-1);rank('lowestSingleWeek','points',1);rank('biggestWins','margin',-1);rank('closestGames','margin',1);
 for(const [key,field] of [['playoffBerths','appearances'],['finals','finals'],['semifinals','semifinals'],['byes','byes'],['topSeeds','topSeeds'],['championships','championships'],['berthStreak','appearances']]){
  d.leaders[key]=d.managers.map(m=>({manager:m.manager,count:key==='berthStreak'?m.longestPlayoffBerthStreak:m[field].length,years:m[field]})).sort((a,b)=>b.count-a.count||a.manager.localeCompare(b.manager));
 }
 d.scope='Completed seasons through '+seasons.at(-1).year+'. Historical coverage preserved; new seasons include certified championship games only.';
 d.asOf='Certified postseason through '+seasons.at(-1).year+' Week '+seasons.at(-1).throughWeek;
 return d;
}
