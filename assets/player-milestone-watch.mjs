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
 const leaders={starts:Math.max(...career.players.map(p=>p.starts)),points:Math.max(...career.players.map(p=>Math.round(p.points*100)))};
 const holders={starts:career.players.filter(p=>p.starts===leaders.starts),points:career.players.filter(p=>Math.round(p.points*100)===leaders.points)};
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
  for(const metric of ['starts','points']){
   const current=metric==='starts'?p.starts:total,record=leaders[metric],gap=record-current;
   const ceiling=metric==='starts'?Math.min(2,remaining):max*Math.min(2,remaining);
   if(gap<0||ceiling<=0||gap+1>ceiling||holders[metric].some(h=>h.playerId===p.playerId))continue;
   const scale=metric==='starts'?1:100;
   watches.push({...common,id:p.playerId+':record:'+metric,metric,kind:'record-challenge',current:current/scale,target:record/scale,gap:gap/scale,breakGap:(gap+1)/scale,holders:holders[metric].map(h=>({playerId:h.playerId,name:h.name})),unit:metric==='starts'?'starts':'pts',qualification:'Observed regular-season career leader; conditional on remaining eligible starts, not an all-era record or prediction.'});
  }
 }
 return watches.sort((a,b)=>a.playerId.localeCompare(b.playerId)||a.metric.localeCompare(b.metric));
}
