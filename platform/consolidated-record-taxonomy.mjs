// Governance crosswalk, derived from the current central registry, not a dated snapshot.
import assert from 'node:assert/strict';
const incumbentAliases={'highest-score-in-loss':'highest-score-loss'};
const candidateAliases={'turnaround-deepest-hole-playoff':'deepest-playoff-qualifier-hole','turnaround-deepest-hole-champion':'deepest-champion-hole'};
export function consolidateRecordDefinitions(existing,manager,player){
 const all=[...existing.map(c=>({...c,ownerType:'manager',origin:'incumbent'})),...manager.map(c=>({...c,ownerType:'manager',origin:'recovered'})),...player.map(c=>({...c,ownerType:'player',origin:'recovered'}))];
 const byId=new Map(all.map(c=>[c.id,c]));assert.equal(byId.size,all.length);
 const aliases={...incumbentAliases,...candidateAliases};
 for(const [id,target] of Object.entries(aliases)){assert(byId.has(id)&&byId.has(target));assert.equal(byId.get(id).ownerType,byId.get(target).ownerType);assert(!aliases[target]);}
 // Group related definitions for navigation, without collapsing different populations.
 const family=id=>id.startsWith('champion-')||id.startsWith('player-champion-')?'Championship':/^(qb|rb|wr|te|def)-/.test(id)?'Positional scoring':id.startsWith('faab-')?'FAAB':id.startsWith('transaction-')||id.startsWith('waiver-')?'Transactions':id.startsWith('lineup-')?'Lineup optimization':id.startsWith('keeper-')||id.startsWith('draft-')?'Draft and keepers':id.startsWith('turnaround-')||id.startsWith('collapse-')?'Season trajectories':id.startsWith('playoff-')?'Playoffs':id.startsWith('rival')?'Rivalries':id.startsWith('loss-')||id.startsWith('season-loss-')?'Scoring in losses':id.startsWith('weekly-')||id.startsWith('scoring-window-')?'Weekly scoring':'General records';
 const definitions=all.filter(c=>!aliases[c.id]).map(c=>({id:c.id,title:c.title,ownerType:c.ownerType,origin:c.origin,family:family(c.id),aliases:Object.entries(aliases).filter(([id,target])=>target===c.id).map(([id])=>id),status:'held-for-publication-review'}));
 assert.equal(definitions.length,all.length-Object.keys(aliases).length);
 return {definitions,aliases,counts:{incumbent:existing.length,recovered:manager.length+player.length,totalDefinitions:all.length,confirmedAliases:Object.keys(aliases).length,remainingDefinitions:definitions.length},limitations:['Only explicit semantic equivalents consolidated; matching marks alone do not establish equivalence.','Incumbent alias holders require current canonical recomputation before publication.','Remaining definitions are not final publication approval.']};
}
