import {buildScheduleIntelligence} from './schedule-intelligence.mjs';
import {deriveRatingLuck} from './rating-luck-from-matchups.mjs';
import {buildBiographyEvidence} from './biography-evidence.mjs';
// Single logical entry point for published league datasets. Physical files remain
// independently versionable; no provider requests or research fallbacks at runtime.
const sources=Object.freeze({
 ownerHub:'fellas-central-owner-v1.json',
 gmHistoryV1:'fellas-gm-history-v1.json',
 gmEvidenceV1:'fellas-gm-evidence-v1.json',
 ...Object.fromEntries([2020,2021,2022,2023,2024,2025,2026].map(year=>['draftScores'+year,'../data-integrity/nfl-season-scoring/'+year+'.json'])),
 draftExtension:'fellas-draft-extension-2026.json',
 titleStarts:'sleeper-title-starts-2020-2025.json',
 playerStarts:'fellas-central-player-starts-v1.json',
 rosterBudget:'fellas-central-roster-budget-2026.json',
 shitterBowl2026:'fellas-central-shitter-bowl-2026.json',
 tradeGrades:'fellas-central-trade-grades-v1.json',
 matchups:'fellas-central-matchups-v1.json',
 trades:'../assets/fellas-trade-museum-data.js',
 playoffMetadata:'playoff_explorer_verified_2016_2025_v1.json',
 playoffBrackets:'fellas-central-playoffs-v1.json',
 identities:'manager_identity_map_v1.json',
 careerCore:'fellas-central-career-v1.json',
 careerRecords:'fellas-central-career-v1.json',
 weeklyMatchups:'season_weekly_matchups_2016_2026_v1.json',
 seasonGuide:'fellas-central-season-guide-v1.json',
 homeProjection:'home-current-season-v1.json',
 playoffRace:'playoff_race_v1.json',
 recordWatch:'certified-record-watch-feed-v1.json',
 finalPlacements:'fellas_final_placements_2016_2025_verified.json',
 expandedRecords:'expanded_records_verified_v1.json',
 certifiedMatchupRecords:'fellas-central-certified-matchup-records-v1.json',
 espnBrackets:'verified_espn_playoff_brackets_2016_2019.json',
 sleeperBrackets:'verified_sleeper_playoff_brackets_2020_2025.json',
 sleeperPlacements:'fellas_final_placements_2020_2025.json',
 placementReceipts:'sleeper_postseason_placement_receipts_2020_2025.json',
 scheduleLuck:'fellas-central-fortune-v1.json',
 brutalRecords:'fellas-central-brutal-v1.json',
 heartbreakRecords:'fellas-central-heartbreak-v1.json',
 highestMatchups:'fellas-central-highest-matchups-v1.json',
 lowestMatchups:'fellas-central-lowest-matchups-v1.json',
 careerDetail:'fellas-central-career-v1.json',
 legendaryRecords:'legendary_records_2016_2025_v1.json',
 postseasonRecords:'postseason_records_verified_v1.json',
 postseasonMomentReceipts:'postseason_winners_bracket_record_receipts_2016_2025_v1.json',
 luckPerformance:'fellas-central-luck-performance-v1.json',
 // ratingLuckEvidence is derived from canonical matchups and career, not a separate file.
 championshipTradeAwards:'championship_trade_awards_2020_2025_v1.json',
 championshipTradeImpact:'championship_trade_impact_receipts_2020_2025_v1.json',
 expandedTradeRevenge:'expanded_playoff_trade_revenge_2020_2025_v1.json',
 tradeRevenge:'playoff_trade_revenge_2020_2025_v1.json',
 currentRosters:'current-rosters-v1.json',
 draftBoard2026:'fellas_2026_sleeper_draft_board_verified_v1.json',
 draftProduction:'v9_draft_engine.json',
 keeperResearch2025:'keeper_2025_website_research_v1.json',
 keeperResearch2026:'keeper_2026_website_research_v1.json',
 managerDraftTradeEvidence:'manager_draft_trade_profile_evidence_v1.json',
 legacyTradeResearch:'v9_trade_engine.json',
 espnDraftBoards:'fellas-central-espn-draft-board-v1.json',
 // Historical source archives and existing derived research; not new canonical facts.
 espnHistory:'espn_history_2016_2019.json',
 espnFranchiseProvenance:'espn_franchise_roster_provenance_2016_2019.json',
 espnRecoveredDraft2016:'espn_2016_draft_recovered_v1.json',
 espnRosterSnapshot2016:'espn_2016_roster_snapshot_v1.json',
 espnRecoveredDraft2017:'espn_2017_draft_recovered_v1.json',
 espnRosterSnapshot2017:'espn_2017_roster_snapshot_v1.json',
 espnRecoveredDraft2018:'espn_2018_draft_recovered_v1.json',
 espnRosterSnapshot2018:'espn_2018_roster_snapshot_v1.json',
 espnRecoveredDraft2019:'espn_2019_draft_recovered_v1.json',
 espnRosterSnapshot2019:'espn_2019_roster_snapshot_v1.json',
 espnRecordArchive:'espn_record_book_2016_2019.json',
 foundingCareerArchive:'founding_four_career_2016_2025.json',
 espnEarlyActivity:'espn_2016_2018_drafts_activity_verified.json',
 espn2019Activity:'espn_2019_draft_activity_verified.json',
 historicalScheduleSwap:'all_time_schedule_matrix_v2.json',
 draftReceipts:'fellas-central-draft-receipts-v1.json',
 waiverReceipts:'fellas-central-waiver-receipts-v1.json',
 keeperTracker:'fellas-central-keeper-tracker-v1.json',
 keeperSelections:'fellas-central-keeper-selections-v1.json',
 keeperOwnership:'keeper_ownership_snapshot_2026_v1.json',
 keeperRules:'keeper_rules_commissioner_confirmed_2026_v1.json',
 draftIntelligence:'draft_intelligence_research_2025_2026w8_v1.json',
 draftKeeperValue:'draft_keeper_value_pilot_2025_2026w8_v1.json',
 seasonEndings:'manager_verified_season_endings_v1.json',
 acquisitionSeasons:'fellas-central-manager-acquisition-seasons-v1.json',
 acquisitionReceipts:'fellas-central-acquisition-receipts-v1.json',
 keeperLiveAcquisitions:'keeper-live-acquisition-evidence-v1.json',
 statisticalAwards:'fellas-central-statistical-awards-v1.json',
 archivedAnnualAwards:'fellas_awards_by_season.json',
 espnPunishmentAwards:'espn_shitter_of_the_year_2016_2019.json',
 championshipStories:'championship_season_stories_2016_2025_v1.json',
 championshipBoxscores:'championship_player_boxscores_2020_2025_v1.json',
 tradeCoverage:'war_2025_coverage_gates.json',
 tradeLineage:'trade_lineage_v2.json',
 // Archived experimental PAR preview; not a certified grade or database fact.
 tradePARPreview:'trade_par_preview.json',
 legacyEditorial:'manager_legacy_resumes.json',
 managerBiographies:'manager_biographies_awards.json',
 managerDefiningMoments:'manager_defining_moments_verified_v1.json',
 // Archived observational pickup summary, not a decision grade.
 managerDistinctAcquisitions:'manager_acquisition_distinct_v1.json',
 waiverAwardEvidence:'waiver_award_candidates.json',
 lineupHistory:'lineup_hindsight_coverage_2020_2025.json',
 startSitResearch:'../data-integrity/sleeper-start-sit-ui-benchmarks-2026-week8.json',
 tradeRankingResearch:'greatest_worst_trades_research_v1.json',
 franchisePlayerLegends:'franchise_player_legends.json',
 franchiseMountRushmore:'franchise_mount_rushmore.json',
 warResearchLeaderboard:'fellas_war_leaderboard_compact.json',
 // Research-only WAR pilot evidence; not certified causal wins or player grades.
 warLineupOptimizer2025:'war_2025_lineup_optimizer_pilot.json',
 warMatchupCounterfactual2025:'war_2025_matchup_counterfactual_pilot.json',
 warStarterBenchmark2025:'war_2025_starter_benchmark_audit.json',
 warManagerSummary:'fellas_war_manager_summary_v1.json',
 warBenchWeek1:'war_2025_w1_roster_replacement.json',
 warBenchWeek7:'war_2025_w7_roster_replacement.json',
 franchiseEnrichmentArchive:'manager_franchise_enrichment_v1.json',
 archivedTrophyCases:'manager_historical_trophy_cases_v1.json',
 frontOffice:'front-office/managers.json'
});
const pending=new Map();
// Scoped original evidence families, not certified decision grades.
// Keep the provider's exceptional 2025 snapshot naming inside the shared loader.
function loadArchivedEvidence(key,file,validate){
 if(pending.has(key))return pending.get(key);
 const request=fetch(new URL('../'+file,import.meta.url),{cache:'no-store'}).then(r=>{
  if(!r.ok)throw Error('Archived evidence unavailable: '+key+' ('+r.status+')');
  return r.json();
 }).then(doc=>{if(!validate(doc))throw Error('Invalid archived evidence: '+key);return doc;}).catch(e=>{pending.delete(key);throw e;});
 pending.set(key,request);return request;
}
export function loadWeeklyRosterEvidence(year,week){
 if(!Number.isInteger(year)||year<2020||year>2026||!Number.isInteger(week)||week<1||week>(year<=2021?13:14))return Promise.reject(Error('Invalid regular-season roster evidence scope'));
 const name=year===2025&&(week===1||week===7)?'war_rosters_2025_week'+week+'.json':'sleeper_roster_snapshots_'+year+'_week'+week+'.json';
 // Later game snapshots have verified box scores but no matching full keeper transfer archive.
 const directory=year===2026&&week>8?'data/lineups/':'data/';
 return loadArchivedEvidence('weeklyRoster:'+year+':'+week,directory+name,doc=>{
  const rows=Array.isArray(doc)?doc:doc?.rosters;
  return Array.isArray(rows)&&rows.length===10&&rows.every(r=>Array.isArray(r.starters)&&Array.isArray(r.bench));
 });
}
export function loadTransactionReceiptEvidence(year,week){
 if(!Number.isInteger(year)||year<2020||year>2026||!Number.isInteger(week)||week<1||week>18)return Promise.reject(Error('Invalid transaction receipt scope'));
 return loadArchivedEvidence('transactionReceipt:'+year+':'+week,'data-integrity/provider-recovered-transactions-'+year+'-week'+week+'.json',doc=>Array.isArray(doc?.transactions));
}

