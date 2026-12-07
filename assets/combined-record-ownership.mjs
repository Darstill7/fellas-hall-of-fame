// First reconciled ownership scope: expanded archive + certified matchup definitions.
// Other collections remain excluded until their semantic mappings are reviewed.
export function buildCombinedOwnership(archive,certified,names=[]){
 if(archive?.categoryCount!==44||archive.categories?.length!==44||certified?.categoryCount!==70||certified.categories?.length!==70)throw Error('Incomplete ownership collections');
 const normalize=n=>n==='Tom'?'Thommy':n;
 const seen=new Set(),owners=new Map(names.map(n=>[normalize(n),[]]));
 const categories=[...archive.categories.map(c=>({id:c.key,title:c.label,source:'archive',holders:c.leaders.filter(r=>r.rank===1).map(r=>r.manager)})),...certified.categories.map(c=>({id:c.id,title:c.title,source:'recovered',holders:c.holders}))];
 for(const c of categories){
  if(!c.id||seen.has(c.id)||!c.holders.length||c.holders.some(n=>typeof n!=='string'||!n.trim()))throw Error('Unreconciled ownership definition: '+c.id);
  seen.add(c.id);c.holders=[...new Set(c.holders.map(normalize))].sort();
  for(const name of c.holders){
   if(!owners.has(name))owners.set(name,[]);
   owners.get(name).push({id:c.id,title:c.title,source:c.source,shared:c.holders.length>1});
  }
 }
 const rows=[...owners].map(([manager,records])=>({manager,total:records.length,archive:records.filter(r=>r.source==='archive').length,recovered:records.filter(r=>r.source==='recovered').length,sole:records.filter(r=>!r.shared).length,shared:records.filter(r=>r.shared).length,records})).sort((a,b)=>b.total-a.total||a.manager.localeCompare(b.manager));
 let rank=0,prev;
 for(const [i,r] of rows.entries()){if(i===0||r.total!==prev)rank=i+1;r.rank=rank;prev=r.total}
 return {scope:'expanded-and-certified-matchup-only',categoryCount:categories.length,coverage:certified.coverage,categories,rows};
}

// Explicit Legendary dispositions. Historical coverage is retained in the
// source collection; a shorter snapshot of the same metric is not a new record.
export const legendaryOwnershipReview=Object.freeze({
 'worst-championship-start':'distinct',
 'deepest-champion-hole':'distinct',
 'lowest-champion-seed':'distinct',
 'champion-most-losses':'distinct',
 'champion-loss-streak':'distinct',
 'finalist-opening-losses':'distinct',
 'worst-finalist-record':'distinct',
 'worst-playoff-record':'distinct',
 'undefeated-six-week-champs':'achievement-review',
 'highest-score-in-loss':'alias:highest-score-loss',
 'best-record-no-title':'distinct',
 'deepest-playoff-qualifier-hole':'distinct',
 'biggest-final-seed-upset':'distinct',
 'lowest-seed-runner-up':'distinct',
 'closest-opening-playoff-loss':'distinct',
 'closest-semifinal-loss':'distinct',
 'closest-championship-final':'distinct',
 'largest-championship-margin':'distinct',
 'most-title-game-losses-without-ring':'membership-scope-review'
});
export function reviewLegendaryOwnership(legendary,combined){
 if(legendary?.categories?.length!==Object.keys(legendaryOwnershipReview).length)throw Error('Legendary inventory mismatch');
 const ids=new Set(),existing=new Set(combined.categories.map(c=>c.id));
 return legendary.categories.map(c=>{
  const disposition=legendaryOwnershipReview[c.id];
  if(!disposition||ids.has(c.id)||!Array.isArray(c.holder)||!c.holder.length||!c.rule)throw Error('Unreviewed Legendary definition '+c.id);
  ids.add(c.id);
  const canonicalId=disposition.startsWith('alias:')?disposition.slice(6):c.id;
  if(disposition.startsWith('alias:')?!existing.has(canonicalId):existing.has(canonicalId))throw Error('Legendary canonical ID mismatch '+c.id);
  return {id:c.id,canonicalId,title:c.label,rule:c.rule,disposition,holders:[...new Set(c.holder.map(r=>r.manager==='Tom'?'Thommy':r.manager))].sort()};
 });
}

