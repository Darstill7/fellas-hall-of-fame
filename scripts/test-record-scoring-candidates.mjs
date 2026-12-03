import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildScoringRecordCandidates,scoringRecordDefinitions} from '../assets/record-scoring-candidates.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ledger=read('data/fellas-central-matchups-v1.json'),guide=read('data/fellas-central-season-guide-v1.json');
const actual=buildScoringRecordCandidates(ledger,guide);
// Independent sorted-vector oracle: no dependence on the candidate ranking implementation.
function oracle(ledger,guide){
 const weeks=new Map(),names=new Set();
 for(const g of ledger.games.filter(g=>g.stage==='regular')){
  const k=g.year+':'+g.week;
  if(!weeks.has(k))weeks.set(k,[]);
  weeks.get(k).push([g.home,Math.round(g.homeScore*100),Math.round(g.awayScore*100)],[g.away,Math.round(g.awayScore*100),Math.round(g.homeScore*100)]);
  names.add(g.home);names.add(g.away);
 }
 const count=Object.fromEntries([...names].map(n=>[n,Array(6).fill(0)]));let included=0;
 for(const [key,rows] of weeks){
  if(rows.length!==guide[key.split(':')[0]].standings.length)continue;
  included++;
  const points=rows.map(r=>r[1]).sort((a,b)=>b-a);
  for(const [name,p,o] of rows){
   const high=points.indexOf(p)+1,low=points.length-points.lastIndexOf(p);
   [high===1,low===1,high<=3,low<=3,high<=3&&p<o,low<=3&&p>o].forEach((v,i)=>{if(v)count[name][i]++});
  }
 }
 return {count,included};
}
const expected=oracle(ledger,guide);
assert.equal(actual.coverage.included.length,expected.included);
assert.equal(actual.categories.length,6);
assert.equal(new Set(scoringRecordDefinitions.map(d=>d.id)).size,6);
for(const [i,c] of actual.categories.entries()){
 assert.equal(c.rankings.length,Object.keys(expected.count).length);
 for(const r of c.rankings){
  assert.equal(r.value,expected.count[r.manager][i],c.id+' '+r.manager);
  assert.equal(r.value,r.evidence.length);
  assert.equal(new Set(r.evidence.map(e=>e.matchupId)).size,r.value);
  assert.equal(r.rank,1+c.rankings.filter(s=>s.value>r.value).length);
 }
 assert.deepEqual(c.holders,c.rankings.filter(r=>r.rank===1&&r.value>0).map(r=>r.manager));
}
const game=(id,week,home,away,homeScore,awayScore,stage='regular')=>({id,year:2026,week,home,away,homeScore,awayScore,stage});
const fixtureGuide={'2026':{standings:'ABCDEFGH'.split('').map(name=>({name}))}};
const games=[game('1',1,'A','B',150,150),game('2',1,'C','D',149,90),game('3',1,'E','F',80,70),game('4',1,'G','H',60,60),game('5',2,'A','B',200,100),game('6',3,'A','B',250,0,'playoff')];
const fixture={schema:'fellas-central-matchups-v1',games};
const x=buildScoringRecordCandidates(fixture,fixtureGuide);
assert.deepEqual(x.categories[0].holders,['A','B']);
assert.deepEqual(x.categories[1].holders,['G','H']);
assert.equal(x.coverage.included.length,1);assert.equal(x.coverage.excluded.length,1);
assert.equal(x.categories[4].rankings.find(r=>r.manager==='A').value,0,'Tie is not loss');
assert.equal(x.categories[5].rankings.find(r=>r.manager==='G').value,0,'Tie is not win');
assert.throws(()=>buildScoringRecordCandidates({...fixture,games:[...games,games[0]]},fixtureGuide),/Invalid regular matchup/);
assert.throws(()=>buildScoringRecordCandidates({...fixture,games:[...games,game('7',1,'A','C',10,20)]},fixtureGuide),/Duplicate manager-week/);
const replay={...fixture,games:[...games,game('8',2,'C','D',180,170),game('9',2,'E','F',160,150),game('10',2,'G','H',140,130)]};
const y=buildScoringRecordCandidates(replay,fixtureGuide);
assert.equal(y.coverage.included.length,2);assert.equal(y.coverage.excluded.length,0);
assert.equal(y.categories[0].rankings.find(r=>r.manager==='A').value,2);
assert.deepEqual(y,buildScoringRecordCandidates(replay,fixtureGuide));
console.log(JSON.stringify({coverage:actual.coverage.included.length,excluded:actual.coverage.excluded,categories:actual.categories.map(c=>({id:c.id,holders:c.holders,value:c.rankings[0].value}))},null,2));
