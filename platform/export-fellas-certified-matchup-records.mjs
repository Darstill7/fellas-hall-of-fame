// Generate a deterministic, independently checked central record projection.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
const report=JSON.parse(execFileSync(process.execPath,['scripts/verify-recovered-matchup-leaders.mjs'],{encoding:'utf8',maxBuffer:32*1024*1024}));
const preview=report.preview;
assert.equal(preview.categoryCount,70);
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
let coverage;
try{
 const latest=db.prepare('SELECT year,week FROM regular_matchup ORDER BY year DESC,week DESC LIMIT 1').get();
 assert(latest);
 coverage={year:latest.year,throughWeek:latest.week,regularMatchups:report.matchups,completeScoringWeeks:report.weeks};
}finally{db.close()}
const {status,...rest}=preview;
const rankingMap=new Map(report.managerRankings.map(c=>[c.id,c.rankings]));
assert.equal(rankingMap.size,70);
const categories=rest.categories.map(c=>{
 const personalBests=rankingMap.get(c.id);
 assert(personalBests?.length,c.id);
 assert.equal(new Set(personalBests.map(r=>r.manager)).size,personalBests.length,c.id);
 assert.deepEqual(personalBests.filter(r=>r.rank===1).map(r=>r.manager).sort(),c.holders,c.id);
 return {...c,personalBests};
});
const output=JSON.stringify({...rest,categories,schema:'fellas-central-certified-matchup-records-v1',status:'certified-leaders-and-manager-bests',coverage})+'\n';
const path='data/fellas-central-certified-matchup-records-v1.json';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(path,'utf8'),output,'Certified record projection drift');
else if(process.argv.includes('--stdout'))process.stdout.write(output);
else fs.writeFileSync(path,output);
