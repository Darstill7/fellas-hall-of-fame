// Source-backed draft and waiver evidence; never infer pick order, failed-claim causes or skill.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
export function loadHistoricalReceipts(identity){
 const sources={},read=path=>{const bytes=fs.readFileSync(path);sources[path]=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');return JSON.parse(bytes.toString('utf8'))};
 const owners=new Map(identity.map(r=>[r.year+':'+r.roster,r.manager]));
 const espn=read('data/espn_draft_boards_named_2016_2019.json'),crosswalk=read('data/espn_draft_player_identity_2016_2019.json');
 const draft=[],espnOwners=new Map();
 for(const [y,s] of Object.entries(espn.seasons)){
  const year=Number(y);assert.equal(s.playerPicks.length,s.teams*s.rounds);
  for(const p of s.playerPicks){
   const roster=String(p.espnTeamId),key=year+':'+roster;
   if(espnOwners.has(key))assert.equal(espnOwners.get(key),p.manager);
   espnOwners.set(key,p.manager);
   assert(crosswalk.players[String(p.espnPlayerId)],'Missing ESPN player identity');
   assert.equal(typeof p.player,'string');
   if(p.pickOrderVerified){assert(Number.isInteger(p.overall)&&Number.isInteger(p.round)&&Number.isInteger(p.roundPick))}
   else {assert.equal(p.overall,null);assert.equal(p.round,null);assert.equal(p.roundPick,null);assert(Number.isInteger(p.sourceRow))}
   draft.push({provider:'espn',year,receiptKey:String(p.pickOrderVerified?p.overall:p.sourceRow),roster,manager:p.manager,playerId:String(p.espnPlayerId),overall:p.overall,round:p.round,keeper:null,pickOrderVerified:p.pickOrderVerified,payload:p});
  }
 }
 assert.equal(draft.length,espn.coverage.totalSelections);
 assert.equal(draft.filter(r=>r.pickOrderVerified).length,espn.coverage.verifiedSelectionOrderPicks);
 const provider2025=read('data-integrity/fellas-2025-provider-draft-pick-ids-v1.json');
 assert.equal(provider2025.source.year,2025);
 for(const p of provider2025.picks){
  const roster=String(p.teamId),manager=owners.get('2025:'+roster);assert(manager,'Unknown 2025 draft owner');
  assert(Number.isInteger(p.overall)&&Number.isInteger(p.round)&&typeof p.isKeeper==='boolean'&&p.playerId);
  draft.push({provider:'sleeper',year:2025,receiptKey:String(p.overall),roster,manager,playerId:String(p.playerId),overall:p.overall,round:p.round,keeper:p.isKeeper,pickOrderVerified:true,payload:p});
 }
 const provider2026=read('data/fellas_2026_sleeper_draft_board_verified_v1.json');
 assert.equal(provider2026.year,2026);assert.equal(provider2026.status,'complete');
 assert.equal(provider2026.picks.length,provider2026.rounds*provider2026.teams);
 for(const p of provider2026.picks){
  const roster=String(p.rosterId),manager=owners.get('2026:'+roster);
  assert(manager&&manager===p.manager,'2026 draft manager mismatch');
  assert(Number.isInteger(p.overall)&&Number.isInteger(p.round)&&typeof p.keeper==='boolean'&&p.playerId);
  draft.push({provider:'sleeper',year:2026,receiptKey:String(p.overall),roster,manager,playerId:String(p.playerId),overall:p.overall,round:p.round,keeper:p.keeper,pickOrderVerified:true,payload:p});
 }
 const claims=[],coverage=[];
 for(let year=2020;year<=2026;year++){
  const file=read('data-integrity/faab-provider-receipts-'+year+'.json');
  assert.equal(file.year,year);assert.equal(file.issues.length,0);
  assert(file.weeks.every((w,i)=>w.week===i+1&&w.ok===true));
  let complete=0,failed=0,spend=0;
  for(const r of file.receipts){
   assert.equal(r.type,'waiver');assert(['complete','failed'].includes(r.status));assert(Number.isSafeInteger(r.bid)&&r.bid>=0);
   assert(Number.isInteger(r.week)&&r.week>=1&&r.week<=file.weeks.length);
   assert(Array.isArray(r.rosterIds)&&r.rosterIds.length&&Array.isArray(r.playerIds));
   const managers=r.rosterIds.map(roster=>{const m=owners.get(year+':'+roster);assert(m,'Unresolved waiver owner '+year+':'+roster);return m});
   if(r.status==='complete'){complete++;spend+=r.bid}else{failed++;assert(!r.archived)}
   claims.push({year,id:r.id,week:r.week,status:r.status,bid:r.bid,managers,payload:r});
  }
  assert.equal(complete,file.outcomeSummary.completedClaims);assert.equal(failed,file.outcomeSummary.failedClaims);assert.equal(spend,file.outcomeSummary.completedSpend);
  coverage.push({year,throughWeek:file.weeks.length,complete,failed,spend,scope:'Archived provider waiver receipts only; not all transactions'});
 }
 const acquisitions=[],acquisitionCoverage=[];
 for(let year=2020;year<=2026;year++){
  const archive=read('data/acquisitions_'+year+'.json');
  assert.equal(archive.year,year);assert(archive.weeks.every((w,i)=>w.week===i+1));
  const seen=new Set();
  for(const w of archive.weeks)for(const r of w.tx){
   assert(!seen.has(r.id),'Duplicate archived acquisition '+r.id);seen.add(r.id);
   assert(['add','waiver'].includes(r.type));assert.equal(r.week,w.week);
   assert(Array.isArray(r.players)&&r.players.length&&Array.isArray(r.teamIds)&&r.teamIds.length===1);
   const roster=String(r.teamIds[0]),manager=owners.get(year+':'+roster);assert(manager,'Unknown acquisition owner');
   const claim=claims.find(c=>c.year===year&&c.id===r.id);
   if(r.type==='waiver'){
    assert(claim&&claim.status==='complete','Missing successful waiver receipt '+r.id);
    assert(claim.managers.includes(manager)&&claim.payload.playerIds.every(id=>r.players.some(p=>String(p.id)===String(id))));
   }
   acquisitions.push({year,id:r.id,week:r.week,type:r.type,roster,manager,bid:claim?.bid??null,payload:r});
  }
  acquisitionCoverage.push({year,throughWeek:archive.weeks.at(-1).week,count:seen.size,scope:'Archived additions and successful waivers; not full transaction or drop history'});
 }
 const {seasons,...espnMetadata}=espn;
 const espnSeasonMetadata=Object.fromEntries(Object.entries(seasons).map(([year,s])=>{const {playerPicks,...rest}=s;return [year,rest]}));
 return {sources,draft,claims,coverage,acquisitions,acquisitionCoverage,espnMetadata,espnSeasonMetadata,espnOwners:[...espnOwners].map(([key,manager])=>{const [year,roster]=key.split(':');return {year:Number(year),roster,manager}})};
}
