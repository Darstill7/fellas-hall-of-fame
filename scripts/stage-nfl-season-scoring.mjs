// Provider discovery only. Raw evidence stays outside canonical data until independently reviewed.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const out=process.argv[2];if(!out)throw Error('Output directory required');
await fs.mkdir(out,{recursive:true});
const report=[];
const identityUrl='https://api.sleeper.app/v1/players/nfl';
const identityResponse=await fetch(identityUrl,{signal:AbortSignal.timeout(60000)});
if(!identityResponse.ok)throw Error('Identity HTTP '+identityResponse.status);
const identityBytes=Buffer.from(await identityResponse.arrayBuffer()),identity=JSON.parse(identityBytes);
if(!identity||Array.isArray(identity)||Object.keys(identity).length<5000)throw Error('Incomplete identity catalog');
const catalog=Object.fromEntries(Object.entries(identity).map(([id,p])=>[id,{position:p.position??null,full_name:p.full_name??null,fantasy_positions:p.fantasy_positions??[]}]));
await fs.writeFile(path.join(out,'identity.json'),JSON.stringify(catalog));
console.log('IDENTITY '+JSON.stringify({url:identityUrl,count:Object.keys(catalog).length,sha256:createHash('sha256').update(identityBytes).digest('hex')}));
for(let year=2019;year<=2026;year++){
 const url='https://api.sleeper.app/v1/stats/nfl/regular/'+year;
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer()),raw=JSON.parse(bytes);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Expected player-keyed object');
  const rows=Object.entries(raw),scored=rows.filter(([,r])=>Number.isFinite(r?.pts_half_ppr));
  await fs.writeFile(path.join(out,year+'.raw.json'),bytes);
  report.push({year,url,sha256:createHash('sha256').update(bytes).digest('hex'),rows:rows.length,halfPprRows:scored.length,fields:[...new Set(rows.flatMap(([,r])=>Object.keys(r??{})))].sort(),sample:scored.slice(0,3).map(([id,r])=>({id,pts_half_ppr:r.pts_half_ppr,gp:r.gp})),identityCoverage:{teamAggregate:scored.filter(([id])=>id.startsWith('TEAM_')).length,positions:Object.fromEntries(['QB','RB','WR','TE','DEF','K','other','unmatched'].map(pos=>[pos,scored.filter(([id])=>!id.startsWith('TEAM_')&&(catalog[id]?(['QB','RB','WR','TE','DEF','K'].includes(catalog[id].position)?catalog[id].position:'other'):'unmatched')===pos).length])),unmatched:scored.filter(([id])=>!id.startsWith('TEAM_')&&!catalog[id]).map(([id,r])=>({id,points:r.pts_half_ppr,games:r.gp}))},status:'unreviewed'});
 }catch(e){report.push({year,url,status:'unavailable',error:String(e)})}
}
await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(!report.some(r=>r.halfPprRows>0))process.exitCode=1;