// Established catalog overlaps are keyed by the published definition label.
// Coverage and eligibility differences are not silently treated as exact aliases.
export const establishedOwnershipReview=Object.freeze({
 'Highest regular-season weekly score':{disposition:'alias',canonicalId:'highest-score'},
 'Largest regular-season victory':{disposition:'alias',canonicalId:'biggest-win'},
 'Most career regular-season wins':{disposition:'alias',canonicalId:'most-wins'},
 'Most wins in a completed regular season':{disposition:'alias',canonicalId:'season-wins'},
 'Most championships':{disposition:'distinct',canonicalId:'career-championships'},
 'Most points in a completed regular season':{disposition:'coverage-review',canonicalId:'season-points'},
 'Closest regular-season victory':{disposition:'alias',canonicalId:'narrowest-win'},
 'Highest career regular-season winning percentage (50+ games)':{disposition:'qualification-review',canonicalId:'win-rate'},
 'Most regular-season wins against a single opponent':{disposition:'qualification-review',canonicalId:'rival-wins'},
 'Most championship-bracket playoff appearances':{disposition:'distinct',canonicalId:'career-playoff-appearances'},
 'Most championship-game appearances':{disposition:'distinct',canonicalId:'career-final-appearances'},
 'Best average final finish (all six Sleeper seasons)':{disposition:'scope-review',canonicalId:'average-finish'},
 'Most top-three final finishes (2020–2025)':{disposition:'scope-review',canonicalId:'top-three-finishes'},
 'Most top-five final finishes (2020–2025)':{disposition:'scope-review',canonicalId:'top-half-finishes'},
 'Best normalized career final finish (6+ seasons, 2016–2025)':{disposition:'alias',canonicalId:'average-finish'},
 'Most top-three finishes across 2016–2025':{disposition:'alias',canonicalId:'top-three-finishes'}
});
export function reviewEstablishedOwnership(labels,combined){
 const reviewed=Object.keys(establishedOwnershipReview);
 if(labels.length!==reviewed.length||new Set(labels).size!==labels.length)throw Error('Established inventory mismatch');
 const existing=new Set(combined.categories.map(c=>c.id));
 return labels.map(label=>{
  const r=establishedOwnershipReview[label];
  if(!r||(r.disposition==='distinct'?existing.has(r.canonicalId):!existing.has(r.canonicalId)))throw Error('Unreviewed established record '+label);
  return {label,...r};
 });
}

