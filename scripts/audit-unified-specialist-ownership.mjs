import {readCentralMuseum} from './read-central-museum.mjs';
// Independently reconstruct scoped trade awards from transaction and starter receipts,
// and career schedule fortune from central regular-season matchup facts.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const read=n=>JSON.parse(fs.readFileSync('data/'+n,'utf8'));
const norm=n=>n==='Tom'?'Thommy':n==='EvansBrandon'?'Evans':n;
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const round=(n,d=2)=>Number(n.toFixed(d));
const checks=[];
function check(id,rows,metric,actual,value){
 assert(rows.length,id);
 const best=Math.max(...rows.map(metric));
 const expected=[...new Set(rows.filter(r=>metric(r)===best).map(r=>norm(r.manager)))].sort();
 const holders=[...new Set(actual.map(norm))].sort();
 checks.push({id,best,published:value,expected,holders,match:best===value&&JSON.stringify(expected)===JSON.stringify(holders)});
}
try{
 const bracket=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const completed=new Set(bracket.filter(g=>g.round==='final').map(g=>g.year));
 const weeks=new Map(),career=new Map();
 for(const g of db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all().filter(g=>completed.has(g.year))){
 const key=g.year+':'+g.week,w=weeks.get(key)||[];
 w.push({manager:norm(g.home),p:Math.round(g.home_score*100),a:Math.round(g.away_score*100)},{manager:norm(g.away),p:Math.round(g.away_score*100),a:Math.round(g.home_score*100)});weeks.set(key,w);
 }
 for(const [key,w] of weeks){
 const n=key.startsWith('2016:')?8:10;assert.equal(w.length,n);assert.equal(new Set(w.map(r=>r.manager)).size,n);
 for(const r of w){
 const c=career.get(r.manager)||{manager:r.manager,actual:0,expected:0,weeks:0};
 c.actual+=r.p>r.a?1:r.p===r.a?.5:0;
 c.expected+=w.reduce((s,x)=>s+(x===r?0:x.p<r.p?1:x.p===r.p?.5:0),0)/(n-1);
 c.weeks++;career.set(r.manager,c);
 }}
 const fortune=read('fellas-central-fortune-v1.json').careerScheduleSurplusNormalized;
 const luck=[...career.values()].map(r=>({...r,surplus:round(r.actual-r.expected,3),rate:round((r.actual-r.expected)/r.weeks,4)}));
 const best=Math.max(...fortune.map(r=>r.winSurplus));
 check('career-schedule-surplus',luck,r=>r.surplus,fortune.filter(r=>r.winSurplus===best).map(r=>r.manager),best);
 const bestRate=Math.max(...fortune.map(r=>r.surplusPerWeek));
 check('career-schedule-normalized-rate',luck,r=>r.rate,fortune.filter(r=>r.surplusPerWeek===bestRate).map(r=>r.manager),bestRate);
 const boxes=read('championship_player_boxscores_2020_2025_v1.json').games;
 const trades=readCentralMuseum();
 const award=read('championship_trade_awards_2020_2025_v1.json').officialScopedRecord;
 const revenge=read('playoff_trade_revenge_2020_2025_v1.json');
 assert.equal(boxes.length,12);
 const tradeTotals=new Map(),reunions=[],single=[];
 for(const box of boxes){
 const manager=norm(box.champion);
 const match=bracket.filter(g=>g.year===box.year&&g.weeksCovered.includes(box.week)&&norm(g.winner)===manager&&Math.abs(Math.max(g.homeScore,g.awayScore)-box.score)<.02);
 assert.equal(match.length,1,'Unresolved champion box '+box.year+' '+box.week);
 const opponent=norm(match[0].loser);
 let reunion=0;
 for(const t of trades.filter(t=>t.year===box.year&&t.week<box.week)){
 const side=t.sides.find(s=>norm(s.manager)===manager);if(!side)continue;
 const assets=side.assets.split(' + ');
 const players=box.starters.filter(p=>assets.includes(p.name));if(!players.length)continue;
 const cents=players.reduce((s,p)=>s+Math.round(p.points*100),0);
 const k=t.year+':'+t.id+':'+manager,prior=tradeTotals.get(k)||{manager,cents:0};
 prior.cents+=cents;tradeTotals.set(k,prior);
 if(t.sides.length===2&&t.sides.some(s=>norm(s.manager)===opponent)){
 reunion+=cents;single.push({manager,cents});
 }}
 if(reunion)reunions.push({manager,cents:reunion});
 }
 check('championship-run-trade-starter-points',[...tradeTotals.values()],r=>r.cents/100,[award.holder],award.value);
 check('playoff-trade-revenge-points',reunions,r=>r.cents/100,[revenge.recordA.holder],revenge.recordA.points);
 check('playoff-single-trade-revenge-points',single,r=>r.cents/100,[revenge.recordB.holder],revenge.recordB.points);
 assert.equal(checks.length,5);
 console.log('SPECIALIST CENTRAL AUDIT '+JSON.stringify({checked:checks.length,matched:checks.filter(c=>c.match).length,mismatches:checks.filter(c=>!c.match),checks}));
 assert.deepEqual(checks.filter(c=>!c.match),[],'Independent ownership audit discrepancies must block publication');
}finally{db.close()}
