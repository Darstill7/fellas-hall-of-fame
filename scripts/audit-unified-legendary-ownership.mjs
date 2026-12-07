// Independent central SQLite reconstruction. Report mismatches, do not publish legacy holders.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const read=name=>JSON.parse(fs.readFileSync('data/'+name,'utf8'));
try{
 const archive=read('legendary_records_2016_2025_v1.json');
 const current=new Set(read('current-rosters-v1.json').teams.map(t=>norm(t.manager)));
 const games=db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all();
 const postseason=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const finals=postseason.filter(g=>g.round==='final');
 const years=new Set(finals.map(g=>g.year));
 assert.equal(years.size,10);assert.equal(finals.length,10);
 const seasons=new Map();
 for(const g of games.filter(g=>years.has(g.year))){
 for(const [manager,p,a] of [[norm(g.home),g.home_score,g.away_score],[norm(g.away),g.away_score,g.home_score]]){
 const key=g.year+':'+manager;
 const s=seasons.get(key)||{manager,year:g.year,results:[]};
 s.results.push({week:g.week,result:Math.sign(Math.round(p*100)-Math.round(a*100))});seasons.set(key,s);
 }}
 const rows=[...seasons.values()].map(s=>{
 const bracket=postseason.filter(g=>g.year===s.year),final=finals.find(g=>g.year===s.year);
 const appearances=bracket.filter(g=>[norm(g.home),norm(g.away)].includes(s.manager));
 const seeds=appearances.map(g=>norm(g.home)===s.manager?g.homeSeed:g.awaySeed);
 assert(seeds.every(x=>Number.isInteger(x)&&x>0));assert(new Set(seeds).size<=1);
 const results=s.results.sort((a,b)=>a.week-b.week).map(r=>r.result);
 assert(s.results.every((r,i)=>r.week===i+1));
 let opening=0,deficit=0,net=0,streak=0,longest=0;
 for(const r of results){net+=r;deficit=Math.max(deficit,-net);streak=r===-1?streak+1:0;longest=Math.max(longest,streak)}
 while(results[opening]===-1)opening++;
 const losses=results.filter(r=>r===-1).length,wins=results.filter(r=>r===1).length,ties=results.filter(r=>r===0).length;
 return {...s,opening,deficit,longest,losses,winPct:(wins+ties/2)/results.length,seed:seeds[0],champion:norm(final.winner)===s.manager,finalist:[norm(final.home),norm(final.away)].includes(s.manager),playoffs:appearances.length>0};
 });
 const champions=rows.filter(s=>s.champion),finalists=rows.filter(s=>s.finalist),qualifiers=rows.filter(s=>s.playoffs),runners=finalists.filter(s=>!s.champion);
 assert.equal(champions.length,10);assert.equal(finalists.length,20);
 const margin=g=>Math.abs(Math.round(g.homeScore*100)-Math.round(g.awayScore*100))/100;
 const finalsWithGap=finals.map(g=>{const h=norm(g.home)===norm(g.winner);return {...g,manager:norm(g.winner),gap:h?g.homeSeed-g.awaySeed:g.awaySeed-g.homeSeed}});
 const titleless=[...current].filter(n=>!champions.some(s=>s.manager===n)).map(manager=>({manager,count:finals.filter(g=>norm(g.loser)===manager).length})).filter(r=>r.count>0);
 const definitions={
 'worst-championship-start':[champions,r=>r.opening],
 'deepest-champion-hole':[champions,r=>r.deficit],
 'lowest-champion-seed':[champions,r=>r.seed],
 'champion-most-losses':[champions,r=>r.losses],
 'champion-loss-streak':[champions,r=>r.longest],
 'finalist-opening-losses':[finalists,r=>r.opening],
 'worst-finalist-record':[finalists,r=>r.winPct,'min'],
 'worst-playoff-record':[qualifiers,r=>r.winPct,'min'],
 'best-record-no-title':[rows.filter(r=>!r.champion),r=>r.winPct],
 'deepest-playoff-qualifier-hole':[qualifiers,r=>r.deficit],
 'biggest-final-seed-upset':[finalsWithGap,r=>r.gap],
 'lowest-seed-runner-up':[runners,r=>r.seed],
 'closest-opening-playoff-loss':[postseason.filter(g=>g.round==='opening').map(g=>({...g,manager:norm(g.loser)})),margin,'min'],
 'closest-semifinal-loss':[postseason.filter(g=>g.round==='semifinal').map(g=>({...g,manager:norm(g.loser)})),margin,'min'],
 'closest-championship-final':[finalsWithGap,margin,'min'],
 'largest-championship-margin':[finalsWithGap,margin],
 'most-title-game-losses-without-ring':[titleless,r=>r.count]
 };
 const checks=Object.entries(definitions).map(([id,[population,metric,direction]])=>{
 assert(population.length,id);const values=population.map(metric);assert(values.every(Number.isFinite),id);
 const value=Math[direction||'max'](...values);
 const leaders=population.filter(r=>Math.abs(metric(r)-value)<1e-9);
 const holders=[...new Set(leaders.map(r=>r.manager))].sort();
 const archived=[...new Set(archive.categories.find(c=>c.id===id).holder.map(h=>norm(h.manager)))].sort();
 return {id,value,holders,archived,match:JSON.stringify(holders)===JSON.stringify(archived),evidence:leaders.map(r=>({manager:r.manager,year:r.year??null}))};
 });
 assert.equal(checks.length,17);
 console.log('LEGENDARY CENTRAL AUDIT '+JSON.stringify({checked:checks.length,matched:checks.filter(c=>c.match).length,mismatches:checks.filter(c=>!c.match),checks}));
 assert.deepEqual(checks.filter(c=>!c.match),[],'Independent ownership audit discrepancies must block publication');
}finally{db.close()}
