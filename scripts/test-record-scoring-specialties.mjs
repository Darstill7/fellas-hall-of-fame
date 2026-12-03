import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildScoringSpecialties} from '../assets/record-scoring-specialties.mjs';
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8'));
const ledger=read('fellas-central-matchups-v1.json'),guide=read('fellas-central-season-guide-v1.json'),playoffs=read('fellas-central-playoffs-v1.json');
const output=buildScoringSpecialties(ledger,guide,playoffs);
const completed=new Set(playoffs.seasons.map(s=>s.year));
const weeks=new Map();
for(const g of ledger.games.filter(g=>g.stage==='regular')){
 const key=g.year+':'+g.week;
 if(!weeks.has(key))weeks.set(key,[]);
 weeks.get(key).push({name:g.home,points:Math.round(g.homeScore*100),against:Math.round(g.awayScore*100),year:g.year,week:g.week},{name:g.away,points:Math.round(g.awayScore*100),against:Math.round(g.homeScore*100),year:g.year,week:g.week});
}
const totals=new Map(),second=new Map();
for(const rows of weeks.values()){
 if(rows.length!==guide[rows[0].year].standings.length)continue;
 const scores=rows.map(x=>x.points).sort((a,b)=>b-a);
 const mean=scores.reduce((a,b)=>a+b,0)/scores.length;
 for(const r of rows){
  const rank=scores.indexOf(r.points)+1;
  if(rank===2&&r.points<r.against)second.set(r.name,(second.get(r.name)||0)+1);
  if(!completed.has(r.year))continue;
  const key=r.year+':'+r.name;
  if(!totals.has(key))totals.set(key,{high:[],top:[],mean:0,loss:0});
  const t=totals.get(key);
  if(rank===1)t.high.push(r.week);
  if(rank<=3)t.top.push(r.week);
  if(r.points>mean)t.mean++;
  if(r.against>r.points&&r.against-r.points<=300)t.loss++;
 }
}
function streak(weeks){
 const set=new Set(weeks);
 return Math.max(0,...weeks.filter(w=>!set.has(w-1)).map(w=>{let n=1;while(set.has(w+n))n++;return n}));
}
const metrics=[t=>t.high.length,t=>streak(t.high),t=>t.top.length,t=>streak(t.top),t=>t.mean,t=>t.loss];
for(let i=0;i<6;i++){
 const c=output.categories[i];
 assert.equal(c.rankings.length,totals.size);
 for(const r of c.rankings){
  assert(completed.has(r.year));
  assert.equal(r.value,metrics[i](totals.get(r.year+':'+r.manager)),c.id+' '+r.manager+' '+r.year);
  assert.equal(r.evidence.length,r.value);
  if(i===1||i===3)for(let j=1;j<r.evidence.length;j++)assert.equal(r.evidence[j].week,r.evidence[j-1].week+1);
 }
}
const c=output.categories[6];
assert.equal(c.rankings.length,second.size);
for(const r of c.rankings)assert.equal(r.value,second.get(r.manager));
console.log('PASS: seven specialty categories independently reconciled against '+totals.size+' completed manager-seasons');
