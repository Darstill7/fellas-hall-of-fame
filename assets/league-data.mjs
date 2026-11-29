// Single logical entry point for published league datasets. Physical files remain
// independently versionable; no provider requests or research fallbacks at runtime.
const sources=Object.freeze({
 matchups:'unified_record_book_2016_2026.json',
 trades:'trade_museum_stage66.json',
 playoffBrackets:'playoff_explorer_verified_2016_2025_v1.json',
 identities:'manager_identity_map_v1.json',
 careerCore:'career_core_generated.json',
 careerRecords:'manager_record_books_2016_2026.json',
 weeklyMatchups:'season_weekly_matchups_2016_2026_v1.json',
 seasonGuide:'season_guide.json',
 homeProjection:'home-current-season-v1.json',
 playoffRace:'playoff_race_v1.json',
 recordWatch:'certified-record-watch-feed-v1.json',
 finalPlacements:'fellas_final_placements_2016_2025_verified.json',
 expandedRecords:'expanded_records_verified_v1.json',
 espnBrackets:'verified_espn_playoff_brackets_2016_2019.json',
 sleeperBrackets:'verified_sleeper_playoff_brackets_2020_2025.json',
 sleeperPlacements:'fellas_final_placements_2020_2025.json',
 placementReceipts:'sleeper_postseason_placement_receipts_2020_2025.json',
 scheduleLuck:'hall_of_fortune_2016_2026w9_v1.json',
 championshipTradeAwards:'championship_trade_awards_2020_2025_v1.json',
 tradeRevenge:'playoff_trade_revenge_2020_2025_v1.json',
 currentRosters:'current-rosters-v1.json',
 draftBoard2026:'fellas_2026_sleeper_draft_board_verified_v1.json',
 draftProduction:'v9_draft_engine.json',
 keeperResearch2025:'keeper_2025_website_research_v1.json',
 keeperResearch2026:'keeper_2026_website_research_v1.json',
 managerDraftTradeEvidence:'manager_draft_trade_profile_evidence_v1.json',
 legacyTradeResearch:'v9_trade_engine.json',
 espnDraftBoards:'espn_draft_boards_named_2016_2019.json',
 keeperTracker:'keeper_tracker_2026_v1.json',
 keeperRules:'keeper_rules_commissioner_confirmed_2026_v1.json',
 draftIntelligence:'draft_intelligence_research_2025_2026w8_v1.json',
 draftKeeperValue:'draft_keeper_value_pilot_2025_2026w8_v1.json',
 frontOffice:'front-office/managers.json'
});
const pending=new Map();
export function loadLeagueData(key){
 if(!Object.hasOwn(sources,key))return Promise.reject(Error('Unknown league dataset: '+key));
 if(pending.has(key))return pending.get(key);
 const url=new URL('../data/'+sources[key],import.meta.url);
 const request=fetch(url,key==='currentRosters'?{cache:'no-cache'}:['playoffRace','recordWatch','playoffBrackets','draftBoard2026','draftProduction','keeperTracker','keeperRules','draftIntelligence','draftKeeperValue'].includes(key)?{cache:'no-store'}:undefined).then(r=>{
  if(!r.ok)throw Error('League dataset unavailable: '+key+' ('+r.status+')');
  return r.json();
 }).then(data=>{
  if(!data||typeof data!=='object')throw Error('Invalid league dataset: '+key);
  return data;
 }).catch(e=>{pending.delete(key);throw e});
 pending.set(key,request);
 return request;
}
