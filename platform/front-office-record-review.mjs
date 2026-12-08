// Semantic dispositions for the 101 recovered Front Office definitions.
// No holder certification or publication is implied by this review.
import assert from 'node:assert/strict';
const positions=['qb','rb','wr','te','def'];
const decisions=new Map();
function add(id,action,reason,canonicalId=null){
 assert(!decisions.has(id),id);decisions.set(id,{id,action,reason,canonicalId});
}
for(const p of positions){
 for(const suffix of ['max','min']){
  const individual=p+'-individual-starter-'+suffix,group=p+'-position-group-'+suffix;
  add(individual,'independent-audit-required','Individual started player points, attributed to the historical manager; observed reconciled lineups only.');
  if(['qb','def'].includes(p))add(group,'alias-no-extra-credit','Exactly one starter at this position in every qualifying lineup; group total equals individual score.',individual);
  else add(group,'independent-audit-required','Sum of all starters at this position including eligible FLEX; distinct from individual starter maximum/minimum.');
  for(const kind of ['completed-season-total','completed-season-average','observed-career-average']){
   add(p+'-'+kind+'-'+suffix,'independent-audit-required','Explicit season/career qualification and observed lineup coverage; totals and per-week averages are different metrics.');
  }
 }
 for(const kind of ['observed-career-total','weekly-scoring-titles','consecutive-weekly-titles','season-weekly-titles','largest-team-scoring-share','largest-head-to-head-position-edge']){
  add(p+'-'+kind+'-max','independent-audit-required','Distinct positional statistic; verify population, exact values, ties and source coverage before publication.');
 }
 add(p+'-highest-position-score-in-loss-max','independent-audit-required','Overall team matchup loss, not positional head-to-head loss; wording explicitly preserves the original sum of all starters comparison.');
}
for(const metric of ['completedClaims','paidWins','zeroDollarWins','failedClaims','completedBidSpend']){
 for(const suffix of ['max','min'])add('faab-season-'+metric+'-'+suffix,'independent-audit-required','Completed seasons with verified waiver windows; descriptive volume or expenditure, not skill. Check zero-activity eligibility and cross-registry semantic overlaps.');
 add('faab-career-'+metric+'-max','independent-audit-required','Observed completed-season career aggregation; verify historical ownership and full qualifying window coverage.');
}
add('faab-largest-winning-bid','independent-audit-required','Largest single successful bid; failed bids excluded, no free-agent or trade-budget inference.');
assert.equal(decisions.size,101);
export function reviewFrontOfficeDefinitions(categories){
 assert.equal(categories.length,101);
 const seen=new Set(),byId=new Map(categories.map(c=>[c.id,c]));
 assert.equal(byId.size,101);
 const rows=categories.map(c=>{
  const d=decisions.get(c.id);assert(d&&!seen.has(c.id)&&c.scope&&c.entries===c.rankings.length,c.id);seen.add(c.id);
  if(d.canonicalId){
   const target=byId.get(d.canonicalId);assert(target&&target.direction===c.direction&&target.unit===c.unit,c.id);
   const marks=a=>a.rankings.map(r=>JSON.stringify([r.manager,r.year,r.week,r.value,r.rank])).sort();
   assert.deepEqual(marks(c),marks(target),'Single-slot alias parity '+c.id);
  }
  return {...d,title:c.title,scope:c.scope,unit:c.unit,direction:c.direction,entries:c.entries,publication:'held'};
 });
 assert.equal(rows.filter(r=>r.action==='alias-no-extra-credit').length,4);
 assert(rows.filter(r=>r.id.includes('highest-position-score-in-loss')).every(r=>r.title.includes('overall matchup loss')&&r.scope.includes('regardless of the positional result')));
 assert.equal(rows.filter(r=>r.action==='independent-audit-required').length,97);
 return rows;
}
