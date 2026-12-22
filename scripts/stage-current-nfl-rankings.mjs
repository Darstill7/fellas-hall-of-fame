// Completed-week-only provider evidence. No live aggregate or canonical writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {rankSeason,positions} from '../platform/nfl-season-rankings.mjs';
const dir=process.argv[2];assert(dir);
const approved=JSON.parse(await fs.readFile('data/fellas-central-certified-matchup-records-v1.json'));
const {year}=approved.coverage;
let {throughWeek}=approved.coverage;
const research=process.argv[3]==='--draft-extension';
assert.equal(year,2026);assert(Number.isInteger(throughWeek)&&throughWeek>=1&&throughWeek<=14);
await fs.mkdir(dir,{recursive:true});
async function get(url,name){const res=await fetch(url,{signal:AbortSignal.timeout(60000)});assert(res.ok,url+' HTTP '+res.status);const bytes=Buffer.from(await res.arrayBuffer());await fs.writeFile(path.join(dir,name),bytes);return {raw:JSON.parse(bytes),sha256:createHash('sha256').update(bytes).digest('hex')}}
const identity=await get('https://api.sleeper.app/v1/players/nfl','identity.raw.json');
const state=await get('https://api.sleeper.app/v1/state/nfl','state.raw.json');
assert.equal(Number(state.raw.season),year);if(research){
 assert.equal(throughWeek,14);
 const week=Number(state.raw.week);
 assert(Number.isInteger(week)&&week>=1);
 throughWeek=state.raw.season_type==='post'?18:Math.min(18,week-1);
 assert(['regular','post'].includes(state.raw.season_type));
 const installed=JSON.parse(await fs.readFile('data/fellas-draft-extension-2026.json'));
 if(throughWeek<=Math.max(14,installed.throughWeek))process.exit(0);
}else assert(Number(state.raw.week)>throughWeek,'Approved cutoff is not earlier than current NFL week');
const totals=new Map(),sources=[],coverageErrors=[],defenseParity=[],zeroDefense=[],offenseParity=[],zeroOffense=[],unresolvedOffense=[];
 // Candidate default scoring formula; accept only if every explicit defense total agrees.
 const defenseWeights={sack:1,int:2,fum_rec:2,def_st_fum_rec:1,safe:2,blk_kick:2,def_td:6,def_st_td:6,ff:1,def_st_ff:1,pts_allow_0:10,pts_allow_1_6:7,pts_allow_7_13:4,pts_allow_14_20:1,pts_allow_28_34:-1,pts_allow_35p:-4};
 const defenseScore=r=>Object.entries(defenseWeights).reduce((sum,[key,weight])=>sum+(r[key]??0)*weight,0);
 
