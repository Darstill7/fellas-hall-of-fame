// Shared complete-week calculations. No DOM or independent data fetch.
const num=(v,places=2)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
const ranks=(items,metric,descending=true)=>{
 const data=items.map(item=>({...item})).sort((a,b)=>(descending?metric(b)-metric(a):metric(a)-metric(b))||(a.year||0)-(b.year||0)||a.manager.localeCompare(b.manager));
 data.forEach((r,i)=>r.rank=1+data.findIndex(x=>metric(x)===metric(r)));
 return data;
};

export function buildWeeklySpecialistCollections(ledger){
  if(!Array.isArray(ledger.games))throw Error('Invalid matchup records');
  const games=ledger.games.filter(g=>g.stage==='regular');
  const years=[...new Set(games.map(g=>Number(g.year)))];
  const latest=Math.max(...years);
  const weeks=new Map(),seasonMap=new Map(),careerMap=new Map(),titleWeeks=new Map();
  for(const g of games){
   const year=Number(g.year),week=Number(g.week),key=year+'|'+week;
   const home=Math.round(Number(g.homeScore)*100),away=Math.round(Number(g.awayScore)*100);
   if(!Number.isSafeInteger(home)||!Number.isSafeInteger(away))throw Error('Unusable game score');
   const rows=weeks.get(key)||[];
   rows.push({year,week,manager:g.home,points:home,opponent:g.away,against:away},
             {year,week,manager:g.away,points:away,opponent:g.home,against:home});
   weeks.set(key,rows);
  }
  let eligibleWeeks=0,excludedWeeks=0;
  const firstYear=Math.min(...years);
  for(const [weekKey,rows] of weeks){
   const year=rows[0].year,expectedSize=year===firstYear?8:10;
   const names=new Set(rows.map(r=>r.manager));
   if(rows.length!==expectedSize||names.size!==expectedSize){excludedWeeks++;continue}
   eligibleWeeks++;
   const scores=rows.map(r=>r.points);
   for(const r of rows){
    const rank=1+scores.filter(p=>p>r.points).length;
    const key=year+'|'+r.manager,record=seasonMap.get(key)||{
     year,manager:r.manager,games:0,weeklyTitles:0,topThree:0,lowest:0,secondHighLosses:0,
     closeLosses:0,aboveAverage:0,topThreeWeeks:[],expectedWins:0,actualWins:0,actualTies:0};
    record.games++;
    record.weeklyTitles+=Number(rank===1);
    if(rank===1){const titleKey=year+'|'+r.manager;const titleList=titleWeeks.get(titleKey)||[];titleList.push(r.week);titleWeeks.set(titleKey,titleList)}
    record.topThree+=Number(rank<=3);
    if(rank<=3)record.topThreeWeeks.push(r.week);
    record.aboveAverage+=Number(r.points>scores.reduce((sum,p)=>sum+p,0)/scores.length);
    record.lowest+=Number(!scores.some(p=>p<r.points));
    record.secondHighLosses+=Number(rank===2&&r.points<r.against);
    record.closeLosses+=Number(r.points<r.against&&r.against-r.points<=300);
    record.actualWins+=Number(r.points>r.against);
    record.actualTies+=Number(r.points===r.against);
    const others=scores.filter((_,i)=>rows[i]!==r);
    record.expectedWins+=(others.filter(p=>p<r.points).length+others.filter(p=>p===r.points).length*0.5)/others.length;
    seasonMap.set(key,record);
   }
  }
  const complete=[...seasonMap.values()].filter(s=>s.year<latest);
  for(const s of complete){
   const c=careerMap.get(s.manager)||{year:0,manager:s.manager,games:0,weeklyTitles:0,topThree:0,lowest:0,secondHighLosses:0,closeLosses:0};
   for(const k of ['games','weeklyTitles','topThree','lowest','secondHighLosses','closeLosses'])c[k]+=s[k];
   careerMap.set(s.manager,c);
  }
  const career=[...careerMap.values()];
  const lifetimeTitle=ranks(career,x=>x.weeklyTitles);
  const lifetimeTop=ranks(career,x=>x.topThree);
  const lifetimeLow=ranks(career,x=>x.lowest);
  const lifetimeSecond=ranks(career,x=>x.secondHighLosses);
  const seasonTitles=ranks(complete,x=>x.weeklyTitles);
  const seasonStreaks=complete.map(s=>{
   const weeks=[...(titleWeeks.get(s.year+'|'+s.manager)||[])].sort((a,b)=>a-b);
   let best=0,run=0,last=null;
   for(const week of weeks){run=last!==null&&week===last+1?run+1:1;best=Math.max(best,run);last=week}
   return {...s,maxConsecutiveTitles:best};
  });
  const bestSeasonStreaks=ranks(seasonStreaks,x=>x.maxConsecutiveTitles);
  const topThreeStreaks=ranks(complete.map(s=>{
   const weeks=[...s.topThreeWeeks].sort((a,b)=>a-b);
   let max=0,run=0,last=null;
   for(const week of weeks){run=last!==null&&week===last+1?run+1:1;max=Math.max(max,run);last=week}
   return {...s,topThreeStreak:max};
  }),x=>x.topThreeStreak);
  const mostAboveAverage=ranks(complete,x=>x.aboveAverage);
  const seasonTop=ranks(complete,x=>x.topThree);
  const seasonClose=ranks(complete,x=>x.closeLosses);
  const luck=complete.map(s=>({...s,surplus:s.actualWins+s.actualTies/2-s.expectedWins}));
  const bestLuck=ranks(luck,x=>x.surplus);
  const worstLuck=ranks(luck,x=>x.surplus,false);

  const families=[
   {id:'dominance',title:'Weekly Dominance',items:[
    ['Most career weekly scoring titles','Highest-scoring manager in a fully paired league week.',lifetimeTitle,[['#',x=>x.rank],['Manager',x=>x.manager],['Titles',x=>x.weeklyTitles],['Weeks',x=>x.games]],x=>x.weeklyTitles+' weekly titles'],
    ['Most weekly scoring titles in one season','League-high points in a complete weekly field, during a completed regular season.',seasonTitles,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Titles',x=>x.weeklyTitles],['Weeks',x=>x.games]],x=>x.weeklyTitles+' weekly titles'],
    ['Longest single-season weekly scoring-title streak','Consecutive regular-season weeks leading the full league in scoring; tied highs share credit.',bestSeasonStreaks,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Streak',x=>x.maxConsecutiveTitles]],x=>x.maxConsecutiveTitles+' consecutive weeks'],
    ['Most career top-three weekly scores','Rank 1–3 of the entire weekly league field.',lifetimeTop,[['#',x=>x.rank],['Manager',x=>x.manager],['Top three',x=>x.topThree],['Weeks',x=>x.games]],x=>x.topThree+' top-three weeks'],
    ['Most top-three weeks in one season','Regular season only, completed seasons.',seasonTop,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Top three',x=>x.topThree],['Weeks',x=>x.games]],x=>x.topThree+' weeks'],
    ['Longest top-three weekly scoring streak','Consecutive complete regular-season weeks ranked in the weekly league top three; ties share ranks.',topThreeStreaks,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Streak',x=>x.topThreeStreak]],x=>x.topThreeStreak+' consecutive weeks'],
    ['Most weeks above league average in one season','Scored strictly above the mean of all teams in a complete regular-season week.',mostAboveAverage,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Above mean',x=>x.aboveAverage],['Weeks',x=>x.games]],x=>x.aboveAverage+' of '+x.games+' weeks']
   ]},
   {id:'misery',title:'The Misery Index',items:[
    ['Most career weeks as lowest scorer','Bottom weekly scorer across the complete league field.',lifetimeLow,[['#',x=>x.rank],['Manager',x=>x.manager],['Bottom weeks',x=>x.lowest],['Weeks',x=>x.games]],x=>x.lowest+' bottom finishes'],
    ['Most second-highest scores in losses','Scored second in the league and still lost the head-to-head game.',lifetimeSecond,[['#',x=>x.rank],['Manager',x=>x.manager],['Painful losses',x=>x.secondHighLosses]],x=>x.secondHighLosses+' losses'],
    ['Most narrow defeats in a season','Losses by 3.00 points or fewer in a completed regular season.',seasonClose,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Losses',x=>x.closeLosses]],x=>x.closeLosses+' close losses']
   ]},
   {id:'luck',title:'Luck & Schedule',items:[
    ['Largest schedule advantage','Actual wins minus expected wins from a uniformly random weekly opponent; complete weeks only.',bestLuck,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Actual',x=>x.actualWins],['Expected',x=>num(x.expectedWins)],['Difference',x=>'+'+num(x.surplus)]],x=>'+'+num(x.surplus)+' wins'],
    ['Largest schedule disadvantage','Same all-play method; negative numbers indicate fewer actual wins than expected.',worstLuck,[['#',x=>x.rank],['Manager',x=>x.manager],['Year',x=>x.year],['Actual',x=>x.actualWins],['Expected',x=>num(x.expectedWins)],['Difference',x=>num(x.surplus)]],x=>num(x.surplus)+' wins']
   ]}
  ];

 return {families,eligibleWeeks,excludedWeeks,firstYear,latest,current:[...seasonMap.values()].filter(s=>s.year===latest)};
}
export {ranks};
