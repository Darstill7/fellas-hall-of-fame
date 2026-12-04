// Semantic dispositions for the 72 matchup-driven candidates. Research only.
import assert from 'node:assert/strict';
const aliases={'turnaround-deepest-hole-playoff':'deepest-playoff-qualifier-hole','turnaround-deepest-hole-champion':'deepest-champion-hole'};
const family=id=>{
 if(/^loss-over-\d+-within-5$/.test(id))return 'heartbreak-high-score-close-loss';
 if(/^loss-over-\d+$/.test(id))return 'heartbreak-high-score-loss';
 if(/^loss-by-\d+-or-less$/.test(id))return 'heartbreak-margin';
 if(/^season-loss-over-/.test(id))return 'heartbreak-season';
 if(/^rivalry-loss-over-/.test(id))return 'heartbreak-rivalry';
 if(/^scoring-window-/.test(id))return 'scoring-stretches';
 if(/^weekly-(high|low)/.test(id))return 'weekly-scoring-titles';
 if(/^turnaround-largest-half-swing/.test(id))return 'half-season-improvement';
 if(/^collapse-half-season-swing/.test(id))return 'half-season-decline';
 if(/^turnaround-deepest-hole/.test(id))return 'deficit-recovery';
 if(/^playoff-upset-largest/.test(id))return 'playoff-seed-upsets';
 if(/^playoff-elimination-/.test(id))return 'playoff-eliminations';
 return id;
};
const related={
 'loss-over-125':['high-score-losses'], // strict >125 versus incumbent >=120
 'loss-by-3-or-less':['nailbiters','one-score-drama'], // losses only
 'turnaround-deepest-hole-finalist':['finalist-opening-losses'], // cumulative deficit vs opening losses
 'collapse-strongest-season-no-final':['best-record-no-title','season-wins'], // finalist exclusion; wins vs win rate
 'playoff-upset-largest-seed-gap':['biggest-final-seed-upset'], // all rounds vs final
 'playoff-elimination-narrowest':['closest-opening-playoff-loss','closest-semifinal-loss','closest-championship-final'],
 'playoff-elimination-biggest-margin':['largest-championship-margin'],
 'turnaround-win-streak-finalist':['winning-streak']
};
export function buildMatchupReview(categories,existing){
 assert.equal(categories.length,72);
 const known=new Set(existing.map(r=>r.id??r.key));
 const seen=new Set();
 const rows=categories.map(c=>{
  assert(!seen.has(c.id)&&!known.has(c.id),c.id);seen.add(c.id);
  assert(c.scope&&c.entries===c.rankings.length,c.id);
  const alias=aliases[c.id];if(alias)assert(known.has(alias),alias);
  const links=related[c.id]??[];for(const id of links)assert(known.has(id),id);
  return {id:c.id,canonicalId:alias??c.id,family:family(c.id),disposition:alias?'alias-existing':'distinct-definition-review-complete',relatedExisting:links,ownershipPolicy:alias?'no-additional-credit':'one-credit-per-canonical-category-per-manager; family grouping is navigation only',publication:'held',scope:c.scope};
 });
 assert.equal(rows.filter(r=>r.disposition==='alias-existing').length,2);
 return {schema:'fellas-matchup-record-review-v1',status:'research-only',candidateCount:rows.length,aliases:2,distinctCandidates:70,rows};
}
