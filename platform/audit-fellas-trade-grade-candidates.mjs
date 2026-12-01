import fs from 'node:fs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buildCandidates,aggregateCandidates,buildHeadToHead,buildBangers,attachCashScenarios,buildSeasonManagerCandidates,buildCandidateReview} from './trade-grade-candidates.mjs';
import {readTradeGradeSource} from './trade-grade-sources.mjs';
const db=new DatabaseSync('data-integrity/fellas-central-v1.sqlite',{readOnly:true});
const read=p=>readTradeGradeSource(db,p);
const dir='data-integrity/trade-grading-v2/';
const evidence=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const post=[];
for(const s of read(dir+'2023-2025-postseason-calibration-audit.json').seasons)for(const r of s.rows)post.push({id:r.trade,manager:r.manager,bracketPoints:r.bracketPoints,reconciled:r.reconciled,sensitiveCount:r.sensitiveWins?.length??null,source:'archived postseason audit'});
for(const r of read(dir+'2024-championship-bracket-calibration-audit.json').rows)if(!post.some(p=>p.id===r.trade&&p.manager===r.manager))post.push({id:r.trade,manager:r.manager,bracketPoints:r.bracketPoints,sensitiveCount:r.sensitiveWins?.length??null,source:'2024 bracket audit'});
for(const r of read(dir+'2021-tony-postseason-evidence.json').rows)post.push({id:r.tradeId,manager:r.manager,bracketPoints:r.observedPlayoffPoints,reconciled:false,sensitiveCount:null,source:'partial Tony championship evidence'});
const games=db.prepare('SELECT year,week,home,away,home_score AS homeScore,away_score AS awayScore,stage FROM matchup').all();const earlyStarters=db.prepare('SELECT year,week,roster,player_id AS playerId,points FROM starter WHERE year<=2022 AND week=14').all();const titleGames=db.prepare('SELECT m.year,m.week,m.home,m.away,m.home_score AS homeScore,m.away_score AS awayScore,c.round FROM championship_matchup c JOIN matchup m ON m.id=c.matchup_id WHERE m.year>=2020').all();
// A complete title bracket proves no title-bracket participation for a manager,
// even where their consolation starter evidence is absent. Do not infer zero
// playoff production for participants with missing player-level evidence.
const bracketYears=new Set(titleGames.map(g=>g.year));
for(const r of evidence.rows){if(!bracketYears.has(r.year)||r.provisional)continue;const games=titleGames.filter(g=>g.year===r.year&&(g.home===r.manager||g.away===r.manager));const old=post.find(p=>p.id===r.id&&p.manager===r.manager);if(!games.length){if(old){assert.equal(old.bracketPoints,0,'Nonparticipant reported title points '+r.id+'/'+r.manager);old.sensitiveCount=0;old.titleCoverage='VERIFIED_NONPARTICIPANT';}else post.push({id:r.id,manager:r.manager,bracketPoints:0,reconciled:true,sensitiveCount:0,titleCoverage:'VERIFIED_NONPARTICIPANT',source:'Central championship bracket: manager did not participate'});}}

// Early archive contains full Week 14 starter lineups for 2020/21.
// Add observed opening-round contributions, keeping later missing rounds explicit.
for(const r of evidence.rows.filter(r=>r.year<=2021)){
 const played=titleGames.filter(g=>g.year===r.year&&(g.home===r.manager||g.away===r.manager));
 const eligible=played.filter(g=>g.week===14);
 if(!eligible.length)continue;
 const old=post.find(p=>p.id===r.id&&p.manager===r.manager);
 const starts=earlyStarters.filter(p=>p.year===r.year&&p.roster===r.roster&&r.assets.some(a=>a.playerId===p.playerId&&(a.exitWeek===null||a.exitWeek>14)));
 const ambiguous=earlyStarters.filter(p=>p.year===r.year&&p.roster===r.roster&&r.assets.some(a=>a.playerId===p.playerId&&a.exitWeek===14));
 const pts=Math.round(starts.reduce((n,p)=>n+p.points,0)*100)/100;
 const game=eligible[0],margin=game.home===r.manager?game.homeScore-game.awayScore:game.awayScore-game.homeScore;
 const sensitive=margin>0&&pts>=margin?1:0;
 const complete=played.every(g=>g.week===14)&&!ambiguous.length;
 const detail={week:14,round:game.round,points:pts,starts:starts.map(p=>({playerId:p.playerId,points:p.points})),margin,ambiguousStarts:ambiguous.length};
 if(old){old.openingRoundEvidence=detail;old.bracketPoints=Math.round((old.bracketPoints+pts)*100)/100;old.sensitiveCount=old.sensitiveCount===null?null:old.sensitiveCount+sensitive;}
 else post.push({id:r.id,manager:r.manager,bracketPoints:pts,reconciled:complete,sensitiveCount:complete?sensitive:null,openingRoundEvidence:detail,source:'Central Week 14 starter archive; later rounds unavailable where applicable'});
}

