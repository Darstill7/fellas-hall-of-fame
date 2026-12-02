// Release classification is evidence-based, not an assertion of causal value.
export function classifySide(r,review){
 if(!r.candidate)return 'Special valuation';
 if(r.provisional)return 'Provisional';
 return review?.requiresReview||r.blockers.length?'Evidence-limited':'Reconciled model grade';
}
export function validateTradeGrades(d){
 if(d?.schema!=='fellas-central-trade-grades-v1'||d.status!=='QUALIFIED_MODEL_GRADES'||!Array.isArray(d.rows)||!Array.isArray(d.bangers)||new Set(d.rows.map(r=>r.id+':'+r.manager)).size!==d.rows.length||new Set(d.bangers.map(b=>b.id)).size!==d.bangers.length||d.rows.some(r=>r.classification!==classifySide(r,d.review.rows.find(v=>v.id===r.id&&v.manager===r.manager))||r.officialGrade!==null))throw Error('Invalid qualified trade grades');
 const key=r=>r.id+':'+r.manager;
 const reviews=d.review?.rows;
 if(!Array.isArray(reviews)||new Set(reviews.map(key)).size!==reviews.length)throw Error('Duplicate or missing trade review records');
 const bySide=new Map(d.rows.map(r=>[key(r),r]));
 const byReview=new Map(reviews.map(r=>[key(r),r]));
 if(reviews.some(r=>!bySide.get(key(r))?.candidate)||d.rows.some(r=>r.candidate&&!byReview.has(key(r))))throw Error('Trade review coverage mismatch');
 const candidates=d.rows.filter(r=>r.candidate);
 if(d.summary?.sides!==d.rows.length||d.summary.candidates!==candidates.length||d.summary.withheld!==d.rows.length-candidates.length||d.summary.official!==0)throw Error('Trade release summary mismatch');
 if(d.rows.some(r=>!Number.isFinite(r.keeperBonus)||r.keeperBonus<0||!Array.isArray(r.blockers)))throw Error('Invalid keeper bonus or blocker metadata');
 return d;
}
export function joinTradeGrades(receipts,grades,canonicalManager){
 const sides=new Map(grades.rows.map(r=>[r.id+':'+r.manager,r])),bangers=new Map(grades.bangers.map(b=>[b.id,b]));
 if(receipts.length!==bangers.size||receipts.reduce((n,t)=>n+t.sides.length,0)!==sides.size||receipts.some(t=>!bangers.has(t.id)||t.sides.some(s=>!sides.has(t.id+':'+canonicalManager(s.manager)))))throw Error('Grade receipt coverage mismatch');
 return {side:(t,s)=>sides.get(t.id+':'+canonicalManager(s.manager)),banger:t=>bangers.get(t.id)};
}

export function managerHeadToHead(grades,manager,tradeIds){
 const allowed=new Set(tradeIds);
 const rows=new Map(grades.rows.map(r=>[r.id+':'+r.manager,r]));
 const seen=new Set();
 const mean=xs=>Math.round(xs.reduce((n,x)=>n+x,0)/xs.length*100)/100;
 const letter=n=>[[97,'A+'],[93,'A'],[90,'A-'],[87,'B+'],[83,'B'],[80,'B-'],[77,'C+'],[73,'C'],[70,'C-'],[67,'D+'],[63,'D'],[60,'D-']].find(([v])=>n>=v)?.[1]??'F';
 return grades.headToHead.filter(p=>p.manager===manager).map(p=>{
  const events=p.events.filter(e=>allowed.has(e.id)).map(e=>{
   const key=p.opponent+':'+e.id;
   if(seen.has(key))throw Error('Duplicate head-to-head event');seen.add(key);
   const own=rows.get(e.id+':'+manager),peer=rows.get(e.id+':'+p.opponent);
   if(!own?.candidate||!peer?.candidate||own.candidate.score!==e.score||peer.candidate.score!==e.opponentScore)throw Error('Head-to-head score mismatch');
   return {...e,grade:own.candidate.grade,opponentGrade:peer.candidate.grade,classification:own.classification,opponentClassification:peer.classification};
  }).sort((a,b)=>b.year-a.year||b.id.localeCompare(a.id));
  if(!events.length)return null;
  const ownMean=mean(events.map(e=>e.score)),opponentMean=mean(events.map(e=>e.opponentScore));
  return {opponent:p.opponent,count:events.length,ownMean,opponentMean,ownGrade:letter(ownMean),opponentGrade:letter(opponentMean),multiTeamCount:events.filter(e=>e.multiTeam).length,qualifiedCount:events.filter(e=>e.classification!=='Reconciled model grade'||e.opponentClassification!=='Reconciled model grade').length,events};
 }).filter(Boolean).sort((a,b)=>b.count-a.count||a.opponent.localeCompare(b.opponent));
}
