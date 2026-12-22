// Resolve historical owner changes against the ledger for that season.
export function startIndex(career,ledger,archives,extension){
 const cents=n=>Math.round(n*100),index=new Map();
 for(const {year,weeks} of archives){
  const season=ledger.games.filter(g=>g.stage==='regular'&&g.year===year);
  const scores=season.flatMap(g=>['home','away'].map(side=>({week:g.week,manager:g[side],opponent:g[side==='home'?'away':'home'],total:cents(g[side+'Score'])})));
  const rows=[...weeks,...(year===2026?extension.weeks:[])].flatMap(w=>w.teams.map(t=>({...t,week:w.week,total:t.players.reduce((n,p)=>n+cents(p[3]),0)})));
  for(const roster of new Set(rows.map(t=>t.roster))){
   const teams=rows.filter(t=>t.roster===roster);
   const matches=scores.filter(s=>teams.some(t=>t.week===s.week&&s.total===t.total));
   const owners=[...new Set(matches.map(s=>s.manager))].filter(m=>matches.filter(s=>s.manager===m).length>season.length/10);
   if(owners.length!==1)continue;
   for(const team of teams){
    const match=matches.find(s=>s.manager===owners[0]&&s.week===team.week&&s.total===team.total);
    if(!match||!team.players.length||team.players.length>9)continue;
    if(new Set(team.players.map(p=>p[0])).size!==team.players.length||team.players.some(p=>!p[0]||p[0]==='0'||!Number.isFinite(p[3])))throw Error('Invalid starter rows');
    for(const [id,,,points] of team.players){
     const key=String(id);
     if(!index.has(key))index.set(key,[]);
     index.get(key).push({year,week:team.week,manager:match.manager,opponent:match.opponent,points});
    }
   }
  }
 }
 for(const p of career.players){
  const rows=index.get(p.playerId)??[];
  const check=(group,key)=>group.every(r=>{
   const subset=rows.filter(t=>t[key]===r[key]);
   return subset.length===r.starts&&subset.reduce((s,t)=>s+cents(t.points),0)===cents(r.points);
  });
  if(rows.length!==p.starts||new Set(rows.map(t=>t.year+'-'+t.week)).size!==rows.length||!check(p.seasons,'year')||!check(p.managerProduction,'manager'))index.delete(p.playerId);
 }
 return index;
}
