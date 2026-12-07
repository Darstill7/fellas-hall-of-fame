// Install only reviewed completed-week candidates; do not advance the official ledger.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rankSeason} from '../platform/nfl-season-rankings.mjs';
const dir=process.argv[2];assert(dir);
assert.equal(process.env.FELLAS_APPROVE_CURRENT_NFL_RANKINGS,'YES');
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name)));
const c=read('current.candidate.json'),ranks=read('current.candidate-ranks.json');
const approved=JSON.parse(fs.readFileSync('data/fellas-central-certified-matchup-records-v1.json')).coverage;
assert.equal(c.year,approved.year);assert.equal(c.throughWeek,approved.throughWeek);assert.equal(c.complete,false);
assert.deepEqual(rankSeason(c),ranks);
const defense=read('defense-parity.json'),offense=read('offense-parity.json');
assert.equal(defense.mismatches.length,0);assert.equal(offense.mismatches.length,0);assert.equal(offense.unresolvedOffense.length,0);assert.deepEqual(read('coverage-errors.json'),[]);
assert(defense.checked>0&&offense.checked>0);
const hash=name=>createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex');
assert.equal(hash('identity.raw.json'),c.identitySha256);
assert.deepEqual(c.sources.map(s=>s.week),Array.from({length:c.throughWeek},(_,i)=>i+1));
for(const s of c.sources)assert.equal(hash('week-'+s.week+'.raw.json'),s.sha256);
const target='data-integrity/nfl-season-scoring/'+c.year+'.json';
if(fs.existsSync(target)){const old=JSON.parse(fs.readFileSync(target));assert.equal(old.year,c.year);assert(old.throughWeek<=c.throughWeek,'Ranking cutoff regression');}
const temp=target+'.tmp';
fs.writeFileSync(temp,JSON.stringify(c,null,2)+'\n',{flag:'wx'});
try{fs.renameSync(temp,target)}catch(e){fs.rmSync(temp,{force:true});throw e}
console.log('PASS installed provisional NFL rankings '+c.year+' Week '+c.throughWeek+' '+ranks.length);
