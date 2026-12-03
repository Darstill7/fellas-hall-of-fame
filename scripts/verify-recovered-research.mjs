import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {loadRecoveredResearch} from '../platform/load-recovered-research.mjs';
import {buildRecoveredRecordCandidates} from '../platform/recovered-record-candidates.mjs';
import {buildRecoveredWeeklyRecords} from '../platform/recovered-weekly-records.mjs';
import {reviewRecoveredRegistry} from '../platform/recovered-record-registry.mjs';
const source=loadRecoveredResearch();
const expected=new Map([[198,9],[202,4],[204,4],[205,4],[206,4],[208,4],[230,13],[318,62]]);
for(const [pr,n] of expected)assert.equal(source.rows.filter(r=>r.pr===pr).length,n,'Incomplete recovery for PR '+pr);
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const evidence=domain=>db.prepare('SELECT payload FROM evidence WHERE domain=? ORDER BY ordinal').all(domain).map(r=>JSON.parse(r.payload));
assert.deepEqual(evidence('recoveredResearch'),source.rows);
for(const [path,sha] of Object.entries(source.sources))assert.equal(db.prepare('SELECT blob_sha FROM source_registry WHERE path=?').get(path)?.blob_sha,sha,path);
const games=db.prepare('SELECT payload FROM matchup').all().map(r=>JSON.parse(r.payload));
const playoffs=db.prepare('SELECT payload FROM championship_matchup').all().map(r=>JSON.parse(r.payload));
const result=buildRecoveredRecordCandidates(games,playoffs);
assert.equal(result.categoryCount,35);
result.categories.push(...buildRecoveredWeeklyRecords(games,new Set(playoffs.map(g=>g.year))));
result.categoryCount=result.categories.length;
assert.equal(result.categoryCount,68);
assert.deepEqual(evidence('recoveredRecordRegistry'),reviewRecoveredRegistry(result.categories));
assert.equal(result.coverage.managerSeasons,98);
assert.equal(result.coverage.championshipGames,46);
assert.equal(result.coverage.singleWeekGames,40);
assert.deepEqual(evidence('recoveredRecordCandidate'),result.categories);
for(const c of result.categories){
 assert.equal(c.entries,c.rankings.length,c.id);assert.equal(Boolean(c.holders.length),Boolean(c.entries),c.id);
 assert.equal(c.status,'candidate-not-published');
 assert(c.rankings.every(r=>Number.isFinite(r.value)&&r.rank>=1),c.id);
 assert.deepEqual(c.holders,c.rankings.filter(r=>r.rank===1),c.id);
 for(let i=1;i<c.rankings.length;i++){const a=c.rankings[i-1],b=c.rankings[i];assert(c.direction==='low'?a.value<=b.value:a.value>=b.value,c.id);assert.equal(b.rank,a.value===b.value?a.rank:i+1,c.id);}
}
db.close();
console.log('PASS: '+source.rows.length+' source artifacts; '+result.categoryCount+' canonical research candidates, with all tied holders retained');
