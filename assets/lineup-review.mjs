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

const slots=['QB','RB','RB','WR','WR','TE','FLEX','FLEX','DEF'];
const eligible=(p,s)=>s==='FLEX'?['RB','WR','TE'].includes(p.position):p.position===s;
function optimal(roster){const pool=[...roster.starters,...roster.bench];let states=new Map([[0,0]]);for(const p of pool.filter(x=>Number.isFinite(x.points))){const next=new Map(states);for(const [mask,score] of states)for(let i=0;i<slots.length;i++){if(mask&(1<<i)||!eligible(p,slots[i]))continue;const key=mask|(1<<i),n=score+p.points;if(!next.has(key)||next.get(key)<n)next.set(key,n)}states=next}return states.get(511)??null}
export function evaluate(r){const pool=[...r.starters,...r.bench];if(r.starters.some(p=>p.empty===true&&String(p.id)==='0'))return {gap:null,reason:'Vacant starting slot'};const best=optimal(r);const sum=r.starters.reduce((n,p)=>n+Number(p.points||0),0);if(!pool.every(p=>Number.isFinite(p.points)))return {gap:null,reason:'Unscored roster player'};if(r.starters.length!==9||optimal({starters:r.starters,bench:[]})===null)return {gap:null,reason:'Illegal or incomplete actual starter slots'};if(!Number.isFinite(r.points))return {gap:null,reason:'Missing team points'};if(new Set(pool.map(p=>String(p.id))).size!==pool.length)return {gap:null,reason:'Duplicate player IDs'};if(!r.starters.every(p=>['QB','RB','WR','TE','DEF'].includes(p.position)))return {gap:null,reason:'Nonstandard starter position'};if(Math.abs(sum-r.points)>=.07)return {gap:null,reason:'Starter-score mismatch'};if(best===null)return {gap:null,reason:'No feasible lineup under assumed slots'};if(best+.07<r.points)return {gap:null,reason:'Optimizer below observed score'};if(best<=0)return {gap:null,reason:'Nonpositive optimal scored lineup'};return {gap:Math.max(0,best-r.points),accuracy:100*r.points/best,reason:null}}
