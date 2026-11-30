// One display mapping for canonical statistical awards; do not promote research candidates.
export function awardCards(s){
 const points=n=>(n/100).toFixed(2);
 const rows=[{label:'League Champion',recipient:s.champion??'Not yet crowned',detail:s.champion?'Verified championship':'Season in progress'}];
 const a=s.awards;
 const add=(label,key,who,detail)=>{const r=a[key];if(!r?.holders?.length)throw Error('Missing statistical award '+key);rows.push({label,recipient:r.holders.map(who).join(' / '),detail:detail(r),status:s.status==='complete'?'documented':'in_progress',cutoff:'Week '+s.throughWeek})};
 const manager=r=>r.manager, matchup=r=>r.home+' vs '+r.away, record=r=>r.w+'–'+r.l+(r.t?'–'+r.t:'');
 add('Regular-Season Crown','bestRecord',manager,r=>[...new Set(r.holders.map(record))].join(' / ')+' · '+(r.value*100).toFixed(1)+'% · record co-leaders, not official seeds');
 add('Scoring Champion','pointsKing',manager,r=>points(r.value)+' regular-season points');
 add('Most Points Against','pointsAgainstLeader',manager,r=>points(r.value)+' points conceded');
 const weeks=r=>r.holders.map(x=>x.manager+' W'+x.week+' vs '+x.opponent).join('; ');
 add('Single-Week Explosion','highestWeek',manager,r=>points(r.value)+' points · '+weeks(r));
 add('The Basement · regular season','lowestWeek',manager,r=>points(r.value)+' points · '+weeks(r));
 add('Biggest Blowout','biggestBlowout',r=>r.winner,r=>points(r.value)+' point margin · '+r.holders.map(x=>'W'+x.week+' '+matchup(x)).join('; '));
 add('Closest Finish','closestFinish',matchup,r=>points(r.value)+' point margin · '+r.holders.map(x=>'W'+x.week).join(', '));
 add('Closest Victory','closestVictory',r=>r.winner,r=>points(r.value)+' point margin · '+r.holders.map(x=>'W'+x.week+' '+matchup(x)).join('; '));
 rows[0].status=s.champion?'documented':'pending';
 return rows;
}
export function careerStatisticalTally(seasons){
 const by=new Map(),ensure=name=>{if(!by.has(name))by.set(name,{manager:name,championships:0,regularSeason:0,scoring:0,total:0});return by.get(name)};
 for(const s of seasons.filter(s=>s.status==='complete')){
  if(s.champion)ensure(s.champion).championships++;
  for(const [key,field] of [['bestRecord','regularSeason'],['pointsKing','scoring']])for(const r of s.awards[key].holders)ensure(r.manager)[field]++;
 }
 return [...by.values()].map(r=>({...r,total:r.championships+r.regularSeason+r.scoring})).sort((a,b)=>b.total-a.total||a.manager.localeCompare(b.manager));
}
export function allTimeAwardCards(seasons){
 const spec=[['Highest Archived Regular-Season Score','highestWeek',false],['Lowest Archived Regular-Season Score','lowestWeek',true],['Largest Victory','biggestBlowout',false],['Closest Game','closestFinish',true]];
 return spec.map(([label,key,min])=>{const value=(min?Math.min:Math.max)(...seasons.map(s=>s.awards[key].value));const rows=seasons.flatMap(s=>s.awards[key].value===value?s.awards[key].holders.map(r=>({...r,year:s.year})):[]);return {label,recipient:rows.map(r=>r.manager??(key==='biggestBlowout'?r.winner:r.home+' vs '+r.away)).join(' / '),detail:(value/100).toFixed(2)+' points · '+rows.map(r=>r.year+' W'+r.week).join('; ')}});
}
