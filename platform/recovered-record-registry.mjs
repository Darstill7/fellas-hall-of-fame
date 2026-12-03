// Explicit semantic review; equal holders alone never establish duplicate definitions.
import assert from 'node:assert/strict';
const aliases={
 'turnaround-deepest-hole-playoff':'deepest-playoff-qualifier-hole',
 'turnaround-deepest-hole-champion':'deepest-champion-hole'
};
const related={
 'turnaround-deepest-hole-finalist':['finalist-opening-losses'],
 'collapse-strongest-season-no-final':['best-record-no-title','season-wins'],
 'playoff-upset-largest-seed-gap':['biggest-final-seed-upset'],
 'playoff-elimination-narrowest':['closest-opening-playoff-loss','closest-semifinal-loss','closest-championship-final'],
 'playoff-elimination-biggest-margin':['largest-championship-margin'],
 'collapse-last-four-losses-playoff':['turnaround-last-four-losses-finalist'],
 'turnaround-win-streak-finalist':['winning-streak']
};
export function reviewRecoveredRegistry(categories){
 const ids=new Set(categories.map(c=>c.id));assert.equal(ids.size,categories.length);
 for(const id of [...Object.keys(aliases),...Object.keys(related)])assert(ids.has(id),id);
 return categories.map(c=>({id:c.id,title:c.title,disposition:aliases[c.id]?'alias-existing-definition':'candidate-distinct-scope',canonicalId:aliases[c.id]??c.id,relatedIds:related[c.id]??[],publication:'held-pending-full-registry-certification',reason:aliases[c.id]?'Same population, cumulative deficit metric and season scope as existing Legendary definition. Recompute existing holder; never count twice.':related[c.id]?'Different population, event scope or metric; review alongside related definitions.':'No exact equivalent identified in the initial 44-category and Legendary review; further cross-registry review required.'}));
}
