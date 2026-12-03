// Definition-level reconciliation policy. No historical values or holder names.
export const establishedRecordPolicy=[
 ['Highest regular-season weekly score','highest-score','alias'],
 ['Largest regular-season victory','biggest-win','alias'],
 ['Most career regular-season wins','most-wins','alias'],
 ['Most wins in a completed regular season','season-wins','alias'],
 ['Most championships','career-championships','distinct'],
 ['Most points in a completed regular season','season-points','alias'],
 ['Closest regular-season victory','narrowest-win','alias'],
 ['Highest career regular-season winning percentage (50+ games)','win-rate','scope-conflict'],
 ['Most regular-season wins against a single opponent','rival-wins','scope-conflict'],
 ['Most championship-bracket playoff appearances','career-playoff-appearances','distinct'],
 ['Most championship-game appearances','career-final-appearances','distinct'],
 ['Best average final finish (all six Sleeper seasons)',null,'era-drilldown'],
 ['Most top-three final finishes (2020–2025)',null,'era-drilldown'],
 ['Most top-five final finishes (2020–2025)',null,'era-drilldown'],
 ['Best normalized career final finish (6+ seasons, 2016–2025)','average-finish','alias'],
 ['Most top-three finishes across 2016–2025','top-three-finishes','alias']
].map(([label,id,disposition])=>({label,id,disposition}));
export const candidatePolicy={
 'career-weekly-highs':'release-preview',
 'career-weekly-lows':'release-preview',
 'career-top-three-weeks':'release-preview',
 'career-bottom-three-weeks':'release-preview',
 'career-top-three-losses':'release-preview',
 'career-bottom-three-wins':'release-preview',
 'rival-meeting-win-streak':'release-preview',
 'rival-one-point-games':'release-preview',
 'rival-combined-points':'release-preview',
 'turnaround-largest-half-swing':'release-preview',
 'turnaround-largest-half-swing-playoff':'drilldown',
 'turnaround-deepest-hole-finalist':'review-specialty',
 'turnaround-loss-streak-playoff':'release-preview',
 'turnaround-win-streak-finalist':'release-preview',
 'collapse-half-season-swing':'release-preview',
 'collapse-half-season-swing-missed-playoffs':'drilldown',
 'collapse-lead-erosion':'release-preview',
 'collapse-first-half-wins-missed-playoffs':'release-preview',
 'collapse-strongest-season-no-final':'review-specialty',
 'playoff-biggest-semifinal-seed-upset':'review-specialty',
 'playoff-career-seed-upsets':'release-preview',
 'playoff-top-two-seed-upsets':'drilldown',
 'playoff-one-seed-eliminations':'release-preview',
 'playoff-one-seed-seasons-lost':'release-preview',
 'heartbreak-one-point-losses':'release-preview',
 'heartbreak-five-point-losses':'drilldown',
 'heartbreak-over-150-losses':'release-preview',
 'heartbreak-over-125-within-five':'drilldown',
 'fortune-season-surplus':'review-specialty',
 'heartbreak-season-shortfall':'review-specialty'
};
export function reconcileRecordPolicy(research){
 const baseline=research.categories.filter(c=>c.status==='published-baseline');
 const candidates=research.categories.filter(c=>c.status==='candidate');
 const ids=new Set(baseline.map(c=>c.id));
 for(const p of establishedRecordPolicy.filter(p=>['alias','scope-conflict'].includes(p.disposition)))if(!ids.has(p.id))throw Error('Missing established mapping '+p.id);
 if(candidates.length!==Object.keys(candidatePolicy).length||candidates.some(c=>!Object.hasOwn(candidatePolicy,c.id)))throw Error('Candidate policy coverage mismatch');
 return {established:establishedRecordPolicy,candidates:candidates.map(c=>({id:c.id,disposition:candidatePolicy[c.id],eligibleForOfficialOwnership:candidatePolicy[c.id]==='release-preview'})),baselineIds:[...ids]};
}
