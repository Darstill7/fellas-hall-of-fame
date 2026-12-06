// Independent rank-one audit against SQLite, never publishes records.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildMatchupReview} from '../platform/matchup-record-review.mjs';
import {readCertifiedMatchupPreview} from '../platform/certified-matchup-publication-preview.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const norm=n=>n==='Tom'?'Thommy':n;
const group=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m.values()]};
try{
 const games=db.prepare('SELECT * FROM regular_matchup ORDER BY year,week,id').all();
 const rows=games.flatMap(g=>[[g.home,g.away,g.home_score,g.away_score],[g.away,g.home,g.away_score,g.home_score]].map(([manager,opponent,p,a])=>({manager:norm(manager),opponent:norm(opponent),year:g.year,week:g.week,p:Math.round(p*100),a:Math.round(a*100)})));
 const candidates=new Map(db.prepare("SELECT payload FROM evidence WHERE domain='recoveredRecordCandidate'").all().map(r=>{const c=JSON.parse(r.payload);return [c.id,c]}));
 const checks=[],managerRankings=new Map();
 function check(id,marks,low=false){
  assert(marks.length,id+' no observations');const best=(low?Math.min:Math.max)(...marks.map(r=>r.value));
  const expected=[...new Set(marks.filter(r=>r.value===best).map(r=>r.manager))].sort();
  const c=candidates.get(id);assert(c,id);assert.equal(c.holders[0].value,best,id+' mark');
  assert.deepEqual([...new Set(c.holders.map(r=>norm(r.manager)))].sort(),expected,id+' holders');
  // Independent observations can contain streak prefixes; compare per-manager
  // personal bests, not event multiplicity, until event-level audit is complete.
  const personalBest=rs=>{
   const byManager=new Map();
   for(const r of rs){
    const name=norm(r.manager),prior=byManager.get(name);
    if(prior===undefined||(low?r.value<prior:r.value>prior))byManager.set(name,r.value);
   }
   return [...byManager].sort(([a],[b])=>a.localeCompare(b));
  };
  const observed=personalBest(marks.filter(r=>id!=='rivalry-consecutive-meeting-wins'||r.value>0));
  const projected=personalBest(c.rankings);
  assert.deepEqual(projected,observed,id+' independent personal bests');
  const ordered=[...c.rankings].sort((a,b)=>(low?1:-1)*(a.value-b.value));
  assert.equal(c.entries,c.rankings.length,id+' entry count');
  let rank=0,prev;
  for(const [i,r] of ordered.entries()){
   assert(Number.isFinite(r.value),id+' nonfinite mark');
   if(i===0||r.value!==prev)rank=i+1;
   assert.equal(r.rank,rank,id+' competition rank');
   prev=r.value;
  }
  const ranked=observed.map(([manager,value])=>({manager,value})).sort((a,b)=>(low?1:-1)*(a.value-b.value)||a.manager.localeCompare(b.manager));
  let managerRank=0,priorValue;
  for(const [i,r] of ranked.entries()){
   if(i===0||r.value!==priorValue)managerRank=i+1;
   r.rank=managerRank;
   r.gap=Math.round(Math.abs(best-r.value)*100)/100;
   priorValue=r.value;
  }
  assert.deepEqual(ranked.filter(r=>r.rank===1).map(r=>r.manager).sort(),expected,id+' manager rank-one parity');
  managerRankings.set(id,ranked);
  checks.push({id,value:best,holders:expected});
 }
 const weeks=group(rows,r=>r.year+':'+r.week);
 const events={high:[],low:[],second:[],topLoss:[],bottomWin:[]};
 const completed=new Set(db.prepare('SELECT DISTINCT m.year FROM championship_matchup c JOIN matchup m ON m.id=c.matchup_id WHERE c.round=?').all('final').map(r=>r.year));
 for(const w of weeks){
  assert.equal(new Set(w.map(r=>r.manager)).size,w.length);
  const expected=db.prepare('SELECT count(*) AS n FROM '+(w[0].year<2020?'espn_draft_owner':'identity')+' WHERE year=?').get(w[0].year).n;
  // ESPN identities live in the separate original draft-owner table; Sleeper identities use roster IDs.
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
 const playoff=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
 const seasons=[];
 for(const g of group(rows.filter(r=>completed.has(r.year)),r=>r.year+':'+r.manager)){
  g.sort((a,b)=>a.week-b.week);
  const {year,manager}=g[0],n=Math.max(...rows.filter(r=>r.year===year).map(r=>r.week));
  assert.equal(g.length,n);assert(g.every((r,i)=>r.week===i+1),'Noncontiguous completed season');
  const signs=g.map(r=>Math.sign(r.p-r.a)),sum=a=>a.reduce((s,v)=>s+v,0),wins=a=>a.filter(v=>v===1).length,losses=a=>a.filter(v=>v===-1).length;
  const first=signs.slice(0,Math.floor(n/2)),second=signs.slice(first.length),net=signs.map((_,i)=>sum(signs.slice(0,i+1))),low=Math.min(0,...net),peak=Math.max(0,...net);
  const run=k=>Math.max(...signs.map((_,i)=>{let j=i;while(j>=0&&signs[j]===k)j--;return i-j}));
  const bracket=playoff.filter(p=>p.year===year),final=bracket.filter(p=>p.round==='final');assert.equal(final.length,1);
  seasons.push({manager,year,p:bracket.some(p=>[norm(p.home),norm(p.away)].includes(manager)),f:[norm(final[0].home),norm(final[0].away)].includes(manager),c:norm(final[0].winner)===manager,swing:sum(second)-sum(first),deficit:-low,lossrun:run(-1),winrun:run(1),secondw:wins(second),secondl:losses(second),firstw:wins(first),firstl:losses(first),lastw:wins(signs.slice(-4)),lastl:losses(signs.slice(-4)),remaining:wins(signs.slice(net.indexOf(low)+1)),peak,erosion:peak-sum(signs),totalw:wins(signs)});
 }
 const season=(id,eligible,metric)=>check(id,seasons.filter(eligible).map(s=>({...s,value:metric(s)})).filter(s=>s.value>0));
 const all=()=>true,p=s=>s.p,f=s=>s.f,c=s=>s.c;
 season('turnaround-largest-half-swing',all,s=>s.swing);
 season('turnaround-largest-half-swing-playoff',p,s=>s.swing);
 season('turnaround-largest-half-swing-finalist',f,s=>s.swing);
 for(const [k,fn] of [['playoff',p],['finalist',f],['champion',c]])season('turnaround-deepest-hole-'+k,fn,s=>s.deficit);
 season('turnaround-loss-streak-playoff',p,s=>s.lossrun);
 season('turnaround-win-streak-finalist',f,s=>s.winrun);
 season('turnaround-most-late-half-wins-finalist',f,s=>s.secondw);
 season('turnaround-most-late-half-wins-playoff',p,s=>s.secondw);
 season('turnaround-perfect-second-half-playoff',s=>p(s)&&s.secondl===0,s=>s.secondw);
 season('turnaround-last-four-wins-champion',c,s=>s.lastw);
 season('turnaround-last-four-losses-finalist',f,s=>s.lastl);
 season('turnaround-wins-after-low-point-champion',s=>c(s)&&s.deficit>=4,s=>s.remaining);
 season('collapse-half-season-swing',all,s=>-s.swing);
 season('collapse-half-season-swing-missed-playoffs',s=>!p(s),s=>-s.swing);
 season('collapse-half-season-swing-playoff-team',p,s=>-s.swing);
 season('collapse-lead-erosion',s=>s.peak>=2,s=>s.erosion);
 season('collapse-second-half-losses',all,s=>s.secondl);
 season('collapse-second-half-winless',s=>s.secondw===0,s=>s.secondl);
 season('collapse-first-half-wins-missed-playoffs',s=>!p(s),s=>s.firstw);
 season('collapse-early-undefeated-no-title',s=>!c(s)&&s.firstl===0,s=>s.firstw);
 season('collapse-last-four-losses-playoff',p,s=>s.lastl);
 season('collapse-longest-loss-run-missed-playoffs',s=>!p(s),s=>s.lossrun);
 season('collapse-strongest-season-no-final',s=>p(s)&&!f(s),s=>s.totalw);
 const pg=playoff.map(g=>{const home=norm(g.winner)===norm(g.home);return {...g,winner:norm(g.winner),loser:norm(g.loser),ws:home?g.homeSeed:g.awaySeed,ls:home?g.awaySeed:g.homeSeed}});
 const upset=pg.filter(g=>g.ws>g.ls),single=pg.filter(g=>g.aggregate===false&&g.weeksCovered.length===1);
 const event=(id,rows,side,metric,low=false)=>check(id,rows.map(g=>({manager:g[side],value:metric(g)})),low);
 const career=(id,rows,side)=>check(id,group(rows,g=>g[side]).map(a=>({manager:a[0][side],value:a.length})));
 const gap=g=>g.ws-g.ls,margin=g=>Math.abs(Math.round(g.homeScore*100)-Math.round(g.awayScore*100))/100;
 event('playoff-upset-largest-seed-gap',upset,'winner',gap);
 event('playoff-upset-largest-semifinal',upset.filter(g=>g.round==='semifinal'),'winner',gap);
 event('playoff-upset-largest-opening',upset.filter(g=>g.round==='opening'),'winner',gap);
 career('playoff-upset-most-career',upset,'winner');
 career('playoff-upset-most-top-two',upset.filter(g=>g.ls<=2),'winner');
 career('playoff-elimination-most-one-seeds',pg.filter(g=>g.ls===1),'winner');
 career('playoff-elimination-most-one-seed-exits',pg.filter(g=>g.ls===1),'loser');
 event('playoff-elimination-narrowest',single,'loser',margin,true);
 event('playoff-elimination-biggest-margin',single,'loser',margin);
 event('playoff-elimination-top-seed-closest',single.filter(g=>g.ls===1),'loser',margin,true);
 assert.equal(checks.length,72);assert.equal(new Set(checks.map(r=>r.id)).size,72);
 const existing=db.prepare("SELECT payload FROM evidence WHERE domain='recordExistingDefinitions' ORDER BY ordinal").all().map(r=>JSON.parse(r.payload));
 const review=buildMatchupReview(checks.map(r=>candidates.get(r.id)),existing);
 assert.equal(review.distinctCandidates,70);assert(review.rows.every(r=>r.publication==='held'));
 const preview=readCertifiedMatchupPreview(checks);
 assert.equal(preview.categoryCount,70);
 assert.equal(preview.excludedAliases.length,2);
 assert(preview.ownership.every(r=>r.count===new Set(r.categoryIds).size));
 assert.equal(preview.ownership.reduce((n,r)=>n+r.count,0),preview.categories.reduce((n,r)=>n+r.holders.length,0));
 console.log(JSON.stringify({status:'RESEARCH_ONLY',weeks:weeks.length,matchups:games.length,checks,review,preview,managerRankings:preview.categories.map(c=>({id:c.id,rankings:managerRankings.get(c.id)}))},null,2));
}finally{db.close()}
