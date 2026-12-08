// Explicit installation of independently reviewed provider-default historical scoring.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {rankSeason} from '../platform/nfl-season-rankings.mjs';
const dir=process.argv[2];assert(dir);
assert.equal(process.env.FELLAS_APPROVE_NFL_PROVIDER_DEFAULT,'YES','Explicit provider-default receipt approval required');
execFileSync(process.execPath,['scripts/review-nfl-season-scoring.mjs',dir],{stdio:'inherit'});
const target='data-integrity/nfl-season-scoring';
const rows=[];
for(let year=2019;year<=2025;year++){
 const receipt=JSON.parse(fs.readFileSync(path.join(dir,year+'.candidate.json')));
 assert.equal(receipt.year,year);assert.equal(receipt.complete,true);assert.equal(receipt.scoring,'half-ppr');
 rankSeason(receipt);
 const name=path.join(target,year+'.json');
 const bytes=JSON.stringify(receipt,null,2)+'\n';
 if(fs.existsSync(name))assert.equal(fs.readFileSync(name,'utf8'),bytes,'Existing receipt differs; review correction separately');
 rows.push({name,bytes});
}
fs.mkdirSync(target,{recursive:true});
const created=[];
try{for(const {name,bytes} of rows)if(!fs.existsSync(name)){fs.writeFileSync(name,bytes,{flag:'wx'});created.push(name)}}
catch(e){for(const name of created)fs.rmSync(name,{force:true});throw e}
console.log('PASS installed seven provider-default historical scoring receipts; no league-specific scoring claim');
