// Semantic review of championship and keeper candidates; publication remains held.
import assert from 'node:assert/strict';
export function reviewChampionshipKeeperDefinitions(categories){
 assert.equal(categories.length,55);
 const byId=new Map(categories.map(c=>[c.id,c]));assert.equal(byId.size,55);
 const rows=categories.map(c=>{
  assert(c.scope&&c.entries===c.rankings.length,c.id);
  const alias=/^champion-(championship|semifinal)-(qb|te|def)-position-group-(max|min)$/.test(c.id);
  const canonicalId=alias?c.id.replace('position-group','individual-starter'):c.id;
  if(alias){
   const t=byId.get(canonicalId);assert(t&&t.direction===c.direction&&t.unit===c.unit,c.id);
   const marks=a=>a.rankings.map(r=>JSON.stringify([r.manager,r.year,r.week,r.value,r.rank])).sort();
   assert.deepEqual(marks(c),marks(t),c.id+' single-slot parity');
  }
  const peer=c.id.startsWith('draft-peer-return');
  const keeper=c.id.startsWith('keeper-');
  const action=alias?'alias-no-extra-credit':'independent-audit-required';
  const reason=alias?'Exactly one QB, TE or DEF in every observed champion lineup; group and individual marks are identical for this observed scope. Recheck parity on refresh.':peer?'Same-year round-position nonkeeper peer comparison; descriptive observed return, not draft skill.':keeper?'Original drafting roster observed starts only; no inferred uninterrupted ownership or opportunity cost.':'Observed title-winning semifinal or final lineup only; distinct from all playoff participants and regular season.';
  return {id:c.id,canonicalId,action,reason,title:c.title,scope:c.scope,entries:c.entries,publication:'held'};
 });
 assert.equal(rows.filter(r=>r.action==='alias-no-extra-credit').length,12);
 assert.equal(rows.filter(r=>r.action==='independent-audit-required').length,43);
 return rows;
}
