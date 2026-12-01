import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const league='668633299786244096',year=2021;
const games=[];
for(const week of [14,15,16]){
 const path=process.argv[2]+'/2021-week'+week+'.json';
 const raw=fs.readFileSync(path),rows=JSON.parse(raw);
 assert(Array.isArray(rows)&&rows.length===10,'Expected ten matchup rosters W'+week);
 assert.equal(new Set(rows.map(r=>r.roster_id)).size,10);
 const teams=rows.map(r=>{
  assert(Array.isArray(r.starters)&&Array.isArray(r.starters_points)&&r.starters.length===r.starters_points.length,'Missing starter detail W'+week);
  assert(Number.isFinite(r.points)&&r.starters_points.every(Number.isFinite));
  const starts=r.starters.map((id,i)=>({playerId:String(id),points:r.starters_points[i]}));
  assert.equal(new Set(starts.filter(s=>s.playerId!=='0').map(s=>s.playerId)).size,starts.filter(s=>s.playerId!=='0').length);
  const sum=starts.reduce((n,s)=>n+s.points,0);
  return {roster:String(r.roster_id),points:r.points,matchupId:r.matchup_id,starts,scoreReconciled:Math.abs(sum-r.points)<.011};
 });
 games.push({year,week,source:'https://api.sleeper.app/v1/league/'+league+'/matchups/'+week,sha256:crypto.createHash('sha256').update(raw).digest('hex'),teams});
}
fs.writeFileSync(process.argv[3],JSON.stringify({schema:'fellas-2021-postseason-provider-receipts-v1',games},null,2)+'\n');
console.log('Recovered 2021 provider playoff receipts: '+games.reduce((n,g)=>n+g.teams.length,0)+' roster weeks; '+games.reduce((n,g)=>n+g.teams.filter(t=>t.scoreReconciled).length,0)+' score-reconciled');
