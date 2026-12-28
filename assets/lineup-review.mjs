// Repositioning existing starters is allowed under the research FLEX model.
// No player may be added from outside that week's recorded bench.
export function fits(players){
 const counts={QB:0,RB:0,WR:0,TE:0,DEF:0};
 for(const p of players){
  if(!Object.hasOwn(counts,p.position))return false;
  counts[p.position]++;
 }
 return players.length===9&&counts.QB===1&&counts.DEF===1&&counts.RB>=2&&counts.WR>=2&&counts.TE>=1;
}
const cents=x=>Math.round(100*x);
export function priorStarts(starts,id,year,week){
 return (starts[id]??[]).filter(([y,w])=>y===year&&w<week)
  .sort((a,b)=>b[1]-a[1]).slice(0,3).map(([,w,,,score])=>({week:w,points:score/100}));
}
export function reviewSwap(roster,year,week,manager,starts,games){
 if(!fits(roster.starters))return null;
 const game=games.find(g=>g.stage==='regular'&&g.year===year&&g.week===week&&[g.home,g.away].includes(manager));
 const home=game?.home===manager;
 const verified=game&&cents(home?game.homeScore:game.awayScore)===cents(roster.points);
 const against=verified?(home?game.awayScore:game.homeScore):null;
 const deficit=verified?cents(against)-cents(roster.points):null;
 let best=null,gain=0;
 for(const add of roster.bench)for(const out of roster.starters){
  const delta=cents(add.points)-cents(out.points);
  if(delta<=gain||!fits(roster.starters.map(p=>p===out?add:p)))continue;
  gain=delta;
  best={add,out};
 }
 return {best,gain:gain/100,against,opponent:verified?(home?game.away:game.home):null,
  flip:deficit>0&&gain>deficit,tie:deficit>0&&gain===deficit,
  prior:best?[best.out,best.add].map(p=>priorStarts(starts,p.id,year,week)):[]};
}
