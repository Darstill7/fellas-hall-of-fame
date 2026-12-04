import assert from 'node:assert/strict';
const norm=n=>n==='Tom'?'Thommy':n;
const group=(a,key)=>{const m=new Map();for(const r of a){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
export function buildRecoveredWeeklyRecords(games,completedYears){
 const regular=games.filter(g=>g.stage==='regular').sort((a,b)=>a.year-b.year||a.week-b.week||a.id.localeCompare(b.id));
 const rows=regular.flatMap(g=>[[g.home,g.away,g.homeScore,g.awayScore],[g.away,g.home,g.awayScore,g.homeScore]].map(([manager,opponent,score,against])=>({manager:norm(manager),opponent:norm(opponent),year:g.year,week:g.week,matchupId:g.id,score:Math.round(score*100),against:Math.round(against*100)})));
 const categories=[];
 const add=(id,title,rankings,unit='games')=>{
  rankings.sort((a,b)=>b.value-a.value||a.manager.localeCompare(b.manager)||(a.year??0)-(b.year??0)||(a.week??0)-(b.week??0)||String(a.opponent??'').localeCompare(String(b.opponent??'')));
  let prior,rank;rankings.forEach((r,i)=>{if(i===0||r.value!==prior)rank=i+1;prior=r.value;r.rank=rank});
  const scope=id.includes('-season')||id.startsWith('season-')?'Completed regular seasons only; raw scores across scoring eras.':id.includes('rivalry')?'Recorded regular-season meetings against the same opponent; cross-season meetings allowed.':id.endsWith('-streak')?'Consecutive regular-season weeks within one season; incomplete league scoring weeks excluded.':id.startsWith('weekly-')||id.includes('three-scoring')?'Complete regular-season league scoring weeks; tied scores share competition ranks; raw scores across scoring eras.':'Recorded regular-season matchups; raw scores across scoring eras.';
  categories.push({id,title,direction:'high',unit,scope,status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 };
 const counts=(id,title,events,scope='career',unit='games')=>add(id,title,[...group(events,r=>JSON.stringify([r.manager,scope==='season'?r.year:null,scope==='rival'?r.opponent:null])).values()].map(a=>({manager:a[0].manager,...(scope==='season'?{year:a[0].year}:{}),...(scope==='rival'?{opponent:a[0].opponent}:{}),value:a.length,evidence:a})),unit);

 const weekly={high:[],low:[],second:[],top3Loss:[],bottom3Win:[]};
 for(const a of group(rows,r=>r.year+'|'+r.week).values()){
  const n=a[0].year===2016?8:10;
  assert.equal(new Set(a.map(r=>r.manager)).size,a.length);
  if(a.length!==n)continue;
  const s=[...a].sort((x,y)=>y.score-x.score||x.manager.localeCompare(y.manager));
  for(const r of s){if(r.score===s[0].score)weekly.high.push(r);if(r.score===s.at(-1).score)weekly.low.push(r);if(s[1].score<s[0].score&&r.score===s[1].score)weekly.second.push(r);if(r.score>=s[2].score&&r.score<r.against)weekly.top3Loss.push(r);if(r.score<=s.at(-3).score&&r.score>r.against)weekly.bottom3Win.push(r);}
 }
 for(const [id,title,k] of [['weekly-highs-career','Most weekly highest scores','high'],['weekly-lows-career','Most weekly lowest scores','low'],['weekly-seconds-career','Most weekly second-highest scores','second'],['top-three-scoring-losses','Most top-three weekly scores in a loss','top3Loss'],['bottom-three-scoring-wins','Most bottom-three weekly scores in a win','bottom3Win']])counts(id,title,weekly[k],'career','weeks');
 for(const k of ['high','low']){
  counts('weekly-'+k+'s-season','Most weekly '+k+' scores in completed season',weekly[k].filter(r=>completedYears.has(r.year)),'season','weeks');
  const runs=[];for(const a of group(weekly[k],r=>r.manager+'|'+r.year).values()){
   let run=[];for(const r of a){if(run.length&&r.week!==run.at(-1).week+1){runs.push(run);run=[]}run.push(r)}if(run.length)runs.push(run);
  }
  add('weekly-'+k+'-streak','Longest consecutive weekly '+k+' score streak',runs.map(a=>({manager:a[0].manager,year:a[0].year,week:a[0].week,value:a.length,evidence:a})),'weeks');
 }
 const rivalry=[];for(const a of group(regular,g=>[norm(g.home),norm(g.away)].sort().join('|')).values()){
  let run=[],prior=null;const flush=()=>{if(run.length)rivalry.push({manager:prior,opponent:norm(run[0].home)===prior?norm(run[0].away):norm(run[0].home),year:run[0].year,week:run[0].week,value:run.length,evidence:run});run=[]};
  for(const g of a){const winner=g.homeScore===g.awayScore?null:norm(g.homeScore>g.awayScore?g.home:g.away);if(winner!==prior||!winner)flush();prior=winner;if(winner)run.push(g)}flush();
 }
 add('rivalry-consecutive-meeting-wins','Most consecutive wins against one rival',rivalry,'meetings');
 // Both participants share ownership; matchup ID prevents double-counting the event.
 add('combined-matchup-points','Most combined points in a regular-season game',regular.flatMap(g=>[g.home,g.away].map(manager=>({manager:norm(manager),opponent:norm(manager===g.home?g.away:g.home),year:g.year,week:g.week,value:(Math.round(g.homeScore*100)+Math.round(g.awayScore*100))/100,evidence:g}))),'pts');
 const losses=rows.filter(r=>r.score<r.against);
 for(const t of [100,110,125,130,140,150])counts('loss-over-'+t,'Losses scoring strictly over '+t,losses.filter(r=>r.score>t*100));
 for(const p of [1,3,5,10])counts('loss-by-'+p+'-or-less','Losses by '+p+' points or fewer',losses.filter(r=>r.against-r.score<=p*100));
 for(const t of [100,110,125,130,140])counts('loss-over-'+t+'-within-5','Losses scoring over '+t+' by five or fewer',losses.filter(r=>r.score>t*100&&r.against-r.score<=500));
 for(const t of [110,125])counts('season-loss-over-'+t,'Most losses scoring over '+t+' in completed season',losses.filter(r=>completedYears.has(r.year)&&r.score>t*100),'season');
 for(const t of [100,110,125,140,150])counts('rivalry-loss-over-'+t,'Most losses scoring over '+t+' against one rival',losses.filter(r=>r.score>t*100),'rival');
 const stretches=[];
 for(const a of group(rows,r=>r.year+'|'+r.manager).values()){
  const ordered=[...a].sort((x,y)=>x.week-y.week);
  for(const length of [3,5])for(let i=0;i+length<=ordered.length;i++){
   const w=ordered.slice(i,i+length);if(w.at(-1).week-w[0].week!==length-1)continue;
   stretches.push({manager:w[0].manager,year:w[0].year,week:w[0].week,length,value:w.reduce((n,r)=>n+r.score,0)/100,evidence:w});
  }
 }
 for(const length of [3,5])for(const direction of ['high','low']){
  const rankings=stretches.filter(r=>r.length===length).map(r=>({...r})).sort((a,b)=>(direction==='high'?-1:1)*(a.value-b.value)||a.manager.localeCompare(b.manager)||a.year-b.year||a.week-b.week);
  let prev,rank;rankings.forEach((r,i)=>{if(i===0||r.value!==prev)rank=i+1;prev=r.value;r.rank=rank});
  categories.push({id:'scoring-window-'+length+'-'+(direction==='high'?'max':'min'),title:(direction==='high'?'Highest':'Lowest')+' '+length+'-week scoring stretch',direction,unit:'pts',scope:'Consecutive regular-season weeks within one season',status:'candidate-not-published',entries:rankings.length,holders:rankings.filter(r=>r.rank===1),rankings});
 }
 assert.equal(categories.length,37);return categories;
}
