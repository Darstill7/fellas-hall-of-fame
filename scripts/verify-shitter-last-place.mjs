// Preserve legacy ESPN receipts; verify cumulative Sleeper Shitter Bowl separately from placements.
import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const fail=[];
const check=(ok,msg)=>{if(!ok)fail.push(msg)};
const espn=read('data/espn_history_2016_2019.json');
const awards=read('data/espn_shitter_of_the_year_2016_2019.json');
const sleeper=read('data/sleeper_postseason_placement_receipts_2020_2025.json');
const final=read('data/fellas_final_placements_2016_2025_verified.json');
const endings=read('data/manager_verified_season_endings_v1.json');
const expected={2016:'Schermerhorn',2017:'Birch',2018:'Stilly',2019:'Evans',
 2020:'Stew',2021:'Koble',2022:'Birch',2023:'Stover',2024:'Scott',2025:'Stover'};
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<0.011;
check(awards.userConfirmedDefinition.includes('last in the losers bracket'),
 'Award definition must use the clarified losers-bracket last-place rule');
check(Object.keys(awards.seasons).length===4,'ESPN award coverage must be 2016–2019 only');
check(final.seasons.length===10&&sleeper.seasons.length===6,'Completed season coverage must be 2016–2025');
for(const [yearText,winner] of Object.entries(expected)){
 const year=Number(yearText);
 const finish=final.seasons.find(s=>s.year===year);
 if(year<=2019)check(finish?.lastPlace===winner&&finish?.finishes?.at(-1)?.manager===winner,
  year+' all-era last place differs from verified recipient');
 if(year<=2019){
  const season=espn.seasons.find(s=>s.year===year);
  const team=season?.teams.find(t=>t.manager===winner);
  const last=season?.teams.length;
  const round=Math.max(...season.games.filter(g=>g.stage==='LOSERS_CONSOLATION_LADDER').map(g=>g.period));
  const g=season.games.find(g=>g.stage==='LOSERS_CONSOLATION_LADDER'&&g.period===round&&
   [g.home,g.away].includes(team?.id));
  const home=g?.home===team?.id;
  const score=home?g?.hs:g?.as;
  const finalWeek=year===2016?17:16;
  const week=home?g?.homeWeeks?.[finalWeek]:g?.awayWeeks?.[finalWeek];
  const lost=home?g?.winner==='AWAY':g?.winner==='HOME';
  const award=awards.seasons[yearText];
  check(team?.finalRank===last&&lost,
   year+' must be last overall and lose the final bottom-bracket matchup');
  check(award?.awardWinner===winner&&award?.officialFinish===last&&
   near(award?.awardWinningScore,score)&&
   near(award?.measurement?.recipientActualFinalWeekPoints,week)&&
   award?.scoringCriterion==='last-place finish in losers consolation bracket',
   year+' ESPN award does not agree with original last-place fixture');
 }else{
  const season=sleeper.seasons.find(s=>s.year===year);
  const last=season?.finalPlacements?.find(p=>p.place===10);
  check(last?.manager===season?.toiletBowl?.manager&&finish?.lastPlace===last?.manager,year+' official placement mismatch');
  const b=season.shitterBowl, ledger=read('data/season_weekly_matchups_2016_2026_v1.json').bySeason[year];
  check(b.manager===winner&&b.standings.length===4&&b.standings[0].manager===winner,year+' cumulative winner mismatch');
  check(JSON.stringify(b.weeks)===JSON.stringify(year<=2021?[14,15]:[15,16]),year+' wrong consolation weeks');
  check(JSON.stringify(b.standings.map(r=>r.manager).sort())===JSON.stringify(season.finalPlacements.filter(r=>r.place>=7).map(r=>r.manager).sort()),year+' wrong entrants');
  for(const [i,r] of b.standings.entries()){
   const scores=b.weeks.map(w=>{const g=ledger.games.filter(g=>g.week===w&&(g.home===r.manager||g.away===r.manager));return g.length===1?(g[0].home===r.manager?g[0].homeScore:g[0].awayScore):NaN});
   check(r.rank===i+1&&scores.every((x,j)=>near(x,r.weeklyScores[j]))&&near(r.total,scores.reduce((a,b)=>a+b,0))&&(i===0||r.total>=b.standings[i-1].total),year+' score/rank mismatch '+r.manager);
  }
  check(near(b.points,b.standings[0].total),year+' award score mismatch');
 }
 const actual=Object.entries(endings.managers).flatMap(([manager,rows])=>
  rows.filter(r=>r.year===year&&r.awards?.includes('Shitter of the Year')).map(()=>manager));
 const expectedVisible=Object.hasOwn(endings.managers,winner)?[winner]:[];
 check(JSON.stringify(actual)===JSON.stringify(expectedVisible),
  year+' active-manager award badges mismatch '+JSON.stringify(actual));
 if(year>=2020&&Object.hasOwn(endings.managers,winner)){
  const row=endings.managers[winner]?.find(r=>r.year===year);
  check(row?.awardNote?.includes('Lowest cumulative'),year+' profile cumulative award note missing');
 }
}
check(Object.values(endings.managers).flat().every(x=>x.year!==2026||!x.awards?.includes('Shitter of the Year')),
 '2026 unfinished season must not have Shitter');
const hub=fs.readFileSync('assets/league-data.mjs','utf8');
for(const path of ['seasons/historical-awards.html','analytics/awards-show.html','seasons/espn-origins.html']){
 const html=fs.readFileSync(path,'utf8');
 check((html.includes("loadLeagueData('espnPunishmentAwards')")&&hub.includes("espnPunishmentAwards:'espn_shitter_of_the_year_2016_2019.json'"))&&
  html.includes('last')&&html.includes('Shitter of the Year'),
  path+' must show source-backed last-place awards');
 check(!html.includes('not necessarily the last-place finisher')&&
  !html.includes('lowest score in the final losers'),
  path+' contains superseded low-score rule');
}
for(const path of ['seasons/historical-awards.html','analytics/awards-show.html']){
 const html=fs.readFileSync(path,'utf8');
 check(html.includes("loadLeagueData('placementReceipts')")&&hub.includes("placementReceipts:'sleeper_postseason_placement_receipts_2020_2025.json'")&&html.includes('shitterBowl'),
  path+' missing full Sleeper last-place history');
}
if(fail.length){console.error('Shitter last-place verification FAILED:\n'+fail.join('\n'));process.exit(1)}
console.log('PASS: legacy ESPN awards and six cumulative Sleeper Shitter Bowl standings; official placements preserved.');