// Postseason records have their own population and scoring-period rules.
// Count-based bracket achievements are distinct from all-postseason scoring.
const postseasonDefinitions=Object.freeze({
 playoffBerths:['alias','career-playoff-appearances','Most playoff appearances','count','manager','max'],
 finals:['alias','career-final-appearances','Most championship appearances','count','manager','max'],
 championships:['alias','career-championships','Most championships','count','manager','max'],
 semifinals:['distinct','career-semifinal-appearances','Most semifinal appearances','count','manager','max'],
 byes:['distinct','career-playoff-byes','Most first-round byes','count','manager','max'],
 topSeeds:['distinct','career-top-seeds','Most No. 1 seeds','count','manager','max'],
 berthStreak:['distinct','career-playoff-berth-streak','Longest playoff appearance streak','count','manager','max'],
 highestSingleWeek:['distinct','postseason-highest-single-week','Highest postseason weekly score','points','manager','max'],
 lowestSingleWeek:['distinct','postseason-lowest-single-week','Lowest postseason weekly score','points','manager','min'],
 biggestWins:['distinct','postseason-largest-victory','Largest postseason victory','margin','winner','max'],
 closestGames:['ownership-review','postseason-closest-matchup','Closest postseason matchup','margin','winner','min']
});
export function reviewPostseasonOwnership(postseason,combined,established){
 if(postseason?.version!==1||!postseason.scope||!postseason.rules?.length)throw Error('Invalid postseason inventory');
 const sources={...postseason.leaders,...postseason.records};
 if(Object.keys(sources).length!==Object.keys(postseasonDefinitions).length)throw Error('Postseason inventory mismatch');
 const existing=new Set([...combined.categories.map(c=>c.id),...established.filter(r=>r.disposition==='distinct').map(r=>r.canonicalId)]);
 return Object.entries(postseasonDefinitions).map(([key,[disposition,canonicalId,title,metric,owner,direction]])=>{
  const rows=sources[key];
  if(!Array.isArray(rows)||!rows.length||rows.some(r=>!Number.isFinite(r[metric])||typeof r[owner]!=='string'||!r[owner].trim()))throw Error('Invalid postseason category '+key);
  if(disposition==='alias'?!existing.has(canonicalId):existing.has(canonicalId))throw Error('Postseason canonical ID mismatch '+key);
  const value=Math[direction](...rows.map(r=>r[metric]));
  const holders=[...new Set(rows.filter(r=>r[metric]===value).map(r=>r[owner]==='Tom'?'Thommy':r[owner]))].sort();
  return {key,canonicalId,title,disposition,value,holders,scope:postseason.scope,qualification:metric==='count'?postseason.rules[0]:postseason.rules.slice(1,4).join(' ')};
 });
}

// Ownership policy decisions: retain scope variants in their original views,
// but do not award additional all-time ownership credit for narrower snapshots.
export const ownershipResolution=Object.freeze({
 'undefeated-six-week-champs':{action:'achievement-only',reason:'Fixed qualifying milestone, not a competitive maximum.'},
 'most-title-game-losses-without-ring':{action:'distinct',reason:'Conditional competitive record; recompute using current membership and completed championship results before publication.'},
 'Most points in a completed regular season':{action:'canonical-only',canonicalId:'season-points',reason:'Same competitive metric; prefer recovered ledger with explicit completeness qualification.'},
 'Highest career regular-season winning percentage (50+ games)':{action:'canonical-only',canonicalId:'win-rate',reason:'Use the expanded archive 60-game qualification; alternate threshold is not another ownership credit.'},
 'Most regular-season wins against a single opponent':{action:'canonical-only',canonicalId:'rival-wins',reason:'Same metric; five-meeting qualification cannot exclude a leader with five or more wins.'},
 'Best average final finish (all six Sleeper seasons)':{action:'scope-only',canonicalId:'average-finish',reason:'Era-specific raw average and eligibility; retain as a scoped statistic, not additional all-time credit.'},
 'Most top-three final finishes (2020–2025)':{action:'scope-only',canonicalId:'top-three-finishes',reason:'Sleeper-era subset of all-time podium finishes.'},
 'Most top-five final finishes (2020–2025)':{action:'scope-only',canonicalId:'top-half-finishes',reason:'Ten-team era subset of top-half finishes; retain original scope separately.'},
 closestGames:{action:'distinct',canonicalId:'postseason-closest-victory',reason:'Credit winning manager for smallest strictly positive single-week postseason margin; not the elimination-only record.'}
});
export function resolveOwnershipReviews(legendary,established,postseason){
 const pending=[...legendary.filter(r=>r.disposition.endsWith('-review')).map(r=>r.id),...established.filter(r=>r.disposition.endsWith('-review')).map(r=>r.label),...postseason.filter(r=>r.disposition==='ownership-review').map(r=>r.key)];
 if(pending.length!==Object.keys(ownershipResolution).length||new Set(pending).size!==pending.length)throw Error('Ownership resolution inventory mismatch');
 return pending.map(key=>{const resolution=ownershipResolution[key];if(!resolution)throw Error('Unresolved ownership policy '+key);return {key,...resolution}});
}
export function reviewSpecialistOwnership(fortune,trade,revenge){
 const ranks=fortune?.careerScheduleSurplusNormalized;
 if(!Array.isArray(ranks)||!ranks.length||ranks.some(r=>!Number.isFinite(r.winSurplus)||typeof r.manager!=='string'))throw Error('Invalid schedule luck evidence');
 const best=Math.max(...ranks.map(r=>r.winSurplus));
 const normalize=n=>n==='Tom'?'Thommy':n;
 const result=[{id:'career-schedule-surplus',title:'Most favorable career schedule draw',value:best,holders:[...new Set(ranks.filter(r=>r.winSurplus===best).map(r=>normalize(r.manager)))],disposition:'distinct',scope:'Completed seasons, normalized expected wins against weekly opponents'}];
 if(trade?.schema!=='fellas-championship-trade-awards-2020-2025-v1'||trade.status!=='scoped_verifiable_awards_no_counterfactual_winners'||revenge?.schema!=='fellas-playoff-trade-revenge-2020-2025-v1'||revenge.status!=='verified_matched_opponent_and_acquired_starter_scores_scoped')throw Error('Invalid trade record evidence');
 for(const [id,title,r,value,scope] of [
 ['championship-run-trade-starter-points','Most championship-run starter points from one trade',trade.officialScopedRecord,trade.officialScopedRecord?.value,trade.officialScopedRecord?.scope],
 ['playoff-trade-revenge-points','Most former-player points against original manager',revenge.recordA,revenge.recordA?.points,'Verified 2020–2025 matched playoff opponents; multiple direct trades allowed'],
 ['playoff-single-trade-revenge-points','Most former-player playoff points from one direct trade',revenge.recordB,revenge.recordB?.points,'Verified 2020–2025 matched playoff opponents; one direct trade']
 ]){
 if(!r?.holder||!Number.isFinite(value)||!scope||!Number.isInteger(r.year))throw Error('Invalid specialist holder '+id);
 result.push({id,title,value,holders:[normalize(r.holder)],scope,disposition:'distinct'});
 }
 return result;
}

