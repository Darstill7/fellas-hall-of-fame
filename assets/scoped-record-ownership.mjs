// Scoped research ownership is never merged into official ownership credits.
import {aggregateOwnership} from './combined-record-ownership.mjs';
export function buildScopedOwnership(preview,official){
 if(preview?.status!=='development-preview-not-published'||preview.officialOwnershipCredits!==0||preview.categories?.length!==140||official?.categories?.length!==154)throw Error('Incomplete scoped ownership inputs');
 for(const k of ['year','throughWeek','regularMatchups','completeScoringWeeks'])if(preview.coverage?.[k]!==official.coverage?.[k])throw Error('Ownership cutoff mismatch');
 const incumbent=new Set(official.categories.map(c=>c.id));
 const names=official.rows.map(r=>r.manager);
 const categories=preview.categories.map(c=>{
  if(incumbent.has(c.id)||c.ownershipEligible!==false||c.publication!=='scoped-preview'||!c.scope)throw Error('Unapproved ownership category '+c.id);
  return {id:c.id,title:c.title,source:'scoped-research',holders:c.holders,family:c.family,qualification:c.scope};
 });
 const scoped=aggregateOwnership(categories,preview.coverage,names,'scoped-research-only');
 const baseline=new Map(official.rows.map(r=>[r.manager,r]));
 const totals=scoped.rows.map(r=>({...r,officialTotal:baseline.get(r.manager)?.total??0,officialRank:baseline.get(r.manager)?.rank??null,scopedTotal:r.total,scopedRank:r.rank}));
 const credits=categories.reduce((n,c)=>n+new Set(c.holders.map(m=>m==='Tom'?'Thommy':m)).size,0);
 if(totals.reduce((n,r)=>n+r.scopedTotal,0)!==credits)throw Error('Scoped ownership credits mismatch');
 return {schema:'fellas-scoped-ownership-preview-v1',status:'development-preview-not-published',officialCategoryCount:official.categories.length,scopedCategoryCount:categories.length,scopedCredits:credits,officialOwnershipCreditsAdded:0,coverage:preview.coverage,rows:totals,categories:scoped.categories};
}
