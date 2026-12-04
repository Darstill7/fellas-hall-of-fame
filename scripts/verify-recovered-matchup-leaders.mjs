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
 const events={high:[],low:[],topLoss:[],bottomWin:[]};
 for(const w of weeks){
  assert.equal(new Set(w.map(r=>r.manager)).size,w.length);
  const expected=db.prepare('SELECT count(*) AS n FROM identity WHERE year=?').get(w[0].year).n;
  // Historical ESPN identity coverage can differ from paired score coverage;
  // fail visibly rather than accepting an incomplete week as a full league.
  assert.equal(w.length,expected,w[0].year+':'+w[0].week+' team coverage');
  const scores=w.map(r=>r.p).sort((a,b)=>b-a);
  for(const r of w){if(r.p===scores[0])events.high.push(r);if(r.p===scores.at(-1))events.low.push(r);if(r.p>=scores[2]&&r.p<r.a)events.topLoss.push(r);if(r.p<=scores.at(-3)&&r.p>r.a)events.bottomWin.push(r)}
 }
 const counts=a=>group(a,r=>r.manager).map(g=>({manager:g[0].manager,value:g.length}));
 for(const [id,key] of [['weekly-highs-career','high'],['weekly-lows-career','low'],['top-three-scoring-losses','topLoss'],['bottom-three-scoring-wins','bottomWin']])check(id,counts(events[key]));
 check('loss-by-1-or-less',counts(rows.filter(r=>r.a>r.p&&r.a-r.p<=100)));
 for(const n of [3,5]){
  const marks=[];
  for(const g of group(rows,r=>r.year+':'+r.manager)){
   g.sort((a,b)=>a.week-b.week);
   for(let i=0;i+n<=g.length;i++){const w=g.slice(i,i+n);if(w.at(-1).week-w[0].week===n-1)marks.push({manager:w[0].manager,value:w.reduce((s,r)=>s+r.p,0)/100})}
  }
  check('scoring-window-'+n+'-max',marks);check('scoring-window-'+n+'-min',marks,true);
 }
 check('combined-matchup-points',rows.map(r=>({manager:r.manager,value:(r.p+r.a)/100})));
 console.log(JSON.stringify({status:'RESEARCH_ONLY',weeks:weeks.length,matchups:games.length,checks},null,2));
}finally{db.close()}
