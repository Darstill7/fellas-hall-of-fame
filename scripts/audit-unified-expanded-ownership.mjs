// Independent rank-one reconstruction from central matchup facts and verified final placements.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const read=n=>JSON.parse(fs.readFileSync('data/'+n,'utf8'));
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const group=(rs,k)=>{const m=new Map();for(const r of rs){const key=k(r);if(!m.has(key))m.set(key,[]);m.get(key).push(r)}return [...m.values()]};
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const sum=(rs,k)=>rs.reduce((s,r)=>s+k(r),0);
const count=(rs,f)=>rs.filter(f).length;
try{
 const archive=read('expanded_records_verified_v1.json'),placements=read('fellas_final_placements_2016_2025_verified.json');
 const games=db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all();
 const rows=games.flatMap(g=>[[g.home,g.away,g.home_score,g.away_score],[g.away,g.home,g.away_score,g.home_score]].map(([m,o,p,a])=>({manager:norm(m),opponent:norm(o),year:g.year,week:g.week,p:Math.round(p*100),a:Math.round(a*100)})));
 const career=group(rows,r=>r.manager),seasons=group(rows,r=>r.manager+':'+r.year).filter(g=>g.length>=12&&placements.seasons.some(s=>s.year===g[0].year)),rivals=group(rows,r=>r.manager+':'+r.opponent);
 const checks=[];
 function check(id,marks){
 const c=archive.categories.find(c=>c.key===id);assert(c,id);assert(marks.length,id);
 const low=c.direction==='low';const best=Math[low?'min':'max'](...marks.map(r=>r.value));
 const expected=[...new Set(marks.filter(r=>r.value===best).map(r=>norm(r.manager)))].sort();
 const holders=[...new Set(c.leaders.filter(r=>r.rank===1).map(r=>norm(r.manager)))].sort();
 checks.push({id,value:best,published:c.leaders[0].value,expected,holders,match:best===c.leaders[0].value&&JSON.stringify(expected)===JSON.stringify(holders)});
 }
 const marks=(rs,f)=>rs.map(r=>({manager:r.manager,value:round(f(r))}));
 const grouped=(gs,f,min=0)=>gs.filter(g=>g.length>=min).map(g=>({manager:g[0].manager,value:round(f(g))}));
 const w=r=>r.p>r.a,l=r=>r.p<r.a,t=r=>r.p===r.a;
 for(const [id,rs,f] of [['highest-score',rows,r=>r.p/100],['lowest-score',rows,r=>r.p/100],['highest-score-loss',rows.filter(l),r=>r.p/100],['lowest-score-win',rows.filter(w),r=>r.p/100],['biggest-win',rows.filter(w),r=>(r.p-r.a)/100],['narrowest-win',rows.filter(w),r=>(r.p-r.a)/100],['biggest-defeat',rows.filter(l),r=>(r.a-r.p)/100],['narrowest-defeat',rows.filter(l),r=>(r.a-r.p)/100],['giant-slayer-win',rows.filter(w),r=>r.a/100]])check(id,marks(rs,f));
 for(const [id,f,min] of [
 ['most-wins',g=>count(g,w)],['most-games',g=>g.length],['win-rate',g=>100*(count(g,w)+count(g,t)/2)/g.length,60],['career-points',g=>sum(g,r=>r.p)/100],['career-ppg',g=>sum(g,r=>r.p)/100/g.length,60],['points-against',g=>sum(g,r=>r.a)/100],
 ...[['hundred-club',100],['one-twenty-club',120],['one-forty-club',140],['one-sixty-club',160]].map(([id,n])=>[id,g=>count(g,r=>r.p>=n*100)]),
 ['wins-vs-130',g=>count(g,r=>w(r)&&r.a>=13000)],['wins-below-100',g=>count(g,r=>w(r)&&r.p<10000)],['high-score-losses',g=>count(g,r=>l(r)&&r.p>=12000)],['nailbiters',g=>count(g,r=>w(r)&&r.p-r.a<=300)],['one-score-drama',g=>count(g,r=>Math.abs(r.p-r.a)<=300)],['thirty-plus-wins',g=>count(g,r=>r.p-r.a>=3000)]
 ])check(id,grouped(career,f,min));
 for(const [id,predicate] of [['winning-streak',w],['scoring-streak-100',r=>r.p>=10000],['scoring-streak-120',r=>r.p>=12000]])check(id,grouped(career,g=>{const sorted=[...g].sort((a,b)=>a.year-b.year||a.week-b.week);return Math.max(...sorted.map((_,i)=>{let j=i;while(j>=0&&predicate(sorted[j]))j--;return i-j}))}));
 for(const [id,f] of [['season-points',g=>sum(g,r=>r.p)/100],['season-average',g=>sum(g,r=>r.p)/100/g.length],['season-wins',g=>count(g,w)],['season-win-rate',g=>100*(count(g,w)+count(g,t)/2)/g.length],['season-point-diff',g=>sum(g,r=>r.p-r.a)/100],['season-140-club',g=>count(g,r=>r.p>=14000)]])check(id,grouped(seasons,f));
 for(const [id,f,min] of [['rival-wins',g=>count(g,w),5],['rival-games',g=>g.length,5],['rival-percentage',g=>100*count(g,w)/g.length,6],['rival-margin',g=>sum(g,r=>r.p-r.a)/100,5],['rival-scoring',g=>sum(g,r=>r.p)/100/g.length,5]])check(id,grouped(rivals,f,min));
 const history=placements.managers.map(m=>({manager:norm(m.manager),history:m.history}));
 for(const [id,f,min] of [['seasons-played',h=>h.length,0],['top-three-finishes',h=>count(h,r=>r.rank<=3),0],['top-half-finishes',h=>count(h,r=>r.rank<=r.teams/2),0],['average-finish',h=>sum(h,r=>100*(r.teams-r.rank)/(r.teams-1))/h.length,6]])check(id,marks(history.filter(m=>m.history.length>=min),m=>f(m.history)));
 check('bounceback',history.flatMap(m=>{const h=[...m.history].sort((a,b)=>a.year-b.year);return h.slice(1).flatMap((to,i)=>{const from=h[i];return to.year===from.year+1?[{manager:m.manager,value:round(100*((from.rank-1)/(from.teams-1)-(to.rank-1)/(to.teams-1)))}]:[]})}));
 assert.equal(checks.length,44);assert.equal(new Set(checks.map(c=>c.id)).size,44);
 console.log('EXPANDED CENTRAL AUDIT '+JSON.stringify({checked:checks.length,matched:checks.filter(c=>c.match).length,mismatches:checks.filter(c=>!c.match),checks}));
 assert.deepEqual(checks.filter(c=>!c.match),[],'Independent ownership audit discrepancies must block publication');
}finally{db.close()}
