import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reviewSwap,priorStarts} from '../assets/lineup-review.mjs';
const file=n=>JSON.parse(fs.readFileSync('data/'+n+'.json','utf8'));
const {starts,managers}=file('fellas-central-player-starts-v1');
const {games}=file('fellas-central-matchups-v1');
const owners=['','Stilly','JMid','Thommy','Stew','Scott','Mitch','Tony','Stover','Kuhl','Birch'];
let count=0,empty=0,occupied=0;
for(let w=1;w<=14;w++){
 const doc=file((w>8?'lineups/':'')+'sleeper_roster_snapshots_2026_week'+w);
 assert.equal(doc.week,w);
 assert.equal(new Set(doc.rosters.map(t=>t.teamId)).size,10);
 for(const r of doc.rosters){
  const m=owners[r.teamId];
  const game=games.find(x=>x.year===2026&&x.week===w&&[x.home,x.away].includes(m));
  assert.equal(r.points,game.home===m?game.homeScore:game.awayScore);
  for(const p of r.starters){
   if(p.empty){empty++;continue}
   assert(starts[p.id].some(([year,week,i,,score])=>year===2026&&w===week&&managers[i]===m&&score===Math.round(p.points*100)));
   occupied++;
  }
  const review=reviewSwap(r,2026,w,m,starts,games);
  if(r.starters.some(p=>p.empty)){assert.equal(review,null);continue}
  assert(review.opponent);
  count++;
  if(review.best){
   assert(review.prior.every(list=>list.length<=3&&list.every(x=>x.week<w)));
   if(review.flip)console.log(m,w,review.best.out.name,review.best.add.name,review.gain);
  }
 }
}
assert.deepEqual([count,empty,occupied],[139,2,1258]);
assert.deepEqual(priorStarts(starts,'7523',2026,1),[]);
const r={points:100,starters:['QB','RB','RB','WR','WR','TE','WR','TE','DEF'].map((position,id)=>({id,position,points:id===4?0:12.5})),bench:[{position:'RB',points:10},{position:'QB',points:14}]};
const mock={year:2026,week:2,stage:'regular',home:'A',away:'B',homeScore:100,awayScore:110};
const sample=g=>reviewSwap(r,2026,2,'A',{},[g]);
assert.equal(sample(mock).tie,true);
assert.equal(sample(mock).flip,false);
assert.equal(sample({...mock,awayScore:109.99}).flip,true);
assert.equal(sample({...mock,homeScore:99}).against,null);