// Bound possible margin-sensitive wins by actual verified wins, not rounds played.
for(const r of evidence.rows.filter(r=>!r.provisional)){
 const wins=titleGames.filter(g=>g.year===r.year&&((g.home===r.manager&&g.homeScore>g.awayScore)||(g.away===r.manager&&g.awayScore>g.homeScore)));
 let p=post.find(p=>p.id===r.id&&p.manager===r.manager);
 if(!p){p={id:r.id,manager:r.manager,bracketPoints:null,reconciled:false,sensitiveCount:null,source:'Central bracket outcome; player contribution unavailable'};post.push(p);}
 p.maxSensitiveCount=Math.min(2,wins.length);
 if(!wins.length){p.sensitiveCount=0;p.titleMarginCoverage='VERIFIED_NO_TITLE_BRACKET_WINS';}
}
const norm=n=>n.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(jr|sr|iii|ii)$/,'');
const championBoxes=read('data/championship_player_boxscores_2020_2025_v1.json').games;
for(const r of evidence.rows.filter(r=>r.year===2021&&r.manager==='Tony')){
 const played=titleGames.filter(g=>g.year===r.year&&(g.home===r.manager||g.away===r.manager));
 const boxes=championBoxes.filter(g=>g.year===r.year&&g.champion===r.manager);
 if(!played.length||!played.every(g=>boxes.some(b=>b.week===g.week)))continue;
 if(r.assets.some(a=>a.exitWeekBasis==='CALENDAR_ESTIMATE'||a.exitWeek===null&&a.exitWeekBasis!=='NO_RECORDED_EXIT'||played.some(g=>a.exitWeek===g.week)))continue;
 const weeks=played.map(g=>{const box=boxes.find(b=>b.week===g.week);const margin=g.home===r.manager?g.homeScore-g.awayScore:g.awayScore-g.homeScore;
 assert(Math.abs(box.score-(g.home===r.manager?g.homeScore:g.awayScore))<.011,'Champion boxscore mismatch');
 const eligible=r.assets.filter(a=>a.exitWeek===null||a.exitWeek>g.week);
 const starts=box.starters.filter(s=>eligible.some(a=>norm(a.name)===norm(s.name)));
 const points=Math.round(starts.reduce((n,s)=>n+s.points,0)*100)/100;
 return {week:g.week,points,margin,starts};
 });
 const p=post.find(p=>p.id===r.id&&p.manager===r.manager);if(!p)continue;
 p.bracketPoints=Math.round(weeks.reduce((n,w)=>n+w.points,0)*100)/100;
 p.sensitiveCount=weeks.filter(w=>w.margin>0&&w.points>=w.margin).length;
 p.reconciled=true;p.titleCoverage='COMPLETE_CHAMPION_BOXES';p.weeks=weeks;p.source='Archived full champion starting lineups matched to continuous trade ownership and verified central title games';
}
// Optional newly recovered provider receipts are staging evidence, not a live runtime fetch.
{
 const recovered=read('data-integrity/trade-grading-v2/2021-postseason-provider-receipts-v1.json');
 for(const r of evidence.rows.filter(r=>r.year===2021)){
  const played=titleGames.filter(g=>g.year===r.year&&(g.home===r.manager||g.away===r.manager));
  if(!played.length)continue;
  if(r.assets.some(a=>a.exitWeekBasis==='CALENDAR_ESTIMATE'||played.some(g=>a.exitWeek===g.week)))continue;
  const weeks=[];
  for(const g of played){
   const team=recovered.games.find(w=>w.week===g.week)?.teams.find(t=>t.roster===String(r.roster));
   const score=g.home===r.manager?g.homeScore:g.awayScore;
   if(!team?.scoreReconciled||Math.abs(team.points-score)>.011)continue;
   const eligible=r.assets.filter(a=>a.exitWeek===null||a.exitWeek>g.week);
   const starts=team.starts.filter(s=>eligible.some(a=>a.playerId===s.playerId));
   weeks.push({week:g.week,margin:g.home===r.manager?g.homeScore-g.awayScore:g.awayScore-g.homeScore,points:Math.round(starts.reduce((n,s)=>n+s.points,0)*100)/100,starts});
  }
  if(weeks.length!==played.length)continue;
  const p=post.find(p=>p.id===r.id&&p.manager===r.manager);assert(p);
  p.bracketPoints=Math.round(weeks.reduce((n,w)=>n+w.points,0)*100)/100;
  p.sensitiveCount=weeks.filter(w=>w.margin>0&&w.points>=w.margin).length;
  p.reconciled=true;p.titleCoverage='COMPLETE_PROVIDER_PLAYOFF_LINEUPS';p.weeks=weeks;p.source='Original Sleeper player IDs and starting points reconciled to central title-bracket scores';
  console.log('RECOVERED_2021 '+JSON.stringify({id:r.id,manager:r.manager,weeks,bracketPoints:p.bracketPoints,sensitiveCount:p.sensitiveCount}));
 }
}
const faabReceipts=read('data-integrity/faab-provider-receipts-2023.json');
const transfer=read(dir+'2023-research-input.json').faab.faab;
assert.equal(transfer.trade_id,'1028057686711058432');assert.equal(transfer.received,49);
const paid=faabReceipts.receipts.filter(r=>r.status==='complete'&&r.type==='waiver'&&r.bid>0&&r.rosterIds.includes('3'));
const postPaid=paid.filter(r=>BigInt(r.id)>BigInt(transfer.trade_id));
const prePaid=paid.filter(r=>BigInt(r.id)<BigInt(transfer.trade_id));
assert.equal(prePaid.reduce((n,r)=>n+r.bid,0),transfer.pretrade_sum);
assert.equal(postPaid.reduce((n,r)=>n+r.bid,0),transfer.posttrade_sum);
const rows=attachCashScenarios(buildCandidates(evidence.rows,{postseason:post,regularGames:games}),read(dir+'faab-only-calibration-snapshot.json').cases).map(r=>{
 if(r.id!==transfer.trade_id||!r.netFaab)return r;
 return {...r,faabContext:{transferred:49,recipient:'Thommy',sender:'Stew',recipientPaidBefore:85,recipientPaidAfter:11,subsequentClaims:transfer.posttrade_paid_bids,startingBudgetVerified:false},explanation:r.explanation+' Verified historical waiver receipts show Thommy spent $85 before receiving $49 from Stew and $11 afterward on Isaiah Likely. Starting budget and marginal dollar value remain unverified; the $38 difference is not an ending balance.'};
});
assert.equal(rows.length,118);assert(rows.every(r=>r.officialGrade===null&&r.keeperBonus>=0&&r.keeperBonus<=5&&r.explanation));
assert(rows.filter(r=>r.kind==='player-for-FAAB').every(r=>!r.candidate&&r.cashScenario?.scenarios.length===4));
const summary={sides:rows.length,candidates:rows.filter(r=>r.candidate).length,withheld:rows.filter(r=>!r.candidate).length,official:0,postseasonEvidence:rows.filter(r=>r.postseason).length,keeperBonusSides:rows.filter(r=>r.keeperBonus>0).length,boundaryLetterChanges:rows.filter(r=>r.candidate&&r.inclusiveBoundaryScenario&&r.candidate.grade!==r.inclusiveBoundaryScenario.grade).length};
const featuredIds=read('data/featured_trade_storylines_v1.json').stories.flatMap(s=>s.milestones.filter(m=>m.tradeId).map(m=>m.tradeId));
const headlineIds=read('data/championship_trade_impact_receipts_2020_2025_v1.json').headlineCases.flatMap(c=>c.tradeIds??[c.tradeId]).filter(Boolean);
const headToHead=buildHeadToHead(rows),bangers=buildBangers(rows,{featuredIds,headlineIds});assert.equal(bangers.length,58);assert(bangers.every(b=>b.rating>=1&&b.rating<=5));assert(headToHead.every(p=>p.count===p.events.length&&p.officialGrade===null));
const report={schema:'fellas-trade-grade-candidates-v1',status:'EXPERIMENTAL_NOT_FOR_PUBLICATION',summary,rows,managerCandidates:aggregateCandidates(rows),headToHead,bangers,seasonManagers:buildSeasonManagerCandidates(rows),review:buildCandidateReview(rows)};
const queue=report.review.rows.filter(r=>r.requiresReview&&r.year<2026).map(r=>{const side=rows.find(s=>s.id===r.id&&s.manager===r.manager);return {...r,grade:side.candidate?.grade,unresolved:side.assets.flatMap(a=>a.boundaries.filter(b=>b.disposition==='UNRESOLVED').map(b=>({playerId:a.playerId,name:a.name,week:b.week,points:b.points}))),estimatedExits:side.assets.filter(a=>a.exitWeekBasis==='CALENDAR_ESTIMATE').map(a=>({playerId:a.playerId,name:a.name,week:a.exitWeek}))};});fs.writeFileSync('/tmp/historical-trade-review-queue.json',JSON.stringify(queue,null,2)+'\n');console.log('Historical review queue: '+queue.length+' sides; '+queue.filter(r=>r.gradeChanged||r.assetGradeChanged||r.postseasonGradeChanged).length+' letter-sensitive sides');
console.log('LETTER_SENSITIVE_CASES '+JSON.stringify(queue.filter(r=>r.gradeChanged||r.assetGradeChanged||r.postseasonGradeChanged)));
fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...summary,managerCount:report.managerCandidates.length,directionalPairCount:headToHead.length,bangerCount:bangers.length,cashScenarioSides:rows.filter(r=>r.cashScenario).length,seasonManagerCount:report.seasonManagers.length,review:report.review.summary}));console.log(JSON.stringify({bangerDistribution:[1,2,3,4,5].map(rating=>({rating,count:bangers.filter(b=>b.rating===rating).length})),reviewBySeason:[2020,2021,2022,2023,2024,2025,2026].map(year=>({year,...buildCandidateReview(rows.filter(r=>r.year===year)).summary})),headlineBangers:bangers.filter(b=>featuredIds.includes(b.id)||headlineIds.includes(b.id)).map(b=>({id:b.id,rating:b.rating,reasons:b.reasons}))}));console.log(JSON.stringify(rows.filter(r=>!r.candidate).map(r=>({id:r.id,manager:r.manager,kind:r.kind,exposure:r.exposure}))));

db.close();
