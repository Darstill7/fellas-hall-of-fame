// Candidate evidence only: current membership does not certify eligibility at lock.
export function buildKeeperCandidates(rosters,drafts,acquisitions,selections,trades,rules,supplement={rows:[]}){
 const year=rosters.season,config=rules.confirmed;
 const picks=drafts.rows.filter(r=>r.year===year&&r.provider==='sleeper');
 const byPick=new Map(picks.map(r=>[String(r.playerId),r]));
 if(!picks.length||byPick.size!==picks.length)throw Error('Missing or duplicate draft selections');
 const addMap=new Map(acquisitions.rows.filter(r=>r.year===year).map(r=>[r.receipt.id,r]));
 for(const r of supplement.rows??[]){
  if(r.year!==year)continue;
  if(!r.receipt?.id||!['add','waiver'].includes(r.receipt.type)||!r.receipt.players?.length||r.receipt.teamIds?.length!==1||String(r.receipt.teamIds[0])!==String(r.roster))throw Error('Invalid supplemental acquisition receipt');
  const old=addMap.get(r.receipt.id);
  if(old){if(old.manager!==r.manager||String(old.roster)!==String(r.roster)||old.receipt.type!==r.receipt.type||JSON.stringify(old.receipt.players.map(p=>String(p.id)).sort())!==JSON.stringify(r.receipt.players.map(p=>String(p.id)).sort()))throw Error('Conflicting supplemental acquisition receipt '+r.receipt.id);continue}
  addMap.set(r.receipt.id,r);
 }
 const adds=[...addMap.values()];
 const seen=new Set(),rows=[];
 for(const t of rosters.teams)for(const slot of ['starters','bench','reserve','taxi'])for(const p of t[slot]){
  const id=String(p.id);if(id==='0')continue;
  if(!p.name||seen.has(id))throw Error('Invalid current roster asset '+id);seen.add(id);
  const pick=byPick.get(id);
  const history=selections.rows.filter(r=>String(r.playerId)===id&&r.year<=year);
  const keeper=history.find(r=>r.year===year);
  const moves=[];
  for(const a of adds)if(a.receipt.players.some(v=>String(v.id)===id))moves.push({kind:'acquisition',manager:a.manager,date:a.receipt.date,week:a.receipt.week,id:a.receipt.id});
  for(const tr of trades.filter(r=>r.year===year))for(const s of tr.sides)if(s.incoming?.some(v=>String(v.id)===id))moves.push({kind:'trade',manager:s.manager,date:tr.date,week:tr.week,id:tr.id});
  moves.sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).length-String(b.id).length||String(a.id).localeCompare(String(b.id)));
  const last=moves.at(-1),same=last?.manager===t.manager;
  let round=null,basis='unresolved',tenure=null;
  if(same&&((last.kind==='acquisition'&&(!keeper||config.waiverReacquisitionResetsCost))||(last.kind==='trade'&&config.waiverCostFollowsTrade&&moves.some(m=>m.kind==='acquisition')))){round=config.firstKeeperRoundForFreeAgentOrWaiverAcquisition;basis=last.kind==='trade'?'conditional_inherited_acquisition_cost':'conditional_acquisition_cost';tenure=0}
  else if(pick&&(!last&&pick.manager===t.manager||same&&last.kind==='trade'&&(keeper||config.tradedDraftedPlayerUsesPriorDraftRound===true))){
   round=Math.max(config.minimumKeeperRound,pick.round+config.annualKeeperRoundEscalation);
   basis=keeper?'conditional_inherited_keeper_cost':same&&last?.kind==='trade'?'conditional_traded_draft_cost':'conditional_draft_cost';
   if(keeper){tenure=0;for(let y=year;y>=year-1;y--){if(!history.some(r=>r.year===y&&r.manager===t.manager))break;tenure++}}
  }
  rows.push({manager:t.manager,playerId:id,player:p.name,position:p.position,slot,originalDraftRound:pick?.round??null,originalDraftManager:pick?.manager??null,lastArchivedMovement:last??null,conditionalRound:round,costBasis:basis,recordedConsecutiveSelections:tenure,eligibleAtLock:null});
 }
 return {season:year+1,rosterObservedAt:rosters.collectedAt,acquisitionThroughWeek:acquisitions.coverage.find(c=>c.year===year)?.throughWeek??null,supplementObservedOn:supplement.observedOn??null,scope:'Current roster assets only; certified acquisition archive plus deduplicated supplemental ownership evidence; costs conditional, eligibility unconfirmed.',rows};
}

 // Pair checks deliberately distinguish conflicts from unresolved eligibility.
export function keeperPairAssessment(candidates,manager,playerIds,rules){
 const config=rules.confirmed;
 const ids=playerIds.map(String);
 if(ids.length>config.keepersPerTeam)return {status:'conflict',reason:'Keeper limit exceeded'};
 if(new Set(ids).size!==ids.length)return {status:'conflict',reason:'Duplicate selection'};
 const pool=new Map(candidates.rows.filter(r=>r.manager===manager).map(r=>[r.playerId,r]));
 const selected=ids.map(id=>pool.get(id));
 if(selected.some(r=>!r))return {status:'conflict',reason:'Asset not on current roster'};
 if(selected.some(r=>r.recordedConsecutiveSelections!==null&&r.recordedConsecutiveSelections>=config.maxConsecutiveKeeperYears))return {status:'conflict',reason:'Recorded keeper tenure exhausted'};
 if(selected.some(r=>r.conditionalRound===null))return {status:'unresolved',reason:'Keeper cost requires evidence or rule confirmation'};
 const rounds=selected.map(r=>r.conditionalRound);
 if(new Set(rounds).size!==rounds.length)return {status:'unresolved',reason:'Same-round draft-pick conflict; no automatic reassignment'};
 return {status:'conditional',reason:'Distinct conditional draft costs; eligibility at lock not certified',rounds};
}