// Existing complete-week specialist collection. Prefer full-career certified
// definitions over completed-season snapshots of the same career metric.
export const weeklySpecialistOwnershipReview=Object.freeze({
 'Most career weekly scoring titles':{action:'canonical-only',canonicalId:'weekly-highs-career'},
 'Most weekly scoring titles in one season':{action:'canonical-only',canonicalId:'weekly-highs-season'},
 'Longest single-season weekly scoring-title streak':{action:'canonical-only',canonicalId:'weekly-high-streak'},
 'Most career top-three weekly scores':{action:'distinct',canonicalId:'career-top-three-weekly-scores'},
 'Most top-three weeks in one season':{action:'distinct',canonicalId:'season-top-three-weekly-scores'},
 'Longest top-three weekly scoring streak':{action:'distinct',canonicalId:'top-three-weekly-streak'},
 'Most weeks above league average in one season':{action:'distinct',canonicalId:'season-above-average-weeks'},
 'Most career weeks as lowest scorer':{action:'canonical-only',canonicalId:'weekly-lows-career'},
 'Most second-highest scores in losses':{action:'distinct',canonicalId:'career-second-highest-score-losses'},
 'Most narrow defeats in a season':{action:'distinct',canonicalId:'season-close-losses-three'},
 'Largest schedule advantage':{action:'distinct',canonicalId:'season-schedule-surplus-max'},
 'Largest schedule disadvantage':{action:'distinct',canonicalId:'season-schedule-surplus-min'}
});
export function reviewWeeklySpecialistOwnership(labels,combined){
 if(labels.length!==Object.keys(weeklySpecialistOwnershipReview).length||new Set(labels).size!==labels.length)throw Error('Weekly specialist inventory mismatch');
 const existing=new Set(combined.categories.map(c=>c.id));
 return labels.map(label=>{
 const r=weeklySpecialistOwnershipReview[label];
 if(!r||(r.action==='distinct'?existing.has(r.canonicalId):!existing.has(r.canonicalId)))throw Error('Unreviewed weekly specialist '+label);
 return {label,...r};
 });
}
