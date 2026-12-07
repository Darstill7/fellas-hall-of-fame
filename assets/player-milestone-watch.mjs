// Conservative milestone watch, restricted to observed starter career production.
export function buildPlayerMilestoneWatch(career,rosters){
 const c=career.coverage,remaining=c.remainingRegularWeeks;
 if(!c.currentComplete||remaining<1||rosters?.season!==c.year||rosters.teams?.length!==10||!rosters.teams.every(t=>t.startersWeek===c.throughWeek+1))return [];
 const active=new Map();
 for(const t of rosters.teams)for(const p of [...t.starters,...t.bench]){
  if(active.has(String(p.id)))return [];
  active.set(String(p.id),t.manager);
 }
 const watches=[];
 for(const p of career.players){
  if(!active.has(p.playerId)||!p.recent.some(r=>r.week===c.throughWeek))continue;
  const recent=p.recent.filter(r=>r.week>=c.throughWeek-3);
  if(recent.length<2)continue;
  const max=Math.max(...recent.map(r=>Math.round(r.points*100)));
  const total=Math.round(p.points*100);
  // Century milestones: career starts in increments of 25, points in increments of 500.
  const nextStarts=(Math.floor(p.starts/25)+1)*25,startsGap=nextStarts-p.starts;
  const nextPoints=(Math.floor(total/50000)+1)*50000,pointsGap=nextPoints-total;
  const common={playerId:p.playerId,name:p.name,manager:active.get(p.playerId),year:c.year,throughWeek:c.throughWeek,remaining,scope:career.scope};
  if(startsGap<=Math.min(2,remaining))watches.push({...common,id:p.playerId+':starts:'+nextStarts,metric:'starts',current:p.starts,target:nextStarts,gap:startsGap,unit:'starts',qualification:'Requires starts in remaining regular-season matchups.'});
  if(max>0&&pointsGap<=max*Math.min(2,remaining))watches.push({...common,id:p.playerId+':points:'+nextPoints,metric:'points',current:total/100,target:nextPoints/100,gap:pointsGap/100,unit:'pts',qualification:'Within two weeks of observed recent scoring ceiling; conditional, not a prediction.'});
 }
 return watches.sort((a,b)=>a.playerId.localeCompare(b.playerId)||a.metric.localeCompare(b.metric));
}
