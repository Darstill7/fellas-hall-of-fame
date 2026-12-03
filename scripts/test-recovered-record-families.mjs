import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRivalryRecordCandidates} from '../assets/record-rivalry-candidates.mjs';
import {buildSeasonTrajectoryCandidates} from '../assets/record-season-trajectory-candidates.mjs';
import {buildPlayoffRecordCandidates} from '../assets/record-playoff-candidates.mjs';
import {buildHeartbreakRecordCandidates} from '../assets/record-heartbreak-candidates.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ledger=read('data/fellas-central-matchups-v1.json'),guide=read('data/fellas-central-season-guide-v1.json'),playoffs=read('data/fellas-central-playoffs-v1.json'),all=read('data/fellas-central-all-play-v1.json');
const regular=ledger.games.filter(g=>g.stage==='regular'),ids=new Set(ledger.games.map(g=>g.id));
const rivalry=buildRivalryRecordCandidates(ledger),trajectory=buildSeasonTrajectoryCandidates(ledger,guide,playoffs),postseason=buildPlayoffRecordCandidates(playoffs,ledger),heartbreak=buildHeartbreakRecordCandidates(ledger,all,playoffs);
const outputs=[rivalry,trajectory,postseason,heartbreak];
const completed=new Set(playoffs.seasons.map(s=>s.year));
assert.equal(trajectory.coverage.managerSeasons,[...completed].reduce((n,y)=>n+guide[y].standings.length,0));
assert.equal(trajectory.coverage.regularMatchups,regular.filter(g=>completed.has(g.year)).length);
assert.equal(postseason.coverage.matchups,playoffs.seasons.reduce((n,s)=>n+s.matches.length,0));
assert.equal(heartbreak.coverage.decidedLosses,regular.filter(g=>Math.round(g.homeScore*100)!==Math.round(g.awayScore*100)).length);
for(const output of outputs)for(const c of output.categories){
 for(const r of c.rankings){
  assert(Number.isFinite(r.value));
  assert.equal(r.rank,1+c.rankings.filter(s=>s.value>r.value).length);
  for(const e of r.evidence)assert(ids.has(e.matchupId),'Unknown evidence '+c.id+' '+e.matchupId);
 }
}
for(const c of rivalry.categories.filter(c=>!c.directed)){
 assert.equal(c.rankings.length,new Set(c.rankings.map(r=>JSON.stringify(r.managers))).size);
}
for(const r of rivalry.categories[0].rankings){
 const games=regular.filter(g=>[g.home,g.away].includes(r.manager)&&[g.home,g.away].includes(r.opponent)).sort((a,b)=>a.year-b.year||a.week-b.week);
 const outcomes=games.map(g=>(g.home===r.manager?g.homeScore-g.awayScore:g.awayScore-g.homeScore)>0?'W':'X').join('');
 const max=Math.max(0,...outcomes.split('X').map(s=>s.length));
 assert.equal(r.value,max);
}
for(const c of heartbreak.categories.slice(0,4))for(const r of c.rankings){
 const count=regular.filter(g=>{
 const p=g.home===r.manager?g.homeScore:g.away===r.manager?g.awayScore:null;
 if(p===null)return false;
 const q=g.home===r.manager?g.awayScore:g.homeScore,d=Math.round(q*100)-Math.round(p*100);
 if(d<=0)return false;
 return c.id==='heartbreak-one-point-losses'?d<=100:c.id==='heartbreak-five-point-losses'?d<=500:c.id==='heartbreak-over-150-losses'?Math.round(p*100)>15000:Math.round(p*100)>12500&&d<=500;
 }).length;
 assert.equal(r.value,count);
}
for(const c of trajectory.categories)for(const r of c.rankings){
 assert(completed.has(r.year));assert.equal(r.first.w+r.second.w,r.final.w);assert.equal(r.first.l+r.second.l,r.final.l);
 assert.equal(r.swing,(r.second.w-r.second.l)-(r.first.w-r.first.l));
}
for(const c of postseason.categories)for(const r of c.rankings)for(const e of r.evidence){
 assert.equal(e.seedUpset,e.winnerSeed>e.loserSeed);
 assert.equal(e.gap,e.winnerSeed-e.loserSeed);
}
assert.equal(new Set(outputs.flatMap(o=>o.categories.map(c=>c.id))).size,24);
console.log(JSON.stringify(outputs.map(o=>({schema:o.schema,coverage:o.coverage,categories:o.categories.map(c=>({id:c.id,holders:c.holders,value:c.rankings[0]?.value??null}))})),null,2));
