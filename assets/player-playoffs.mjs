const cents=x=>Math.round(x*100);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function postseasonIndex(source,brackets,career){
 check(source.schema==='sleeper-title-starts-v1','Unexpected playoff source');
 const matches=brackets.seasons.filter(s=>s.year>=2020&&s.year<=2025).flatMap(s=>s.matches);
 check(matches.length===30&&source.games.length===matches.length,'Incomplete playoff archive');
 const players=new Map(career.players.map(p=>[p.playerId,p]));
 for(const [id,p] of Object.entries(source.extras)){
  check(p.playerId===id&&p.name&&p.position,'Missing player identity');
  if(!players.has(id))players.set(id,p);
 }
 const byPlayer=new Map(),byManager=new Map(),games=[],seen=new Set();
 for(const m of matches){
  const rows=source.games.filter(g=>g.year===m.year&&g.week===m.week&&g.round===m.round&&g.sides.length===2&&g.sides[0].manager===m.home&&g.sides[1].manager===m.away);
  check(rows.length===1,'Unmatched fixture '+m.matchupId);
  const [a,b]=rows[0].sides;
  check(a.score===m.homeScore&&b.score===m.awayScore&&a.score!==b.score&&m.winner===(a.score>b.score?a.manager:b.manager)&&Number.isInteger(a.matchup)&&a.matchup===b.matchup,'Score mismatch');
  const game={...m,sides:rows[0].sides};games.push(game);
  for(const side of game.sides){
   check(side.starters.length===9&&side.starters.reduce((n,[,pts])=>n+cents(pts),0)===cents(side.score),'Lineup mismatch');
   if(!byManager.has(side.manager))byManager.set(side.manager,[]);
   byManager.get(side.manager).push(game);
   for(const [id,points] of side.starters){
    const key=[m.year,m.week,id].join('/');
    check(players.has(id)&&Number.isFinite(points)&&!seen.has(key),'Invalid playoff starter '+id);
    seen.add(key);
    if(!byPlayer.has(id))byPlayer.set(id,[]);
    byPlayer.get(id).push({game,manager:side.manager,opponent:side===a?b.manager:a.manager,points,won:m.winner===side.manager});
   }
  }
 }
 return {games,players,byManager,byPlayer};
}
export function compareStats(player,index,year){
 const regular=year?player.seasons?.find(s=>s.year===year):player;
 const playoffs=index.byPlayer.get(player.playerId)?.filter(r=>!year||r.game.year===year)??[];
 const finals=playoffs.filter(r=>r.game.round==='final');
 return [regular?.starts??null,regular?.points??null,regular?.starts?regular.points/regular.starts:null,
  year&&!(year>=2020&&year<=2025)?null:playoffs.length,playoffs.length?playoffs.reduce((n,r)=>n+cents(r.points),0)/100:null,
  playoffs.length?finals.length:null,playoffs.length?finals.filter(r=>r.won).length:null];
}
export function playoffLeaders(index){
 function production(rows){return {starts:rows.length,points:rows.reduce((n,r)=>n+cents(r.points),0)/100}}
 return [...index.byPlayer].map(([id,rows])=>({
  ...index.players.get(id),...production(rows),
  managerProduction:[...new Set(rows.map(r=>r.manager))].map(manager=>({manager,...production(rows.filter(r=>r.manager===manager))}))
 }));
}
