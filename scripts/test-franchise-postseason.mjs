import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildFranchisePostseason as build} from '../assets/franchise-postseason.mjs';
const ranked=['Mitch','Stew','Tony','Birch','JMid','Stilly','Stover','Scott','Thommy','Kuhl'];
const game=(home,away,homeScore=null,awayScore=null)=>({home,away,homeScore,awayScore,winner:homeScore===null?null:homeScore>awayScore?home:away});
const round=(week,status,games)=>({week,status,games});
const board=(rounds,completed,scores=[])=>{
 const rows=ranked.slice(6).map((manager,i)=>({manager,scores:scores.map(w=>w[i]),total:completed?scores.reduce((n,w)=>n+w[i],0):null}));
 return {year:2026,rounds,throughWeek:completed?14+completed:null,rows,lowest:completed?rows.filter(r=>r.total===Math.min(...rows.map(r=>r.total))).map(r=>r.manager):[]};
};
const opening=round(15,'preview',[game('Stilly','Tony'),game('JMid','Birch')]);
const preview=board([opening],0);
for(const name of ranked){const x=build(preview,ranked,name);assert.equal(x.seed,ranked.indexOf(name)+1);if(x.kind==='bowl')assert.equal(x.total,null)}
assert.equal(build(preview,ranked,'Mitch').status,'First-round bye');
assert.equal(build(preview,ranked,'Stilly').fixture.opponent,'Tony');
const first=round(15,'final',[game('Stilly','Tony',105,100),game('JMid','Birch',80,95)]);
const after=board([first],1,[[0,75,90,65]]);
assert.equal(build(after,ranked,'Tony').status,'Eliminated');
assert.equal(build(after,ranked,'Stilly').status,'Advanced · next pairing pending');
assert.equal(build(after,ranked,'Stover').total,0);
assert.equal(build(after,ranked,'Scott').gap,75);
const semi=round(16,'preview',[game('Mitch','Stilly'),game('Stew','Birch')]);
assert.equal(build(board([first,semi],1,[[0,75,90,65]]),ranked,'Stilly').fixture.opponent,'Mitch');
const second=round(16,'final',[game('Mitch','Stilly',90,111),game('Stew','Birch',95,80)]);
const last=round(17,'final',[game('Stilly','Stew',101,99)]);
const final=board([first,second,last],3,[[0,75,90,65],[110,80,100,90],[100,100,75,55]]);
assert.equal(build(final,ranked,'Stilly').status,'2026 champion');
assert.equal(build(final,ranked,'Stew').status,'2026 runner-up');
assert.equal(build(final,ranked,'Stover').status,'Tied for lowest · ruling pending');
assert.equal(build(final,ranked,'Kuhl').status,'Tied for lowest · ruling pending');
assert.equal(build(final,ranked,'Scott').status,'Bowl complete');
for(const mutate of [b=>b.rounds[1].games[0].home='Tony',b=>b.rounds[0].games[0].winner='Tony',b=>b.throughWeek=16,b=>b.rows[0].total=1,b=>b.lowest=[]]){
 const bad=structuredClone(final);mutate(bad);assert.throws(()=>build(bad,ranked,'Stover'));
}
const deployed=JSON.parse(readFileSync('data/fellas-central-shitter-bowl-2026.json'));
for(const name of ranked)assert(build(deployed,ranked,name).status);
console.log('Verified all ten teams, every postseason round, zero scores, tied cumulative totals and malformed data');
