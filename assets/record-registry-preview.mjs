// Single release projection, built exclusively from shared research and verified bracket facts.
// Preview is deliberately not a public release authorization.
import {buildUnifiedRecordResearch} from './unified-record-research.mjs';
import {buildPostseasonAchievements} from './record-postseason-achievements.mjs';
import {buildScoringSpecialties} from './record-scoring-specialties.mjs';
import {reconcileRecordPolicy} from './record-reconciliation-policy.mjs';
export function buildRecordRegistryPreview(inputs){
 const research=buildUnifiedRecordResearch(inputs);
 const policy=reconcileRecordPolicy(research);
 const postseason=buildPostseasonAchievements(inputs.playoffs,inputs.guide);
 const promoted=new Set(policy.candidates.filter(c=>c.eligibleForOfficialOwnership).map(c=>c.id));
 const specialties=buildScoringSpecialties(inputs.ledger,inputs.guide,inputs.playoffs);
 const official=[...research.categories.filter(c=>c.status==='published-baseline'),...postseason.categories,...research.categories.filter(c=>promoted.has(c.id)),...specialties.categories];
 const ids=new Set(official.map(c=>c.id));
 if(ids.size!==official.length)throw Error('Duplicate official category');
 for(const p of policy.established.filter(p=>p.disposition==='distinct'))if(!ids.has(p.id))throw Error('Unmapped distinct achievement '+p.id);
 // Keep full ranked evidence in the build; browser projection includes all rank-one ties
 // and the first twenty entries, without repeating full receipt arrays for every row.
 const categories=official.map(c=>({
  id:c.id,label:c.label,family:c.family,classification:c.classification,unit:c.unit,direction:c.direction,
  description:c.description??null,qualifier:c.qualifier??null,entries:c.rankings.length,
  holders:c.holders,leaders:c.rankings.filter((r,i)=>i<20||r.rank===1)
 }));
 const ownership=Object.fromEntries(Object.keys(research.ownership).map(manager=>{
  const groups={positive:[],shame:[],neutral:[]};
  for(const c of categories.filter(c=>c.holders.includes(manager)))groups[c.classification].push(c.id);
  return [manager,{...groups,total:Object.values(groups).reduce((n,a)=>n+a.length,0)}];
 }));
 return {schema:'fellas-central-record-registry-v1',status:'preview-not-published',asOf:research.asOf,
  coverage:{regularMatchups:research.publicProjection.recoveredRegularGames,regularScope:research.scope,completedBracketYears:postseason.coverage.years,scoringSpecialties:specialties.coverage},
  categoryCount:categories.length,categories,ownership,
  reconciliation:{specialtyIds:specialties.categories.map(c=>c.id),established:policy.established,promotedCandidates:policy.candidates.filter(c=>c.eligibleForOfficialOwnership),withheldCandidates:policy.candidates.filter(c=>!c.eligibleForOfficialOwnership)}
 };
}
