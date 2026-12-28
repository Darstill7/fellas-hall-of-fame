// Presentation only: never feed these units into grade calculations or rankings.
export const DECISION_POINT_SCALE=10;
export const signedGradePoints=v=>Math.abs(v)<.005?'0.00':(v>0?'+':'')+v.toFixed(2);
export function decisionPoints(impact){
 const value=impact*DECISION_POINT_SCALE;
 const magnitude=Math.abs(value).toFixed(1);
 return Number(magnitude)===0?'0.0':(value>0?'+':'−')+magnitude;
}
export function decisionStanding(e){
 const category={draft:'Draft',keeper:'Keeper',trade:'Trade',pickup:'Waiver'}[e.source];
 return e.decisionRank&&e.decisionCount?category+' rank #'+e.decisionRank+' of '+e.decisionCount:'';
}
export const DECISION_SCALE_NOTE='Decision points are 10× the estimated overall GM grade impact, before category caps and shared offsets. Overall and category grades stay on the 100-point scale.';
