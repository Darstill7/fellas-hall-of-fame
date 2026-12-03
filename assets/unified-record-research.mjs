// Shared research registry. Existing public output remains unchanged during migration.
import {buildExpandedRecords} from './expanded-records-engine.mjs';
import {expandedRecordDefinitions} from './expanded-record-definitions.mjs';
import {buildScoringRecordCandidates} from './record-scoring-candidates.mjs';
import {buildRivalryRecordCandidates} from './record-rivalry-candidates.mjs';
import {buildSeasonTrajectoryCandidates} from './record-season-trajectory-candidates.mjs';
import {buildPlayoffRecordCandidates} from './record-playoff-candidates.mjs';
import {buildHeartbreakRecordCandidates} from './record-heartbreak-candidates.mjs';
// Explicit taxonomy, not inferred from numerical rank. Review before public release.
const shame=new Set(['lowest-score','highest-score-loss','biggest-defeat','narrowest-defeat','high-score-losses']);
const neutral=new Set(['lowest-score-win','most-games','points-against','wins-below-100','one-score-drama','rival-games','seasons-played']);
const identity=n=>n==='Tom'?'Thommy':n;
export function buildUnifiedRecordResearch({template,ledger,placements,career,guide,playoffs,allPlay}){
 let legacy;
 const publicProjection=buildExpandedRecords({...template,categories:expandedRecordDefinitions},ledger,placements,career.asOf,{onRankings:rows=>legacy=rows});
 const families=[
  ['weekly-scoring',buildScoringRecordCandidates(ledger,guide)],
  ['rivalry',buildRivalryRecordCandidates(ledger)],
  ['season-trajectory',buildSeasonTrajectoryCandidates(ledger,guide,playoffs)],
  ['playoff',buildPlayoffRecordCandidates(playoffs,ledger)],
  ['heartbreak-fortune',buildHeartbreakRecordCandidates(ledger,allPlay,playoffs)]
 ];
 const managerNames=new Set(ledger.games.filter(g=>g.stage==='regular').flatMap(g=>[g.home,g.away]).map(identity));
 const seen=new Set();
 const normalize=(c,family,status)=>{
  const id=c.id??c.key;
  if(seen.has(id))throw Error('Duplicate category '+id);seen.add(id);
  const classification=c.classification??(shame.has(id)?'shame':neutral.has(id)?'neutral':'positive');
  const rankings=c.rankings.map(r=>{
   const owners=[...new Set((r.managers??[r.manager]).map(identity))].sort();
   if(!owners.length||owners.some(n=>!managerNames.has(n)))throw Error('Unknown owner '+id);
   if(!Number.isFinite(r.value)||!Number.isInteger(r.rank)||r.rank<1)throw Error('Invalid ranked row '+id);
   return {...r,...(r.manager?{manager:identity(r.manager)}:{}),...(r.opponent?{opponent:identity(r.opponent)}:{}),owners};
  });
  const holders=[...new Set(rankings.filter(r=>r.rank===1).flatMap(r=>r.owners))].sort();
  // Preserve zero-valued legacy leaders for parity, but do not award empty candidate records.
  const owners=status==='candidate'&&rankings[0]?.value===0?[]:holders;
  return {id,label:c.label,family,classification,status,unit:c.unit,direction:c.direction,description:c.description??null,qualifier:c.qualifier??null,rankings,holders:owners};
 };
 const categories=[...legacy.map(c=>normalize(c,c.group,'published-baseline')),...families.flatMap(([family,o])=>o.categories.map(c=>normalize(c,family,'candidate')))];
 const ownership=Object.fromEntries([...managerNames].sort().map(manager=>{
  const groups={published:{positive:[],shame:[],neutral:[]},candidate:{positive:[],shame:[],neutral:[]}};
  for(const c of categories.filter(c=>c.holders.includes(manager))){
   const bucket=c.status==='candidate'?'candidate':'published';
   groups[bucket][c.classification].push(c.id);
  }
  return [manager,groups];
 }));
 return {schema:'fellas-unified-record-research-v1',status:'research-not-published',asOf:career.asOf,scope:publicProjection.scope,counts:{baseline:legacy.length,candidates:categories.length-legacy.length},coverage:Object.fromEntries(families.map(([name,o])=>[name,o.coverage])),categories,ownership,publicProjection};
}
