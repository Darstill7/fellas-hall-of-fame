import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
try{
 const read=d=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(d).map(r=>JSON.parse(r.payload));
 const [meta]=read('managerMilestoneWatchCoverage'),rows=read('managerMilestoneWatch');
 const latest=db.prepare("SELECT year,week FROM matchup WHERE stage='regular' ORDER BY year DESC,week DESC LIMIT 1").get();
 assert.equal(meta.year,latest.year);assert.equal(meta.week,latest.week);assert.equal(rows.length,10);
 assert.equal(new Set(rows.map(r=>r.manager)).size,10);
 const stats=db.prepare(`WITH teams AS (
 SELECT year,week,home AS manager,home_score AS pf,away_score AS pa FROM matchup WHERE stage='regular'
 UNION ALL SELECT year,week,away AS manager,away_score AS pf,home_score AS pa FROM matchup WHERE stage='regular'
 ), normalized AS (SELECT *,CASE WHEN manager='Tom' THEN 'Thommy' ELSE manager END AS name FROM teams)
 SELECT name AS manager,count(*) AS games,sum(pf>pa) AS wins,sum(round(pf*100)) AS points
 FROM normalized GROUP BY name`).all();
 const active=db.prepare("SELECT home,away FROM matchup WHERE stage='regular' AND year=? AND week=?").all(meta.year,meta.week);
 const names=[...new Set(active.flatMap(g=>[g.home,g.away]).map(n=>n==='Tom'?'Thommy':n))].sort();
 assert.deepEqual(rows.map(r=>r.manager).sort(),names);
 for(const r of rows){
  const s=stats.find(x=>x.manager===r.manager);assert(s,r.manager);
  assert.equal(r.upcoming.length,3);
  for(const m of r.upcoming){
   const scale=m.id==='points'?100:1,step={wins:10,games:25,points:100000}[m.id];
   assert(step);const current=s[m.id],target=(Math.floor(current/step)+1)*step;
   assert.equal(m.value,current/scale,r.manager+' '+m.id);
   assert.equal(m.target,target/scale);
   assert.equal(m.remaining,(target-current)/scale);
  }
  for(const m of r.achieved){
   assert.equal(m.year,meta.year);assert.equal(m.week,meta.week);
   const g=db.prepare('SELECT * FROM matchup WHERE id=?').get(m.matchupId);assert(g);
   const h=(g.home==='Tom'?'Thommy':g.home)===r.manager;
   const scale=m.id==='points'?100:1,inc=m.id==='games'?1:m.id==='wins'?Number(h?g.home_score>g.away_score:g.away_score>g.home_score):Math.round((h?g.home_score:g.away_score)*100);
   assert((s[m.id]-inc)/scale<m.target&&m.target<=s[m.id]/scale);
  }
  for(const c of r.chase){
   assert(c.toTie>=0);assert(c.toBreak>c.toTie);assert(c.holders.length);
   if(c.id==='most-wins'||c.id==='most-games'||c.id==='career-points'){
    const field={'most-wins':'wins','most-games':'games','career-points':'points'}[c.id],scale=field==='points'?100:1,record=Math.max(...stats.map(x=>x[field]));
    assert.equal(c.record,record/scale);assert.equal(c.toTie,(record-s[field])/scale);
    assert.deepEqual([...c.holders].sort(),stats.filter(x=>x[field]===record).map(x=>x.manager).sort());
   }
  }
 }
 console.log(JSON.stringify({status:'PASS',year:meta.year,week:meta.week,managers:rows.length,milestones:rows.reduce((n,r)=>n+r.upcoming.length,0),achieved:rows.flatMap(r=>r.achieved.map(m=>({manager:r.manager,...m}))),chases:rows.flatMap(r=>r.chase.map(m=>({manager:r.manager,...m})))}));
}finally{db.close()}
