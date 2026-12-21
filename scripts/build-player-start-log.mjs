import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {startIndex} from '../assets/player-start-log.mjs';
const read=f=>JSON.parse(readFileSync(f));
const c=read('data/fellas-next-major-website-bundle-v1.json').projections['fellas-central-player-career-preview-v1.json'];
const args=[c,read('data/fellas-central-matchups-v1.json'),c.coverage.years.map(y=>read('data/player_starts_'+y+'.json')),read('data-integrity/trade-grading-v2/2026-week10-11-baseline-extension.json')];
const index=startIndex(...args);
const managers=[...new Set(c.players.flatMap(p=>p.managerProduction.map(r=>r.manager)))].sort();
const starts={};
for(const p of c.players){
 const rows=index.get(p.playerId)?.sort((a,b)=>a.year-b.year||a.week-b.week);
 assert.equal(rows?.length,p.starts,'Unreconciled starts for '+p.name);
 for(const r of p.recent)assert(rows.some(x=>x.week===r.week&&x.year===r.year&&x.manager===r.manager&&x.points===r.points),p.name);
 starts[p.playerId]=rows.map(r=>[r.year,r.week,managers.indexOf(r.manager),managers.indexOf(r.opponent),Math.round(r.points*100)]);
}
const path='data/fellas-central-player-starts-v1.json';
const bytes=JSON.stringify({schema:'fellas-central-player-starts-v1',coverage:c.coverage,managers,starts})+'\n';
if(process.argv.includes('--check'))assert(readFileSync(path,'utf8')===bytes,'Rebuild player starts');
else writeFileSync(path,bytes);
console.log('Verified',c.players.length,'player histories and',c.coverage.starterObservations,'starts');
