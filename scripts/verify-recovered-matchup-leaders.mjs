// Independent rank-one audit against SQLite, never publishes records.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]};
try{
 const games=db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all();
 const rows=games.flatMap(g=>[[g.home,g.away,g.home_score,g.away_score],[g.away,g.home,g.away_score,g.home_score]].map(([manager,opponent,p,a])=>({manager:norm(manager),opponent:norm(opponent),year:g.year,week:g.week,p:Math.round(p*100),a:Math.round(a*100)})));
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(r=>{const c=JSON.parse(r.payload);return [c.id,c]}));
 const checks=[];
 function check(id,marks,low=false){
  assert(marks.length,id+' no observations');const best=(low?Math.min:Math.max)(...marks.map(r=>r.value));
  const expected=[...new Set(marks.filter(r=>r.value===best).map(r=>r.manager))].sort();
  const c=candidates.get(id);assert(c,id);assert.equal(c.holders[0].value,best,id+' mark');
  assert.deepEqual([...new Set(c.holders.map(r=>norm(r.manager)))].sort(),expected,id+' holders');
  checks.push({id,value:best,holders:expected});
 }
 const weeks=group(rows,r=>r.year+':'+r.week);
 const events={high:[],low:[],second:[],topLoss:[],bottomWin:[]};
 const completed=new Set(db.prepare('SELECT DISTINCT m.year FROM championship_matchup c JOIN matchup m ON m.id=c.matchup_id WHERE c.round=?').all('final').map(r=>r.year));
 for(const w of weeks){
  assert.equal(new Set(w.map(r=>r.manager)).size,w.length);
  const expected=db.prepare('SELECT count(*) AS n FROM identity WHERE year=?').get(w[0].year).n;
  // Historical ESPN identity coverage can differ from paired score coverage;
  // fail visibly rather than accepting an incomplete week as a full league.
  assert.equal(w.length,expected,w[0].year+':'+w[0].week+' team coverage');
  const scores=w.map(r=>r.p).sort((a,b)=>b-a);
  for(const r of w){if(r.p===scores[0])events.high.push(r);if(r.p===scores.at(-1))events.low.push(r);if(scores[1]<scores[0]&&r.p===scores[1])events.second.push(r);if(r.p>=scores[2]&&r.p<r.a)events.topLoss.push(r);if(r.p<=scores.at(-3)&&r.p>r.a)events.bottomWin.push(r)}
 }
 const counts=(a,key=r=>r.manager)=>group(a,key).map(g=>({manager:g[0].manager,value:g.length}));
 for(const [id,key] of [['weekly-highs-career','high'],['weekly-lows-career','low'],['top-three-scoring-losses','topLoss'],['bottom-three-scoring-wins','bottomWin']])check(id,counts(events[key]));
 check('weekly-seconds-career',counts(events.second));
 for(const k of ['high','low']){
  check('weekly-'+k+'s-season',counts(events[k].filter(r=>completed.has(r.year)),r=>r.manager+':'+r.year));
  const runs=[];
  for(const g of group(events[k],r=>r.manager+':'+r.year)){
   let length=0,prev=-1;
   for(const r of g.sort((a,b)=>a.week-b.week)){length=r.week===prev+1?length+1:1;prev=r.week;runs.push({manager:r.manager,value:length})}
  }
  check('weekly-'+k+'-streak',runs);
 }
 const losses=rows.filter(r=>r.a>r.p);
 for(const t of [100,110,125,130,140,150])check('loss-over-'+t,counts(losses.filter(r=>r.p>t*100)));
 for(const p of [1,3,5,10])check('loss-by-'+p+'-or-less',counts(losses.filter(r=>r.a-r.p<=p*100)));
 for(const t of [100,110,125,130,140])check('loss-over-'+t+'-within-5',counts(losses.filter(r=>r.p>t*100&&r.a-r.p<=500)));
 for(const t of [110,125])check('season-loss-over-'+t,counts(losses.filter(r=>completed.has(r.year)&&r.p>t*100),r=>r.manager+':'+r.year));
 for(const t of [100,110,125,140,150])check('rivalry-loss-over-'+t,counts(losses.filter(r=>r.p>t*100),r=>r.manager+':'+r.opponent));
 const streaks=[];
 for(const g of group(rows,r=>r.manager+':'+r.opponent)){
  let n=0;for(const r of g.sort((a,b)=>a.year-b.year||a.week-b.week)){n=r.p>r.a?n+1:0;streaks.push({manager:r.manager,value:n})}
 }
 check('rivalry-consecutive-meeting-wins',streaks);
 for(const n of [3,5]){
  const marks=[];
  for(const g of group(rows,r=>r.year+':'+r.manager)){
   g.sort((a,b)=>a.week-b.week);
   for(let i=0;i+n<=g.length;i++){const w=g.slice(i,i+n);if(w.at(-1).week-w[0].week===n-1)marks.push({manager:w[0].manager,value:w.reduce((s,r)=>s+r.p,0)/100})}
  }
  check('scoring-window-'+n+'-max',marks);check('scoring-window-'+n+'-min',marks,true);
 }
 check('combined-matchup-points',rows.map(r=>({manager:r.manager,value:(r.p+r.a)/100})));
 assert.equal(checks.length,37);assert.equal(new Set(checks.map(r=>r.id)).size,37);
 console.log(JSON.stringify({status:'RESEARCH_ONLY',weeks:weeks.length,matchups:games.length,checks},null,2));
}finally{db.close()}
