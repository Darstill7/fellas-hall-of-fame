import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {sources,collect} from './build-gm-weeks.mjs';
import {replay} from './gm-weekly.mjs';
import {gzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
const inputs=sources(),cache=new Map();
async function get(path){
 if(cache.has(path)) return cache.get(path);
 for(let n=1;n<=3;n++)try{
  const r=await fetch('https://api.sleeper.app/v1/'+path,{signal:AbortSignal.timeout(45000)});
  if(!r.ok)throw Error(path+' '+r.status);
  const d=await r.json();cache.set(path,d);return d;
 }catch(err){if(n===3)throw err;await delay(1500*n)}
}
let next=inputs.gmEvidenceV1.seasons[2025].rules.leagueId;
let failures=0;
for(let year=2024;year>=2020;year--){
 const leagueId=(await get('league/'+next)).previous_league_id;
 assert(/^\d+$/.test(leagueId));next=leagueId;
 try{
 const league=await get('league/'+leagueId);
 const draft=await get('draft/'+league.draft_id);
 const raw=await get('draft/'+league.draft_id+'/picks');
 const rules={leagueId,firstTuesday:({2020:'2020-09-08',2021:'2021-09-07',2022:'2022-09-06',2023:'2023-09-05',2024:'2024-09-03'})[year],
  weeks:league.settings.playoff_week_start-1,teams:10,rounds:15,keepersPerTeam:0,starterSlots:9,draftEnd:draft.last_picked};
 const managers=['','Stilly',year===2024?'JMid':'Evans','Thommy','Stew',year===2024?'Scott':'Koble','Mitch','Tony','Stover','Kuhl','Birch'];
 const picks=raw.map(p=>{
  assert(!p.is_keeper);
  return {year,manager:managers[p.roster_id],roster:String(p.roster_id),provider:'sleeper',round:p.round,overall:p.pick_no,
   playerId:p.player_id,keeper:false,receipt:{playerName:[p.metadata.first_name,p.metadata.last_name].filter(Boolean).join(' ')||p.player_id}};
 });
 inputs.draftReceipts.rows.push(...picks);
 const evidence=inputs.gmEvidenceV1.seasons[year]={rules,positions:Object.fromEntries(raw.map(p=>[p.player_id,p.metadata.position])),
 market:Object.fromEntries(picks.map(p=>[p.playerId,null])),trades:{},injuries:{}};
 const weeks=await collect(inputs,year,rules.weeks,get);
 const players=await get('players/nfl'),names={};
 for(const week of weeks){
  for(const g of week.games)g.playerPoints=Object.fromEntries(g.starters.map(id=>[id,g.playerPoints[id]]));
  for(const e of week.events)for(const id of Object.keys(e.adds))names[id]=players[id]?.full_name||id;
 }
 const json=JSON.stringify({picks,evidence,weeks,names});
 writeFileSync('gm-history-'+year+'.json',json);
 const encoded=gzipSync(json).toString('base64');
 for(const part of encoded.match(/.{1,3000}/g))console.log('GM_DATA_'+year+' '+part);
 console.log(year,replay(inputs,year,weeks).at(-1).coverage.starts);
 }catch(err){failures++;console.error(year,String(err).slice(0,600))}
}
assert.equal(failures,0);
