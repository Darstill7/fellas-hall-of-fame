// Independent positional rank-one verification from SQLite fact rows.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
try{
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(({payload})=>{const c=JSON.parse(payload);return [c.id,c]}));
 const games=db.prepare("SELECT payload FROM matchup WHERE json_extract(payload,'$.stage')='regular'").all().map(r=>JSON.parse(r.payload));
 const lineups=db.prepare(`
 WITH receipt AS (
 SELECT s.year,s.week,s.roster,CASE WHEN i.manager='Tom' THEN 'Thommy' ELSE i.manager END AS manager,
 s.player_id, json_extract(s.payload,'$.position') AS position,CAST(round(s.points*100) AS INTEGER) AS points
 FROM starter s JOIN identity i USING(year,roster)
 ), eligible AS (
 SELECT year,week,roster,manager,sum(points) AS total
 FROM receipt GROUP BY year,week,roster,manager
 HAVING count(*)=9 AND count(DISTINCT player_id)=9
 AND sum(position='QB')=1 AND sum(position='DEF')=1
 AND sum(position='RB')>=2 AND sum(position='WR')>=2 AND sum(position='TE')>=1
 AND sum(position IN ('QB','RB','WR','TE','DEF'))=9
 )
 SELECT r.*,e.total FROM receipt r JOIN eligible e USING(year,week,roster,manager)
 ORDER BY r.year,r.week,r.roster,r.player_id
 `).all();
 const key=(y,w,m)=>[y,w,m].join(':');
 const official=new Map(),opponents=new Map(),seasonExpected=new Map(),weekExpected=new Map();
 for(const g of games)for(const [m,pts,o] of [[g.home,g.homeScore,g.away],[g.away,g.awayScore,g.home]]){
  const k=key(g.year,g.week,norm(m));assert(!official.has(k));official.set(k,Math.round(pts*100));opponents.set(k,key(g.year,g.week,norm(o)));
  const sk=g.year+':'+norm(m),wk=g.year+':'+g.week;seasonExpected.set(sk,(seasonExpected.get(sk)??0)+1);weekExpected.set(wk,(weekExpected.get(wk)??0)+1);
 }
 const completeYears=new Set(db.prepare("SELECT DISTINCT json_extract(payload,'$.year') AS year FROM championship_matchup").all().map(r=>r.year));
 const accepted=new Map();
 for(const r of lineups){const k=key(r.year,r.week,r.manager);if(official.get(k)!==r.total)continue;if(!accepted.has(k))accepted.set(k,{key:k,manager:r.manager,year:r.year,week:r.week,total:r.total,players:[],scores:{QB:0,RB:0,WR:0,TE:0,DEF:0}});const t=accepted.get(k);t.players.push(r);t.scores[r.position]+=r.points;}
 const rows=[...accepted.values()];
 const group=(a,fn)=>{const m=new Map();for(const r of a){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
 const bySeason=group(rows,r=>r.year+':'+r.manager),byWeek=group(rows,r=>r.year+':'+r.week),byCareer=group(rows,r=>r.manager);
 const completeSeasons=[...bySeason].filter(([k,a])=>completeYears.has(a[0].year)&&a.length>=13&&a.length===seasonExpected.get(k));
 const fullWeeks=[...byWeek].filter(([k,a])=>a.length===10&&weekExpected.get(k)===10);
 const checks=[];
 function verify(id,observed){
  const c=candidates.get(id);assert(c,id);assert.equal(observed.length,c.entries,id+' population');
  const best=Math[c.direction==='low'?'min':'max'](...observed.map(r=>r.value));
  const holderKey=r=>JSON.stringify([norm(r.manager),r.year??null,r.week??null,r.playerId??null,r.value]);
  const actual=observed.filter(r=>r.value===best).map(holderKey).sort();
  const expected=c.holders.map(holderKey).sort();
  assert.deepEqual(actual,expected,id+' rank-one evidence');
  checks.push({id,entries:observed.length,value:best,holders:[...new Set(observed.filter(r=>r.value===best).map(r=>r.manager))].sort()});
 }
 for(const p of ['QB','RB','WR','TE','DEF']){
  const prefix=p.toLowerCase()+'-',mark=(r,value)=>({manager:r.manager,year:r.year,week:r.week,value});
  const individual=rows.flatMap(t=>t.players.filter(r=>r.position===p).map(r=>({...mark(t,r.points/100),playerId:r.player_id})));
  const positional=rows.map(t=>mark(t,t.scores[p]/100));
  const season=completeSeasons.map(([,a])=>({manager:a[0].manager,year:a[0].year,total:a.reduce((n,t)=>n+t.scores[p],0),weeks:a.length}));
  const career=[...byCareer].map(([manager,a])=>({manager,total:a.reduce((n,t)=>n+t.scores[p],0),weeks:a.length}));
  for(const suffix of ['max','min']){
   verify(prefix+'individual-starter-'+suffix,individual);
   verify(prefix+'position-group-'+suffix,positional);
   verify(prefix+'completed-season-total-'+suffix,season.map(r=>({manager:r.manager,year:r.year,value:r.total/100})));
   verify(prefix+'completed-season-average-'+suffix,season.map(r=>({manager:r.manager,year:r.year,value:Math.round(r.total/r.weeks)/100})));
   verify(prefix+'observed-career-average-'+suffix,career.filter(r=>r.weeks>=50).map(r=>({manager:r.manager,value:Math.round(r.total/r.weeks)/100})));
  }
  verify(prefix+'observed-career-total-max',career.map(r=>({manager:r.manager,value:r.total/100})));
  const eligible=new Map(),careerTitles=new Map();
  for(const [,a] of fullWeeks){
   const best=Math.max(...a.map(t=>t.scores[p]));
   for(const t of a){const k=t.year+':'+t.manager;if(!eligible.has(k))eligible.set(k,{year:t.year,manager:t.manager,weeks:[]});if(!careerTitles.has(t.manager))careerTitles.set(t.manager,0);if(t.scores[p]===best){eligible.get(k).weeks.push(t.week);careerTitles.set(t.manager,careerTitles.get(t.manager)+1)}}
  }
  const titles=[...eligible.values()];
  verify(prefix+'weekly-scoring-titles-max',[...careerTitles].map(([manager,value])=>({manager,value})));
  verify(prefix+'consecutive-weekly-titles-max',titles.map(t=>{const w=t.weeks.sort((a,b)=>a-b);let run=0,best=0,last=-1;for(const week of w){run=week===last+1?run+1:1;last=week;best=Math.max(best,run)}return {manager:t.manager,year:t.year,value:best}}));
  const completeTitleYears=new Set([...completeYears].filter(y=>[...weekExpected].filter(([k])=>k.startsWith(y+':')).every(([k,n])=>n===10&&byWeek.get(k)?.length===10)));
  verify(prefix+'season-weekly-titles-max',titles.filter(t=>completeTitleYears.has(t.year)).map(t=>({manager:t.manager,year:t.year,value:t.weeks.length})));
  verify(prefix+'largest-team-scoring-share-max',rows.filter(t=>t.total>0).map(t=>mark(t,Math.round(t.scores[p]/t.total*10000)/100)));
  const pairs=rows.filter(t=>accepted.has(opponents.get(t.key))).map(t=>[t,accepted.get(opponents.get(t.key))]);
  verify(prefix+'highest-position-score-in-loss-max',pairs.filter(([t,o])=>official.get(t.key)<official.get(o.key)).map(([t])=>mark(t,t.scores[p]/100)));
  verify(prefix+'largest-head-to-head-position-edge-max',pairs.map(([t,o])=>mark(t,(t.scores[p]-o.scores[p])/100)));
 }
 assert.equal(checks.length,85);
 console.log('POSITIONAL AUDIT '+JSON.stringify({status:'PASS',categories:checks.length,acceptedLineups:rows.length,completeManagerSeasons:completeSeasons.length,completeWeeks:fullWeeks.length,years:[...new Set(rows.map(r=>r.year))].sort(),checks}));
}finally{db.close()}
