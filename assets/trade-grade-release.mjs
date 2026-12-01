// Release classification is evidence-based, not an assertion of causal value.
export function classifySide(r,review){
 if(!r.candidate)return 'Special valuation';
 if(r.provisional)return 'Provisional';
 return review?.requiresReview||r.blockers.length?'Evidence-limited':'Reconciled model grade';
}
export function validateTradeGrades(d){
 if(d?.schema!=='fellas-central-trade-grades-v1'||d.status!=='QUALIFIED_MODEL_GRADES'||!Array.isArray(d.rows)||!Array.isArray(d.bangers)||new Set(d.rows.map(r=>r.id+':'+r.manager)).size!==d.rows.length||new Set(d.bangers.map(b=>b.id)).size!==d.bangers.length||d.rows.some(r=>r.classification!==classifySide(r,d.review.rows.find(v=>v.id===r.id&&v.manager===r.manager))||r.officialGrade!==null))throw Error('Invalid qualified trade grades');
 return d;
}
export function joinTradeGrades(receipts,grades,canonicalManager){
 const sides=new Map(grades.rows.map(r=>[r.id+':'+r.manager,r])),bangers=new Map(grades.bangers.map(b=>[b.id,b]));
 if(receipts.length!==bangers.size||receipts.reduce((n,t)=>n+t.sides.length,0)!==sides.size||receipts.some(t=>!bangers.has(t.id)||t.sides.some(s=>!sides.has(t.id+':'+canonicalManager(s.manager)))))throw Error('Grade receipt coverage mismatch');
 return {side:(t,s)=>sides.get(t.id+':'+canonicalManager(s.manager)),banger:t=>bangers.get(t.id)};
}
