// Completed-week-only provider evidence. No live aggregate or canonical writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rankSeason,positions} from '../platform/nfl-season-rankings.mjs';
const dir=process.argv[2];assert(dir);
const approved=JSON.parse(await fs.readFile('data/fellas-central-certified-matchup-records-v1.json'));
const {year,throughWeek}=approved.coverage;
assert.equal(year,2026);assert(Number.isInteger(throughWeek)&&throughWeek>=1&&throughWeek<=14);
await fs.mkdir(dir,{recursive:true});
async function get(url,name){const res=await fetch(url,{signal:AbortSignal.timeout(60000)});assert(res.ok,url+' HTTP '+res.status);const bytes=Buffer.from(await res.arrayBuffer());await fs.writeFile(path.join(dir,name),bytes);return {raw:JSON.parse(bytes),sha256:createHash('sha256').update(bytes).digest('hex')}}
const identity=await get('https://api.sleeper.app/v1/players/nfl','identity.raw.json');
const state=await get('https://api.sleeper.app/v1/state/nfl','state.raw.json');
assert.equal(Number(state.raw.season),year);assert(Number(state.raw.week)>throughWeek,'Approved cutoff is not earlier than current NFL week');
const totals=new Map(),sources=[],coverageErrors=[];
for(let week=1;week<=throughWeek;week++){
 const url='https://api.sleeper.app/v1/stats/nfl/regular/'+year+'/'+week;
 const {raw,sha256}=await get(url,'week-'+week+'.raw.json');
 assert(raw&&typeof raw==='object'&&!Array.isArray(raw));
 let defenses=0,eligible=0;
 const defenseRows=Object.entries(raw).filter(([id])=>identity.raw[id]?.position==='DEF');
 console.log('WEEK DEFENSE AUDIT '+JSON.stringify({week,rows:defenseRows.map(([id,r])=>({id,gp:r?.gp??null,half:r?.pts_half_ppr??null,standard:r?.pts_std??null,ppr:r?.pts_ppr??null,fields:Object.keys(r??{}).length})),missing:Object.keys(identity.raw).filter(id=>identity.raw[id]?.position==='DEF'&&!Object.hasOwn(raw,id))}));
 for(const [id,r] of Object.entries(raw)){
  if(id.startsWith('TEAM_')||!Number.isFinite(r?.pts_half_ppr))continue;
  const pos=identity.raw[id]?.position;assert(pos,'Unknown scoring identity '+id);
  if(!positions.includes(pos))continue;
  assert.equal(r.gp,1,'Unexpected games played '+week+' '+id);
  if(pos==='DEF')defenses++;
  eligible++;
  const p=totals.get(id)??{playerId:id,position:pos,cents:0,games:0};
  assert.equal(p.position,pos);p.cents+=Math.round(r.pts_half_ppr*100);p.games++;totals.set(id,p);
 }
 const played=defenseRows.filter(([,r])=>r?.gp===1);
 const omitted=played.filter(([,r])=>!Number.isFinite(r.pts_half_ppr));
 if(played.length<26||played.length>32||played.length%2!==0||omitted.length){
  coverageErrors.push({week,played:played.length,scored:defenses,omitted:omitted.map(([id,r])=>({id,stats:r}))});
 }
 console.log('DEFENSE COVERAGE '+JSON.stringify({week,played:played.length,scored:defenses,omitted:omitted.map(([id])=>id)}));
 assert(eligible>=200,'Incomplete eligible population '+week);
 sources.push({week,url,sha256,eligible,defenses});
}
await fs.writeFile(path.join(dir,'coverage-errors.json'),JSON.stringify(coverageErrors,null,2)+'\n');
console.log('COVERAGE ERRORS '+JSON.stringify(coverageErrors));
assert.equal(coverageErrors.length,0,'Unresolved defense scoring coverage; review all weeks before ranking');
const receipt={schema:'fellas-nfl-season-scoring-v1',population:'all-eligible-nfl-players',scoring:'half-ppr',year,throughWeek,complete:false,source:'Sleeper weekly regular-season statistics; default half-PPR',sources,identitySha256:identity.sha256,players:[...totals.values()].map(({cents,...p})=>({...p,points:cents/100})).sort((a,b)=>a.playerId.localeCompare(b.playerId))};
const ranks=rankSeason(receipt);
await fs.writeFile(path.join(dir,'current.candidate.json'),JSON.stringify(receipt,null,2)+'\n');
await fs.writeFile(path.join(dir,'current.candidate-ranks.json'),JSON.stringify(ranks,null,2)+'\n');
console.log(JSON.stringify({year,throughWeek,count:ranks.length,sources,leaders:[...ranks].sort((a,b)=>a.overallRank-b.overallRank).slice(0,12)},null,2));
