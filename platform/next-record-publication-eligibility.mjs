// Publication eligibility is deliberately separate from statistical verification.
import assert from 'node:assert/strict';
export function buildNextRecordEligibility(inventory){
 const reviewed=new Map([...inventory.frontOfficeReview,...inventory.championshipKeeperReview].map(r=>[r.id,r]));
 const known=new Set(inventory.rows.map(r=>r.id));
 const rows=inventory.rows.map(r=>{
  const review=reviewed.get(r.id);
  let disposition='held-cross-registry-review',reason='Statistical audit passed; explicit cross-registry scope and eligibility decision still required.',canonicalId=r.id;
  if(r.disposition==='certified-published'){disposition='existing-published';reason='Already in released matchup collection.';}
  else if(r.disposition==='certified-alias-no-credit'){disposition='existing-alias';canonicalId=r.canonicalId;reason='Already represented by incumbent canonical definition.';}
  else if(review?.action==='alias-no-extra-credit'){disposition='suppressed-alias';canonicalId=review.canonicalId;reason=review.reason;assert(known.has(canonicalId)&&canonicalId!==r.id);}
  else if(r.ownerType==='player'){disposition='held-player-catalog';reason='Separate stable-ID ownership; never credit manager totals. Review player catalog overlaps.';}
  else if(r.family==='lineup'){disposition='held-hindsight-scope';reason='Retrospective observed roster optimum, not verified pre-lock eligibility or causal skill; separate scoped statistics pending UI disclosure.';}
  else if(['transaction','waiver-production'].includes(r.family)){disposition='held-archive-scope';reason='Complete archived transaction windows limited to 2020–2022; cannot represent league-wide or current career records.';}
  else if(review){disposition='eligible-scoped-preview';reason=review.reason;}
  assert(r.scope&&r.entries>0,r.id);
  if(r.titleMatches.length&&disposition==='eligible-scoped-preview'){disposition='held-cross-registry-review';reason='Matching incumbent title requires semantic comparison.';}
  return {...r,canonicalId,eligibility:disposition,reason,publicOwnership:false};
 });
 const totals={};for(const r of rows)totals[r.eligibility]=(totals[r.eligibility]??0)+1;
 assert.equal(rows.length,292);assert.equal(totals['existing-published'],70);assert.equal(totals['existing-alias'],2);assert.equal(totals['suppressed-alias'],16);
 assert.equal(totals['eligible-scoped-preview'],140);assert.equal(totals['held-player-catalog'],19);assert.equal(totals['held-hindsight-scope'],16);assert.equal(totals['held-archive-scope'],29);
 return {schema:'fellas-next-record-eligibility-v1',status:'development-preview-not-published',totals,rows};
}