const previewKeys=new Set(['scopedRecordPreview','historicalResearchPreview','playerRecordPreview','playerCareerPreview']);
export function loadLeagueData(key){
 if(key==='sourceLedger')return loadArchivedEvidence(key,'data/unified_record_book_2016_2026.json',
  doc=>Array.isArray(doc?.games)&&typeof doc.coverage==='string'&&typeof doc.updated==='string');
 if(key==='tradeReview'){
  if(!pending.has(key))pending.set(key,Promise.all(['tradeGrades','trades'].map(loadLeagueData))
   .then(([matrix,trades])=>{
    const receipts=new Map(trades.map(t=>[t.id,t]));
    const ratings=new Set(matrix.bangers.map(b=>b.id));
    const rows=matrix.rows.map(row=>{
     const deal=receipts.get(row.id);
     const side=deal?.sides.find(s=>s.manager===row.manager);
     if(!side||deal.year!==row.year||!ratings.has(row.id))throw Error('Unmatched Trade Matrix receipt');
     return {...row,received:side.assets,sent:side.outgoingAssets};
    });
    return {...matrix,rows};
   }).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='keeperResearch2026'||key==='startSitResearch'){
  return loadLeagueData('ownerHub').then(doc=>{
   if(doc.schema!=='fellas-owner-hub-v1'||doc.season!==2026||doc.rows.length!==10||new Set(doc.rows.map(x=>x.manager)).size!==10||!Number.isInteger(doc.throughWeek))throw Error('Invalid owner coverage');
   if(key==='startSitResearch')return {...doc,data:doc.rows};
   return {...doc,schema:'fellas-2026-keeper-website-research-v1',status:'in_progress_2026_week1_to_week'+doc.throughWeek+'_no_completed_season_score'};
  });
 }
 if(key==='playerDraftHistory'){
  return Promise.all(['draftReceipts','gmHistoryV1'].map(loadLeagueData)).then(([current,history])=>{
   const rows=current.rows.filter(r=>r.provider==='sleeper');
   const years=new Set(rows.map(r=>r.year));
   for(const season of history.seasons){
    if(years.has(season.year))continue;
    if(season.picks.some(p=>p.year!==season.year||p.provider!=='sleeper'||!p.playerId))throw Error('Invalid historical pick');
    rows.push(...season.picks);
   }
   return {rows:rows.sort((a,b)=>a.year-b.year||a.overall-b.overall)};
  });
 }
 if(key==='gmGradesPreview'){
  if(!pending.has(key)){
   const inputs=['draftReceipts','acquisitionReceipts','trades','playerStarts','gmEvidenceV1','gmHistoryV1','tradeGrades'];
   pending.set(key,Promise.all([import('./gm-grades-v1.mjs'),...inputs.map(loadLeagueData)])
    .then(([engine,...values])=>engine.buildGMGrades(Object.fromEntries(inputs.map((k,i)=>[k,values[i]]))))
    .catch(error=>{pending.delete(key);throw error}));
  }
  return pending.get(key);
 }
 if(key==='playerPostseason'){
  if(!pending.has(key))pending.set(key,Promise.all([loadLeagueData('titleStarts'),loadLeagueData('playoffBrackets'),loadLeagueData('playerCareerPreview'),import('./player-playoffs.mjs')]).then(([source,brackets,career,m])=>m.postseasonIndex(source,brackets,career)).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='playerStartIndex'){
  if(!pending.has(key))pending.set(key,Promise.all([loadLeagueData('playerCareerPreview'),loadLeagueData('playerStarts')]).then(([career,doc])=>{
   if(doc.schema!=='fellas-central-player-starts-v1'||doc.coverage.year!==career.coverage.year||doc.coverage.throughWeek!==career.coverage.throughWeek)throw Error('Game log coverage mismatch');
   const index=new Map();
   for(const p of career.players){
    const rows=doc.starts[p.playerId]?.map(([year,week,m,o,points])=>({year,week,manager:doc.managers[m],opponent:doc.managers[o],points:points/100}));
    if(rows?.length===p.starts&&rows.every(r=>r.manager&&r.opponent&&r.manager!==r.opponent&&Number.isInteger(r.week)&&r.week>0&&r.week<=14)&&rows.reduce((n,r)=>n+Math.round(r.points*100),0)===Math.round(p.points*100))index.set(p.playerId,rows);
   }
   return index;
  }).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(previewKeys.has(key))return loadLeagueData('nextMajorResearchBundle').then(bundle=>bundle[key]);
 if(key==='nextMajorResearchBundle'){
  if(!pending.has(key))pending.set(key,Promise.all([
   fetch(new URL('../data/fellas-next-major-website-bundle-v1.json',import.meta.url),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Research bundle unavailable');return r.json()}),
   loadLeagueData('certifiedMatchupRecords'),import('./next-major-release-bundle.mjs')
  ]).then(([bundle,certified,m])=>m.validateNextMajorBundle(bundle,certified)).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='keeperCandidates'){
  if(!pending.has(key))pending.set(key,Promise.all(['currentRosters','draftReceipts','acquisitionReceipts','keeperSelections','trades','keeperRules','keeperLiveAcquisitions'].map(loadLeagueData)).then(async args=>{
   const m=await import('./keeper-candidate-evidence.mjs');
   const budget=await loadLeagueData('rosterBudget');
   if(budget.observedAt!==args[0].collectedAt)throw Error('Roster and budget dates disagree');
   const prior=args[6];
   args[6]={...prior,observedOn:budget.observedAt.slice(0,10),rows:[...prior.rows,...budget.additions]};
   return m.buildKeeperCandidates(...args);
  }).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='playoffRecordBounds'){
  if(!pending.has(key))pending.set(key,Promise.all([loadLeagueData('playoffRace'),loadLeagueData('homeProjection'),import('./playoff-record-bounds.mjs')]).then(([race,home,m])=>{
   if(race.verified_through_week!==home.throughWeek)throw Error('Playoff scenario coverage mismatch');
   const config={endWeek:race.assumed_regular_season_end_week,playoffTeams:race.playoff_format.teams,byes:race.playoff_format.first_round_byes,includeTies:true};
   return {...m.playoffBounds(race,config),conditional:true,assumptions:race.caution,method:'Exhaustive record-only bounds; all equal records conservatively allowed either tiebreak order. Not probabilities.'};
  }).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='biographyEvidence'){
  if(!pending.has(key))pending.set(key,Promise.all(['careerCore','seasonGuide','playoffBrackets','managerBiographies'].map(loadLeagueData)).then(args=>buildBiographyEvidence(...args)).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='scheduleIntelligence'){
  if(!pending.has(key))pending.set(key,Promise.all([loadLeagueData('matchups'),loadLeagueData('seasonGuide')]).then(([ledger,guide])=>buildScheduleIntelligence(ledger,guide)).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(key==='ratingLuckEvidence'){
  if(!pending.has(key))pending.set(key,Promise.all([loadLeagueData('matchups'),loadLeagueData('careerCore')]).then(([ledger,career])=>deriveRatingLuck(ledger,career)).catch(e=>{pending.delete(key);throw e}));
  return pending.get(key);
 }
 if(!Object.hasOwn(sources,key))return Promise.reject(Error('Unknown league dataset: '+key));
 if(pending.has(key))return pending.get(key);
 const url=new URL('../data/'+sources[key],import.meta.url);
 const request=fetch(url,key==='ownerHub'||key==='draftExtension'||key==='tradeGrades'?{cache:'no-store'}:key==='currentRosters'?{cache:'no-cache'}:['playerStarts','rosterBudget','shitterBowl2026','matchups','expandedRecords','certifiedMatchupRecords','scopedRecordPreview','historicalResearchPreview','playerRecordPreview','playerCareerPreview','careerRecords','careerDetail','acquisitionSeasons','championshipStories','weeklyMatchups','seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets','legacyTradeResearch','waiverAwardEvidence','playoffRace','recordWatch','playoffBrackets','draftBoard2026','draftProduction','keeperTracker','keeperRules','draftIntelligence','draftKeeperValue','keeperOwnership','trades','managerBiographies','tradeRankingResearch','tradeLineage','tradePARPreview','managerDefiningMoments','managerDistinctAcquisitions','keeperResearch2026','postseasonMomentReceipts','statisticalAwards','placementReceipts','sleeperPlacements','archivedAnnualAwards','draftReceipts','acquisitionReceipts','keeperSelections','keeperLiveAcquisitions'].includes(key)?{cache:'no-store'}:undefined).then(r=>{
  if(!r.ok)throw Error('League dataset unavailable: '+key+' ('+r.status+')');
  if(key==='trades')return r.text().then(raw=>{
   const prefix='/* Generated from the central Fellas database; do not edit. */\nwindow.FELLAS_TRADE_MUSEUM=';
   if(!raw.startsWith(prefix)||!raw.endsWith(';\n'))throw Error('Invalid central trade projection');
   const rows=JSON.parse(raw.slice(prefix.length,-2));
   if(!Array.isArray(rows)||!rows.length||new Set(rows.map(t=>t.id)).size!==rows.length)throw Error('Invalid central trade receipts');
   return rows;
  });
  return r.json();
 }).then(data=>{
  if(!data||typeof data!=='object')throw Error('Invalid league dataset: '+key);
  if(key==='managerDraftTradeEvidence')return loadLeagueData('ownerHub').then(owner=>{
   if(owner.draftTrade?.length!==10||owner.season!==data.seasonCutoff.year)throw Error('Invalid draft and trade coverage');
   return {...data,seasonCutoff:{year:owner.season,throughWeek:owner.throughWeek},
    rows:[...data.rows.filter(r=>r.year!==owner.season),...owner.draftTrade]};
  });
  if(key==='rosterBudget'){
   if(data.season!==2026||!Number.isFinite(Date.parse(data.observedAt))||
    !Number.isInteger(data.budget)||data.rows?.length!==10||!Array.isArray(data.additions)||
    new Set(data.rows.map(t=>t.manager)).size!==10||
    new Set(data.rows.map(t=>t.rosterId)).size!==10||
    data.rows.reduce((n,t)=>n+t.netTrade,0)!==0||
    data.rows.some(t=>t.won<0||t.failed<0)||
    data.rows.some(t=>![t.spent,t.netTrade,t.remaining,t.won,t.failed].every(Number.isSafeInteger)||
     t.spent<0||t.remaining<0||t.remaining!==data.budget+t.netTrade-t.spent))
    throw Error('Invalid FAAB reconciliation');
  }
  if(key==='certifiedMatchupRecords'){
   if(data.schema!=='fellas-central-certified-matchup-records-v1'||data.categoryCount!==70||data.categories?.length!==70||new Set(data.categories.map(c=>c.id)).size!==70||!Number.isInteger(data.coverage?.throughWeek)||!Number.isInteger(data.coverage?.year))throw Error('Invalid certified matchup record projection');
   for(const c of data.categories){
    if(!Array.isArray(c.personalBests)||!c.personalBests.length||!Array.isArray(c.holders)||!Number.isFinite(c.value)||!['high','low'].includes(c.direction))throw Error('Invalid manager rankings: '+c.id);
    const names=new Set();let previous,rank=0;
    for(const [i,r] of c.personalBests.entries()){
     if(typeof r.manager!=='string'||!r.manager.trim()||names.has(r.manager)||!Number.isFinite(r.value)||!Number.isFinite(r.gap)||r.gap<0)throw Error('Invalid manager ranking entry: '+c.id);
     names.add(r.manager);
     if(i&&((c.direction==='low'&&r.value<previous)||(c.direction==='high'&&r.value>previous)))throw Error('Manager ranking order mismatch: '+c.id);
     if(i===0||r.value!==previous)rank=i+1;
     if(r.rank!==rank||r.gap!==Math.round(Math.abs(c.value-r.value)*100)/100||(c.direction==='low'?r.value<c.value:r.value>c.value))throw Error('Manager ranking mark mismatch: '+c.id);
     previous=r.value;
    }
    const leaders=c.personalBests.filter(r=>r.rank===1);
    if(leaders.some(r=>r.value!==c.value)||JSON.stringify(leaders.map(r=>r.manager).sort())!==JSON.stringify([...c.holders].sort()))throw Error('Manager ranking holder mismatch: '+c.id);
   }
   return loadLeagueData('matchups').then(ledger=>{
    const games=ledger.games.filter(g=>g.stage==='regular');
    const year=Math.max(...games.map(g=>g.year)),week=Math.max(...games.filter(g=>g.year===year).map(g=>g.week));
    if(data.coverage.year!==year||data.coverage.throughWeek!==week||data.coverage.regularMatchups!==games.length)throw Error('Certified matchup record coverage mismatch');
    return data;
   });
  }
  if(key==='archivedAnnualAwards'){
   // Preserve original research cutoff and legacy schema, but never expose
   // stale team leaders as current through the shared production loader.
   return Promise.all([loadLeagueData('statisticalAwards'),loadLeagueData('seasonGuide'),import('./statistical-award-cards.mjs')]).then(([canonical,guide,m])=>{
    const year=Math.max(...canonical.seasons.map(s=>s.year));
    const current=canonical.seasons.find(s=>s.year===year), old=data.seasons?.[year];
    if(!old||old.complete||current.status!=='provisional')return data;
    const cards=m.awardCards(current), byLabel=new Map(cards.map(c=>[c.label,c]));
    const aliases={'Scoring Explosion':'Single-Week Explosion','The Basement':'The Basement · regular season'};
    const awards=old.awards.map(a=>{
     if(a.status==='experimental'||a.label==='League Champion')return a;
     if(a.label==='Current Regular-Season Leader'){
      const rows=guide[year]?.standings;
      if(!rows?.length||rows.some(r=>r.games!==current.throughWeek))throw Error('Current awards standings cutoff mismatch');
      const [leader,next]=rows;
      const record=r=>r.w+'–'+r.l+(r.t?'–'+r.t:'')+' · '+r.pf.toFixed(2)+' PF';
      return {...a,recipient:leader.name,manager:leader.name,detail:record(leader)+' through Week '+current.throughWeek,status:'in_progress',runnerUp:next?{recipient:next.name,detail:record(next),status:'reconstructed'}:null,cutoff:'Week '+current.throughWeek};
     }
     const c=byLabel.get(aliases[a.label]??a.label);
     if(!c)throw Error('Unmapped current statistical award '+a.label);
     const {manager,runnerUp,...rest}=a;
     return {...rest,recipient:c.recipient,detail:c.detail,status:c.status,cutoff:c.cutoff,evidenceHref:'../seasons/historical-awards.html',evidenceLabel:'Explore verified awards',source:'fellas-central-statistical-awards-v1',...(manager!==undefined?{manager:c.recipient.includes(' / ')?null:c.recipient}:{})};
    });
    return {...data,methodology:data.methodology+' Original archive retained; current team awards projected from canonical statistical awards through Week '+current.throughWeek+'. Experimental awards retain their original cutoff.',seasons:{...data.seasons,[year]:{...old,awards}}};
   });
  }
 if(key==='careerCore'){if(data.schema!=='fellas-central-career-v1'||!data.core?.managers)throw Error('Invalid central career projection');return {...data.core,regularSeasonGames:data.regularSeasonGames};}
  if(key==='tradeGrades')return import('./trade-grade-release.mjs').then(m=>m.validateTradeGrades(data));
  if(key==='tradePARPreview'&&!Array.isArray(data.records))throw Error('Invalid archived trade PAR preview');
  if(key==='matchups'&&(data.schema!=='fellas-central-matchups-v1'||!Array.isArray(data.games)||new Set(data.games.map(g=>g.id)).size!==data.games.length))throw Error('Invalid central matchups');
  return data;
 }).catch(e=>{pending.delete(key);throw e});
 pending.set(key,request);
 return request;
}

// Resolve already-attributed labels separately from season-specific provider ownership.
let identityPromise;
export function loadManagerIdentity(){return identityPromise??=Promise.all([loadLeagueData('identities'),import('./manager-identity.mjs')]).then(([registry,m])=>m.buildManagerIdentity(registry)).catch(e=>{identityPromise=undefined;throw e});}

 // The database projection supplies scores; independently verified bracket
 // metadata supplies seeds, participants, champions and historical caveats.
 export async function loadPlayoffExplorer(){
 const [projection,metadata]=await Promise.all([loadLeagueData('playoffBrackets'),loadLeagueData('playoffMetadata')]);
 if(projection.seasons?.length!==10||metadata.seasons?.length!==10)throw Error('Incomplete playoff archive');
 const fields=['round','week','weeksCovered','home','away','homeSeed','awaySeed','homeScore','awayScore','winner','loser','margin','aggregate','seedUpset'];
 const matchKey=m=>JSON.stringify(fields.map(k=>m[k]));
 const seasons=metadata.seasons.map(s=>{
  const p=projection.seasons.find(x=>x.year===s.year);
  if(!p||p.matches.length!==s.matches.length||new Set(p.matches.map(matchKey)).size!==p.matches.length)throw Error('Playoff projection coverage mismatch '+s.year);
  const lookup=new Map(p.matches.map(m=>[matchKey(m),m]));
  const matches=s.matches.map(m=>{const row=lookup.get(matchKey(m));if(!row)throw Error('Playoff projection score or seed mismatch '+s.year);return row});
  return {...s,matches};
 });
 return {...metadata,seasons};
}

export function loadGMWeeks(year){
 if(!Number.isInteger(year)||year<1000||year>9999)return Promise.reject(Error('Invalid GM season'));
 return loadArchivedEvidence('gmWeeks:'+year,'data/fellas-gm-weeks-'+year+'.json',doc=>
  doc?.schema==='fellas-gm-weekly-v1'&&doc.year===year&&Array.isArray(doc.weeks)&&
  doc.weeks.length===doc.throughWeek&&doc.throughWeek>0&&doc.throughWeek<=doc.regularWeeks&&
  doc.weeks.every((w,i)=>w.year===year&&w.week===i+1&&Array.isArray(w.reports)&&w.reports.length>0));
}
