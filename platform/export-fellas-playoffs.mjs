import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const project=rows=>({schema:"fellas-central-playoffs-v1",scope:"Verified winners-bracket matchups, 2016–2025; regular season and consolation excluded.",seasons:[...new Set(rows.map(r=>r.year))].sort((a,b)=>a-b).map(year=>({year,matches:rows.filter(r=>r.year===year).sort((a,b)=>a.week-b.week||a.matchupId.localeCompare(b.matchupId))}))});
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const rows=db.prepare('SELECT c.payload FROM championship_matchup c JOIN matchup m ON m.id=c.matchup_id').all().map(r=>JSON.parse(r.payload));db.close();
const d=project(rows);
assert.equal(rows.length,46);assert.equal(d.seasons.length,10);
for(const s of d.seasons){assert.equal(s.matches.filter(m=>m.round==='final').length,1);assert.equal(s.matches.filter(m=>m.round==='semifinal').length,2);assert.equal(s.matches.length,s.year<=2017?3:5);}
const target='data/fellas-central-playoffs-v1.json',out=JSON.stringify(d)+'\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),out,'Playoff projection drift');else fs.writeFileSync(target,out);
console.log('PASS: '+rows.length+' verified championship bracket encounters');
