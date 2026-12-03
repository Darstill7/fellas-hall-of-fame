// Regenerate this projection after the central matchup, career and placement projections.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildExpandedRecords} from '../assets/expanded-records-engine.mjs';
import {expandedRecordDefinitions} from '../assets/expanded-record-definitions.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const path='data/expanded_records_verified_v1.json';
const template=read(path);
const ledger=read('data/fellas-central-matchups-v1.json');
const placements=read('data/fellas_final_placements_2016_2025_verified.json');
const career=read('data/fellas-central-career-v1.json');
if(ledger.schema!=='fellas-central-matchups-v1'||!career.asOf||career.regularSeasonGames!==ledger.games.filter(g=>g.stage==='regular').length)throw Error('Central matchup and career projections are not synchronized');
const output=buildExpandedRecords({...template,categories:expandedRecordDefinitions},ledger,placements,career.asOf);
if(process.argv.includes('--check'))assert.deepEqual(template,output,'Stale expanded record projection: regenerate from the canonical ledger');
else fs.writeFileSync(path,JSON.stringify(output,null,2)+'\n');
console.log('Regenerated '+output.categoryCount+' categories: '+output.scope);
