// Recompute Legendary definitions from canonical regular games and verified title rounds.
import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
export function buildIncumbentLegendary(definitions,games,playoffs,currentManagers){
 const finals=playoffs.filter(g=>g.round==='final'),years=new Set(finals.map(g=>g.year)),seasons=[];
 assert.equal(finals.length,years.size);
 for(const final of finals){
  const year=final.year,pg=playoffs.filter(g=>g.year===year),regular=games.filter(g=>g.year===year&&g.stage==='regular');
  const participants=new Map();
  for(const g of pg)for(const [m,s] of [[g.home,g.homeSeed],[g.away,g.awaySeed]]){const k=norm(m);if(participants.has(k))assert.equal(participants.get(k),s);participants.set(k,s)}
  for(const manager of new Set(regular.flatMap(g=>[norm(g.home),norm(g.away)]))){
   const rows=regular.filter(g=>[norm(g.home),norm(g.away)].includes(manager)).sort((a,b)=>a.week-b.week);
   let wins=0,losses=0,ties=0,opening=0,run=0,longest=0,deficit=0;
   const outcomes=rows.map((g,i)=>{const home=norm(g.home)===manager,delta=(home?g.homeScore-g.awayScore:g.awayScore-g.homeScore);if(delta>0){wins++;run=0}else if(delta<0){losses++;run++;if(opening===i)opening++;longest=Math.max(longest,run)}else{ties++;run=0}deficit=Math.max(deficit,losses-wins);return {week:g.week,outcome:Math.sign(delta),matchupId:g.id}});
   seasons.push({manager,year,wins,losses,ties,opening,longest,deficit,rate:(wins+ties/2)/rows.length,seed:participants.get(manager),champion:manager===norm(final.winner),finalist:[norm(final.home),norm(final.away)].includes(manager),playoff:participants.has(manager),perfectSix:outcomes.filter(r=>r.week<=6).length===6&&outcomes.filter(r=>r.week<=6).every(r=>r.outcome===1),outcomes});
  }
 }
 const champion=seasons.filter(s=>s.champion),finalist=seasons.filter(s=>s.finalist),qualified=seasons.filter(s=>s.playoff),runner=finalist.filter(s=>!s.champion);
 const definitionsById=new Map(definitions.map(d=>[d.id,d])),categories=[];
 function add(id,pop,fn,unit,direction='high'){
  const d=definitionsById.get(id);assert(d,id);assert(pop.length,id);
  const rankings=pop.map(r=>({manager:norm(r.manager),...(r.year?{year:r.year}:{}),...(r.week?{week:r.week}:{}),value:fn(r),evidence:r})).sort((a,b)=>(direction==='low'?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0));
  let prior,rank;for(const [i,r] of rankings.entries()){assert(Number.isFinite(r.value),id);if(i===0||r.value!==prior)rank=i+1;r.rank=rank;prior=r.value}
  categories.push({id,title:d.title,direction,unit,scope:d.rule+' Verified completed seasons; official championship-round aggregates retained where applicable.',entries:rankings.length,rankings,holders:rankings.filter(r=>r.rank===1),status:'candidate-not-published'});
 }
 add('worst-championship-start',champion,r=>r.opening,'games');
 add('lowest-champion-seed',champion,r=>r.seed,'seed');
 add('champion-most-losses',champion,r=>r.losses,'games');
 add('champion-loss-streak',champion,r=>r.longest,'games');
 add('finalist-opening-losses',finalist,r=>r.opening,'games');
 add('worst-finalist-record',finalist,r=>r.rate*100,'%','low');
 add('worst-playoff-record',qualified,r=>r.rate*100,'%','low');
 add('undefeated-six-week-champs',champion.filter(r=>r.perfectSix),()=>6,'games');
 add('best-record-no-title',seasons.filter(r=>!r.champion),r=>r.rate*100,'%');
 const winnerSeed=g=>norm(g.home)===norm(g.winner)?g.homeSeed:g.awaySeed;
 const loserSeed=g=>norm(g.home)===norm(g.loser)?g.homeSeed:g.awaySeed;
 const events=(a,side)=>a.map(g=>({...g,manager:norm(g[side])}));
 add('biggest-final-seed-upset',events(finals.filter(g=>winnerSeed(g)>loserSeed(g)),'winner'),g=>winnerSeed(g)-loserSeed(g),'seed places');
 add('lowest-seed-runner-up',runner,r=>r.seed,'seed');
 add('closest-opening-playoff-loss',events(playoffs.filter(g=>g.round==='opening'),'loser'),g=>g.margin,'pts','low');
 add('closest-semifinal-loss',events(playoffs.filter(g=>g.round==='semifinal'),'loser'),g=>g.margin,'pts','low');
 add('closest-championship-final',events(finals,'winner'),g=>g.margin,'pts','low');
 add('largest-championship-margin',events(finals,'winner'),g=>g.margin,'pts');
 const champions=new Set(champion.map(r=>r.manager));
 const titleless=[...new Set(currentManagers.map(norm))].filter(m=>!champions.has(m)).map(manager=>{const a=finals.filter(g=>norm(g.loser)===manager);return {manager,year:Math.max(0,...a.map(g=>g.year)),finals:a.length,receipts:a}}).filter(r=>r.finals>0);
 add('most-title-game-losses-without-ring',titleless,r=>r.finals,'finals');
 assert.equal(categories.length,16);
 return {categories,coverage:{completedSeasons:years.size,managerSeasons:seasons.length,championshipRounds:playoffs.length}};
}
