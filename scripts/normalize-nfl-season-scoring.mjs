// Review candidates only. Provider default half-PPR, not verified historical league settings.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rankSeason,positions} from '../platform/nfl-season-rankings.mjs';
const dir=process.argv[2];assert(dir);
const catalog=JSON.parse(fs.readFileSync(path.join(dir,'identity.json')));
const report=JSON.parse(fs.readFileSync(path.join(dir,'report.json')));
const audit=[];
for(const source of report){
 if(source.status!=='unreviewed')continue;
 const year=source.year,bytes=fs.readFileSync(path.join(dir,year+'.raw.json'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
 const raw=JSON.parse(bytes),players=[],excluded=[],unknown=[];
 for(const [id,r] of Object.entries(raw)){
  if(!Number.isFinite(r?.pts_half_ppr)||id.startsWith('TEAM_'))continue;
  const pos=year===2019&&id==='OAK'?'DEF':catalog[id]?.position;
  if(!pos){unknown.push(id);continue}
  if(!positions.includes(pos))continue;
  if(!Number.isInteger(r.gp)||r.gp<1){excluded.push({id,pos,points:r.pts_half_ppr,games:r.gp});continue}
  players.push({playerId:id,position:pos,points:r.pts_half_ppr,games:r.gp});
 }
 const defense=players.filter(p=>p.position==='DEF');
 assert.equal(unknown.length,0,'Unmatched scoring identities '+year);
 assert.equal(defense.length,32,'Missing defense population '+year);
 // The current aggregate endpoint is live and may include games in progress.
 // Do not invent a completed week cutoff for 2026.
 const coverage=year<2026?(year<=2020?17:18):null;
 const candidate={schema:'fellas-nfl-season-scoring-v1',population:'all-eligible-nfl-players',scoring:'half-ppr',year,throughWeek:coverage,complete:year<2026,source:source.url,sourceSha256:source.sha256,players};
 let ranks=null,error=null;
 if(coverage!==null)try{assert.equal(excluded.length,0,'Missing games played');ranks=rankSeason(candidate)}catch(e){error=String(e)}
 const leaders=ranks?[...ranks].sort((a,b)=>a.overallRank-b.overallRank).slice(0,12).map(r=>({...r,name:catalog[r.playerId]?.full_name??r.playerId})):null;
 audit.push({year,eligible:players.length,defenses:defense.length,excluded,unknown,coverage,leaders,error,status:ranks?'candidate-ranked-not-certified':'held'});
 fs.writeFileSync(path.join(dir,year+'.candidate.json'),JSON.stringify(candidate,null,2)+'\n');
 if(ranks)fs.writeFileSync(path.join(dir,year+'.candidate-ranks.json'),JSON.stringify(ranks,null,2)+'\n');
}
fs.writeFileSync(path.join(dir,'normalization-audit.json'),JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify(audit,null,2));
assert.equal(audit.length,8,'Missing season evidence');