// Candidate offensive default scoring. Verify against every explicit score before accepting omissions.
const offenseWeights={pass_yd:0.04,pass_td:4,pass_int:-1,pass_2pt:2,rush_yd:0.1,rush_td:6,rush_2pt:2,rec:0.5,rec_yd:0.1,rec_td:6,rec_2pt:2,fum_lost:-2,fum_rec_td:6,st_td:6,st_ff:1,st_fum_rec:1};
const offenseScore=r=>Math.round(Object.entries(offenseWeights).reduce((sum,[key,w])=>sum+(r[key]??0)*w,0)*100)/100;
let first=1;
if(research){
 const base=JSON.parse(await fs.readFile('data-integrity/nfl-season-scoring/2026.json'));
 assert.equal(base.throughWeek,14);
 rankSeason(base);
 sources.push(...base.sources);
 for(const p of base.players)totals.set(p.playerId,{playerId:p.playerId,position:p.position,cents:Math.round(100*p.points),games:p.games});
 first=15;
}
for(let week=first;week<=throughWeek;week++){
 const url='https://api.sleeper.app/v1/stats/nfl/regular/'+year+'/'+week;
 const {raw,sha256}=await get(url,'week-'+week+'.raw.json');
 assert(raw&&typeof raw==='object'&&!Array.isArray(raw));
 let defenses=0,eligible=0;
 const defenseRows=Object.entries(raw).filter(([id])=>identity.raw[id]?.position==='DEF');
 console.log('WEEK DEFENSE AUDIT '+JSON.stringify({week,rows:defenseRows.map(([id,r])=>({id,gp:r?.gp??null,half:r?.pts_half_ppr??null,standard:r?.pts_std??null,ppr:r?.pts_ppr??null,fields:Object.keys(r??{}).length})),missing:Object.keys(identity.raw).filter(id=>identity.raw[id]?.position==='DEF'&&!Object.hasOwn(raw,id))}));
 for(const [id,r] of Object.entries(raw)){
  if(id.startsWith('TEAM_'))continue;
  if(!Number.isFinite(r?.pts_half_ppr)&&!(positions.includes(identity.raw[id]?.position)&&r?.gp===1))continue;
  const pos=identity.raw[id]?.position;assert(pos,'Unknown scoring identity '+id);
  if(!positions.includes(pos))continue;
  assert.equal(r.gp,1,'Unexpected games played '+week+' '+id);
  let points=r.pts_half_ppr;
  if(pos==='DEF'){
   const computed=defenseScore(r);
   if(Number.isFinite(points)){defenseParity.push({week,id,actual:points,computed});}
   else if(computed===0&&r.pos_rank_std===999&&r.pos_rank_ppr===999&&r.pos_rank_half_ppr===999&&!Object.hasOwn(r,'pts_std')&&!Object.hasOwn(r,'pts_ppr')){points=0;zeroDefense.push({week,id,computed});}
   else continue;
   defenses++;
  }else{
   const computed=offenseScore(r);
   if(Number.isFinite(points))offenseParity.push({week,id,actual:points,computed,...(Math.round(points*100)!==Math.round(computed*100)?{stats:r}: {})});
   else if(computed===0&&r.pos_rank_half_ppr===999&&!Object.hasOwn(r,'pts_half_ppr')){points=0;zeroOffense.push({week,id});}
   else{unresolvedOffense.push({week,id,computed,stats:r});continue;}
  }
  eligible++;
  const p=totals.get(id)??{playerId:id,position:pos,cents:0,games:0};
  assert.equal(p.position,pos);p.cents+=Math.round(points*100);p.games++;totals.set(id,p);
 }
 const played=defenseRows.filter(([,r])=>r?.gp===1);
 const omitted=played.filter(([id,r])=>!Number.isFinite(r.pts_half_ppr)&&!zeroDefense.some(z=>z.week===week&&z.id===id));
 if(played.length<26||played.length>32||played.length%2!==0||omitted.length){
  coverageErrors.push({week,played:played.length,scored:defenses,omitted:omitted.map(([id,r])=>({id,stats:r}))});
 }
 console.log('DEFENSE COVERAGE '+JSON.stringify({week,played:played.length,scored:defenses,omitted:omitted.map(([id])=>id)}));
 if(research)assert.equal(defenses,32,'Expected all teams after Week 14');
 assert(eligible>=200,'Incomplete eligible population '+week);
 sources.push({week,url,sha256,eligible,defenses});
}
const offensiveMismatches=offenseParity.filter(r=>Math.round(r.actual*100)!==Math.round(r.computed*100));
await fs.writeFile(path.join(dir,'offense-parity.json'),JSON.stringify({checked:offenseParity.length,mismatches:offensiveMismatches,zeroOffense,unresolvedOffense},null,2)+'\n');
console.log('OFFENSE PARITY '+JSON.stringify({checked:offenseParity.length,mismatchCount:offensiveMismatches.length,sample:offensiveMismatches.slice(0,20),zeroCount:zeroOffense.length,unresolvedCount:unresolvedOffense.length,sampleUnresolved:unresolvedOffense.slice(0,5)}));
assert.equal(offensiveMismatches.length,0,'Offense scoring formula must match provider');
assert.equal(unresolvedOffense.length,0,'Unresolved offensive zero-point observations');
const mismatches=defenseParity.filter(r=>r.actual!==r.computed);
 await fs.writeFile(path.join(dir,'defense-parity.json'),JSON.stringify({checked:defenseParity.length,mismatches,zeroDefense},null,2)+'\n');
 console.log('DEFENSE PARITY '+JSON.stringify({checked:defenseParity.length,mismatches,zeroDefense}));
 assert.equal(mismatches.length,0,'Default defense formula must reconcile every explicit provider score');
 await fs.writeFile(path.join(dir,'coverage-errors.json'),JSON.stringify(coverageErrors,null,2)+'\n');
console.log('COVERAGE ERRORS '+JSON.stringify(coverageErrors));
assert.equal(coverageErrors.length,0,'Unresolved defense scoring coverage; review all weeks before ranking');
const receipt={schema:'fellas-nfl-season-scoring-v1',population:'all-eligible-nfl-players',scoring:'half-ppr',year,throughWeek,complete:research&&throughWeek===18,source:'Sleeper weekly regular-season statistics; default half-PPR',sources,identitySha256:identity.sha256,players:[...totals.values()].map(({cents,...p})=>({...p,points:cents/100})).sort((a,b)=>a.playerId.localeCompare(b.playerId))};
const ranks=rankSeason(receipt);
await fs.writeFile(path.join(dir,'current.candidate.json'),JSON.stringify(receipt,null,2)+'\n');
await fs.writeFile(path.join(dir,'current.candidate-ranks.json'),JSON.stringify(ranks,null,2)+'\n');
console.log(JSON.stringify({year,throughWeek,count:ranks.length,sources,leaders:[...ranks].sort((a,b)=>a.overallRank-b.overallRank).slice(0,12)},null,2));
