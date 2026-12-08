// Validate candidate scoring receipts against original provider totals and independently recompute every rank.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir=process.argv[2];assert(dir);
const catalog=JSON.parse(fs.readFileSync(path.join(dir,'identity.json')));
const counts=[580,600,618,599,563,582,598];
for(let year=2019;year<=2025;year++){
 const rawBytes=fs.readFileSync(path.join(dir,year+'.raw.json')),raw=JSON.parse(rawBytes);
 const c=JSON.parse(fs.readFileSync(path.join(dir,year+'.candidate.json')));
 const ranks=JSON.parse(fs.readFileSync(path.join(dir,year+'.candidate-ranks.json')));
 assert.equal(c.sourceSha256,createHash('sha256').update(rawBytes).digest('hex'));
 const eligible=Object.entries(raw).filter(([id,r])=>!id.startsWith('TEAM_')&&Number.isFinite(r.pts_half_ppr)&&['QB','RB','WR','TE','DEF'].includes(year===2019&&id==='OAK'?'DEF':catalog[id]?.position));
 assert.equal(eligible.length,counts[year-2019]);assert.equal(c.players.length,eligible.length);assert.equal(ranks.length,eligible.length);
 const byId=new Map(ranks.map(r=>[r.playerId,r]));assert.equal(byId.size,eligible.length);
 for(const [id,r] of eligible){
  const p=byId.get(id),pos=year===2019&&id==='OAK'?'DEF':catalog[id].position;assert(p);
  assert.equal(p.position,pos);assert.equal(p.points,r.pts_half_ppr);assert.equal(p.games,r.gp);
  assert.equal(p.overallRank,1+eligible.filter(([,x])=>x.pts_half_ppr>r.pts_half_ppr).length);
  assert.equal(p.positionRank,1+eligible.filter(([other,x])=>(year===2019&&other==='OAK'?'DEF':catalog[other].position)===pos&&x.pts_half_ppr>r.pts_half_ppr).length);
 }
 console.log('PASS independent provider-default half-PPR rank parity '+year+' '+eligible.length);
}
