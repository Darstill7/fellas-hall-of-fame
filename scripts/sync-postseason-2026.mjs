import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,appendFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {stage} from './stage-2026-playoff-results.mjs';
import {validatePostseasonEvidence as validate} from './postseason-editorial-evidence.mjs';
import {rosterNames} from './prepare-weekly-domain-evidence.mjs';

const root='https://api.sleeper.app/v1/';
const leagueID='1340027406009761792';
const url=root+'league/'+leagueID;
const dir='data-integrity/postseason-editorial/';
const path=(week,status)=>dir+'2026-week'+week+'-'+status+'.json';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const projection='data/fellas-central-shitter-bowl-2026.json';
const run=(script,...args)=>execFileSync(process.execPath,['scripts/'+script+'.mjs',...args],{stdio:'inherit'});

export function nextPreview(final,bracket,rows,observedAt){
 validate(final);
 assert(final.status==='final'&&final.week<17);
 const week=final.week+1;
 const eligible=new Set([...final.byes,...final.titleGames.map(g=>g.winner)]);
 const round=bracket.filter(g=>g.r===week-14);
 const pairs=round.filter(g=>eligible.has(rosterNames.get(g.t1))||eligible.has(rosterNames.get(g.t2)));
 if(!pairs.length||pairs.some(g=>g.t1==null||g.t2==null))return null;
 const titleGames=[];
 for(const {t1,t2} of pairs){
  const home=rosterNames.get(t1),away=rosterNames.get(t2);
  assert(eligible.has(home)&&eligible.has(away)&&home!==away,'Ineligible next pairing');
  const teams=rows.filter(r=>r.roster_id===t1||r.roster_id===t2);
  if(teams.length<2||teams.some(r=>r.matchup_id==null))return null;
  assert.equal(new Set(teams.map(r=>r.roster_id)).size,2);
  const m=teams[0].matchup_id;
  assert(Number.isInteger(m)&&m===teams[1].matchup_id&&rows.filter(r=>r.matchup_id===m).length===2,'Next matchup disagrees with bracket');
  titleGames.push({home,away,homeScore:null,awayScore:null,winner:null});
 }
 if(titleGames.length<eligible.size/2)return null;
 const preview={...final,status:'preview',week,round:week===16?'semifinal':'final',observedAt,
  priorRounds:[...final.priorRounds,{week:final.week,games:final.titleGames}],titleGames,byes:[],
  evidence:[{label:'Week '+week+' pairings',url:url+'/matchups/'+week},
   {label:'Confirmed bracket',url:url+'/winners_bracket'},
   ...final.evidence.filter(e=>e.url.startsWith('https://github.com/'))]};
 validate(preview);
 return preview;
}

// Recheck earlier results on every pass. A correction requires adjudication.
export async function plan(get,readReceipt,now){
 const changes=[];
 const state=await get(root+'state/nfl');
 assert.equal(state.season,'2026');
 assert.equal(state.season_type,'regular');
 assert(Number.isInteger(state.week)&&state.week>=15&&state.week<=18,'Unexpected NFL clock');
 const league=await get(url);
 assert.equal(league.league_id,leagueID);
 assert.equal(league.season,'2026');
 assert.equal(league.settings.playoff_week_start,15);
 assert.equal(league.settings.playoff_teams,6);
 const bracket=await get(url+'/winners_bracket');
 assert(Array.isArray(bracket));
 const add=(doc)=>changes.push(doc);
 let prior;
 for(let w=15;w<=17;w++){
  let preview=readReceipt(w,'preview');
  const saved=readReceipt(w,'final');
  const rows=await get(url+'/matchups/'+w);
  assert(Array.isArray(rows));
  if(!preview){
   assert(prior&&!saved,'Missing reviewed opening or prior preview');
   preview=nextPreview(prior,bracket,rows,now);
   if(!preview)return {status:'PAIRINGS_PENDING',changes};
   add(preview);
  }
  validate(preview);
  assert.equal(preview.week,w);
  assert.equal(preview.status,'preview');
  if(w>=state.week){
   for(const game of preview.titleGames){
    const pair=rows.filter(r=>[game.home,game.away].includes(rosterNames.get(r.roster_id)));
    assert(pair.length===2&&new Set(pair.map(r=>r.roster_id)).size===2&&
      Number.isInteger(pair[0].matchup_id)&&pair[0].matchup_id===pair[1].matchup_id,
      'Current pairing differs from preview');
   }
   assert(!saved,'Clock precedes published result');
   return {status:'NOT_FINAL',changes};
  }
  let result;
  try{
   result=stage({week:w,state,league,bracket,matchups:rows,preview,observedAt:now}).candidate;
  }catch(error){
   if(saved||error.code!=='PENDING_WINNER')throw error;
   return {status:'BRACKET_PENDING',week:w,reason:error.message,changes:[]};
  }
  const summary=validate(result);
  if(w===17)assert.equal(summary.lowestCumulative.length,1,'Tied Shitter Bowl requires a ruling');
  if(saved){
   validate(saved);
   assert.equal(saved.status,'final');
   assert.equal(saved.week,w);
   for(const key of ['titleGames','shitterBowl','priorRounds','seeds','byes'])
    assert.deepEqual(saved[key],result[key],'Prior result changed: '+key);
  }else add(result);
  prior=saved||result;
 }
 return {status:'POSTSEASON_COMPLETE',changes};
}

export async function sync({probe=false,check=false}={}){
 run('verify-2026-season-close');
 run('build-2026-shitter-bowl','--check');
 const load=(week,status)=>existsSync(path(week,status))?read(path(week,status)):null;
 const get=async endpoint=>{
  const r=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert(r.ok,'Sleeper returned '+r.status+' for '+endpoint);
  return r.json();
 };
 const now=new Date().toISOString();
 const batch=await plan(get,load,now);
 if(batch.status==='BRACKET_PENDING'){
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### Publication held\n'+batch.reason+'\n');
  console.warn(batch.reason);
  assert(!check,'Cannot certify a candidate with pending winners');
 }
 if(check)assert(!batch.changes.length,'Candidate no longer covers current results');
 const files=batch.changes.map(d=>path(d.week,d.status));
 if(files.length&&!probe){
  await new Promise(resolve=>setTimeout(resolve,30000));
  assert.deepEqual(await plan(get,load,now),batch,'Unstable provider results');
  for(const d of batch.changes)writeFileSync(path(d.week,d.status),JSON.stringify(d,null,2)+'\n',{flag:'wx'});
  run('build-2026-shitter-bowl');
  run('build-2026-shitter-bowl','--check');
  run('verify-2026-season-close');
  files.push(projection);
 }
 const status=files.length?(probe?'WOULD_STAGE':'VERIFIED_CANDIDATE'):batch.status;
 const report={status,week:read(projection).throughWeek,files,providerStatus:batch.status};
 console.log(JSON.stringify(report));
 if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'status='+status+'\n');
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### '+status+'\n'+files.join('\n')+'\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const mode=process.argv[2];
 assert(['--probe','--stage','--check'].includes(mode));
 await sync({probe:mode==='--probe',check:mode==='--check'});
}
