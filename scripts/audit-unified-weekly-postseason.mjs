// Independent central-ledger audit of weekly and postseason ownership.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildWeeklySpecialistCollections} from '../assets/weekly-specialist-records.mjs';
const read=n=>JSON.parse(fs.readFileSync('data/'+n,'utf8'));
const norm=n=>n==='Tom'?'Thommy':n;
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]};
const checks=[];
function check(id,rows,metric,actual,low=false){
 assert(rows.length,id);
 const value=Math[low?'min':'max'](...rows.map(metric));
 const expected=[...new Set(rows.filter(r=>Math.abs(metric(r)-value)<1e-10).map(r=>norm(r.manager)))].sort();
 const holders=[...new Set(actual.map(norm))].sort();
 checks.push({id,value,expected,holders,match:JSON.stringify(expected)===JSON.stringify(holders)});
}
try{
 const bracket=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const years=new Set(bracket.filter(g=>g.round==='final').map(g=>g.year));
 const regular=db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all();
 const scores=regular.filter(g=>years.has(g.year)).flatMap(g=>[{manager:g.home,year:g.year,week:g.week,p:Math.round(g.home_score*100),a:Math.round(g.away_score*100)},{manager:g.away,year:g.year,week:g.week,p:Math.round(g.away_score*100),a:Math.round(g.home_score*100)}]);
 const events=group(scores,r=>r.year+':'+r.week).flatMap(w=>{
 const n=w[0].year===2016?8:10;assert.equal(w.length,n);assert.equal(new Set(w.map(r=>norm(r.manager))).size,n);
 return w.map(r=>({...r,rank:1+w.filter(x=>x.p>r.p).length,above:r.p*n>w.reduce((s,x)=>s+x.p,0),surplus:(r.p>r.a?1:r.p===r.a?.5:0)-(w.filter(x=>x.p<r.p).length+(w.filter(x=>x.p===r.p).length-1)/2)/(n-1)}));
 });
 const season=group(events,r=>r.year+':'+norm(r.manager)).map(g=>{
 const top=g.filter(r=>r.rank<=3).sort((a,b)=>a.week-b.week);let run=0,best=0,last=-2;for(const r of top){run=r.week===last+1?run+1:1;last=r.week;best=Math.max(best,run)}
 return {manager:g[0].manager,year:g[0].year,top:top.length,streak:best,above:g.filter(r=>r.above).length,close:g.filter(r=>r.a>r.p&&r.a-r.p<=300).length,surplus:g.reduce((s,r)=>s+r.surplus,0)};
 });
 const career=group(events,r=>norm(r.manager)).map(g=>({manager:g[0].manager,top:g.filter(r=>r.rank<=3).length,secondLoss:g.filter(r=>r.rank===2&&r.a>r.p).length}));
 const weekly=buildWeeklySpecialistCollections(read('fellas-central-matchups-v1.json')).families.flatMap(f=>f.items);
 for(const [label,rows,metric,low] of [
 ['Most career top-three weekly scores',career,r=>r.top],['Most top-three weeks in one season',season,r=>r.top],['Longest top-three weekly scoring streak',season,r=>r.streak],['Most weeks above league average in one season',season,r=>r.above],['Most second-highest scores in losses',career,r=>r.secondLoss],['Most narrow defeats in a season',season,r=>r.close],['Largest schedule advantage',season,r=>r.surplus],['Largest schedule disadvantage',season,r=>r.surplus,true]
 ])check(label,rows,metric,weekly.find(i=>i[0]===label)[2].filter(r=>r.rank===1).map(r=>r.manager),low);
 const post=read('postseason_records_verified_v1.json');
 const bySeason=group(bracket,g=>g.year);
 const appearances=bySeason.flatMap(g=>[...new Set(g.flatMap(x=>[norm(x.home),norm(x.away)]))].map(manager=>({manager,year:g[0].year})));
 const counts=rows=>group(rows,r=>r.manager).map(g=>({manager:g[0].manager,count:g.length}));
 const final=bracket.filter(g=>g.round==='final'),semi=bracket.filter(g=>g.round==='semifinal');
 const participants=g=>[norm(g.home),norm(g.away)].map(manager=>({manager,year:g.year}));
 const topSeeds=bySeason.flatMap(g=>[...new Set(g.flatMap(x=>[...(x.homeSeed===1?[norm(x.home)]:[]),...(x.awaySeed===1?[norm(x.away)]:[])]))].map(manager=>({manager,year:g[0].year})));
 const byes=bySeason.flatMap(g=>{const opening=g.filter(x=>x.round==='opening');if(!opening.length)return [];const opened=new Set(opening.flatMap(x=>[norm(x.home),norm(x.away)]));return [...new Set(g.filter(x=>x.round==='semifinal').flatMap(x=>[norm(x.home),norm(x.away)]))].filter(manager=>!opened.has(manager)).map(manager=>({manager,year:g[0].year}))});
 const streaks=group(appearances,r=>r.manager).map(g=>{let best=0,run=0,last=0;for(const r of g.sort((a,b)=>a.year-b.year)){run=r.year===last+1?run+1:1;best=Math.max(best,run);last=r.year}return {manager:g[0].manager,count:best}});
 for(const [key,rows] of [['playoffBerths',counts(appearances)],['finals',counts(final.flatMap(participants))],['championships',counts(final.map(g=>({manager:norm(g.winner)})))],['semifinals',counts(semi.flatMap(participants))],['topSeeds',counts(topSeeds)],['berthStreak',streaks]])check(key,rows,r=>r.count,post.leaders[key].filter(r=>r.count===Math.max(...post.leaders[key].map(x=>x.count))).map(r=>r.manager));
 // Bye evidence in seasons without opening rounds is not inferred; use verified bracket receipts.
 const receipts=[...read('verified_espn_playoff_brackets_2016_2019.json').seasons,...read('verified_sleeper_playoff_brackets_2020_2025.json').seasons];
 const verifiedByes=receipts.flatMap(g=>g.byes.map(manager=>({manager:norm(manager)})));
 check('byes',counts(verifiedByes),r=>r.count,post.leaders.byes.filter(r=>r.count===Math.max(...post.leaders.byes.map(x=>x.count))).map(r=>r.manager));
 const eligible=db.prepare("SELECT * FROM matchup WHERE stage!='regular'").all().filter(g=>years.has(g.year)).filter(g=>{const p=JSON.parse(g.payload);return !p.twoWeekAggregate&&!p.cumulativeScoring&&p.scoreAggregation!=='running_three_week_consolation_total'&&g.home!==g.away});
 const marks=eligible.flatMap(g=>[{manager:g.home,p:Math.round(g.home_score*100)},{manager:g.away,p:Math.round(g.away_score*100)}]);
 const wins=eligible.filter(g=>g.home_score!==g.away_score).map(g=>({manager:g.home_score>g.away_score?g.home:g.away,margin:Math.abs(Math.round(g.home_score*100)-Math.round(g.away_score*100))}));
 for(const [key,rows,metric,field,owner,low] of [['highestSingleWeek',marks,r=>r.p,'points','manager'],['lowestSingleWeek',marks,r=>r.p,'points','manager',true],['biggestWins',wins,r=>r.margin,'margin','winner'],['closestGames',wins,r=>r.margin,'margin','winner',true]]){
 const population=post.records[key].filter(r=>key!=='closestGames'||r.margin>0);
 const best=Math[low?'min':'max'](...population.map(r=>r[field]));
 check(key,rows,metric,population.filter(r=>r[field]===best).map(r=>r[owner]),low);
 }
 assert.equal(checks.length,19);
 console.log('WEEKLY POSTSEASON AUDIT '+JSON.stringify({checked:checks.length,matched:checks.filter(c=>c.match).length,mismatches:checks.filter(c=>!c.match),checks}));
 assert.deepEqual(checks.filter(c=>!c.match),[],'Independent ownership audit discrepancies must block publication');
}finally{db.close()}
