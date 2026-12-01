// Experimental outcome grades; preserve the established 60/30/5 weights
// and positive-only keeper bonus. Never treat missing evidence as certified.
import assert from 'node:assert/strict';
const clamp=n=>Math.max(0,Math.min(100,n)),round=n=>Math.round(n*100)/100;
export const letter=n=>n==null?null:([[97,'A+'],[93,'A'],[90,'A-'],[87,'B+'],[83,'B'],[80,'B-'],[77,'C+'],[73,'C'],[70,'C-'],[67,'D+'],[63,'D'],[60,'D-']].find(([v])=>n>=v)?.[1]??'F');
const key=r=>r.id+':'+r.manager;
function variant(r,include){
 const extra=include?r.assets.flatMap(a=>a.boundaries.filter(b=>b.disposition==='UNRESOLVED')):[];
 if(r.utility===null||extra.some(b=>b.baseline===null))return null;
 const starts=r.assets.flatMap(a=>a.observed).concat(extra);
 const used=r.assets.filter(a=>a.observed.length||include&&a.boundaries.some(b=>b.disposition==='UNRESOLVED')).length;
 return {utility:r.utility+extra.reduce((n,b)=>n+b.points-b.baseline,0),starts:starts.length,observations:starts,positive:starts.filter(b=>b.points>b.baseline).length,used,exposure:r.exposure===null?null:r.exposure+extra.length};
}
export function buildCandidates(rows,{postseason=[],regularGames=[]}={}){
 const post=new Map(postseason.map(r=>[key(r),r]));
 const groups=new Map();for(const r of rows){if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);}
 return rows.map(r=>{
  const peers=groups.get(r.id).filter(p=>p!==r);
  const window=Math.max(1,r.throughWeek-r.transactionWeek+1);
  const postEvidence=post.get(key(r))??null;
  const regularSensitive=new Set(r.assets.flatMap(a=>a.observed.map(p=>p.week))).size; // diagnostic only; never causal
  const sensitiveCount=observations=>{
   const pointsByWeek=new Map();for(const p of observations)pointsByWeek.set(p.week,(pointsByWeek.get(p.week)??0)+p.points);
   const wins=regularGames.filter(g=>g.year===r.year&&g.stage==='regular'&&((g.home===r.manager&&g.homeScore>g.awayScore)||(g.away===r.manager&&g.awayScore>g.homeScore))&&pointsByWeek.has(g.week)&&pointsByWeek.get(g.week)>=Math.abs(g.homeScore-g.awayScore));
   return new Set(wins.map(g=>g.week)).size;
  };
  const regularCount=sensitiveCount(r.assets.flatMap(a=>a.observed));
  const bracketCount=postEvidence?.sensitiveCount??null;
  const bracketUpper=postEvidence?.maxSensitiveCount??2;
  const keeperBonus=Math.min(5,2*r.keeperRetention.length);
  const blockers=[...r.issues];
  if(r.kind!=='player-trade')blockers.push('Player-for-FAAB requires separate economic model');
  if(r.unresolvedBoundaryStarts)blockers.push('Unresolved boundary observations');
  if(r.assets.some(a=>a.exitWeekBasis==='CALENDAR_ESTIMATE'))blockers.push('Calendar-estimated departure');
  if(r.provisional)blockers.push('Season ongoing');
  if(!postEvidence||postEvidence.reconciled===false)blockers.push('Postseason evidence incomplete');
  if(r.netFaab!==0&&r.year!==2026)blockers.push('Historical FAAB budget unverified');
  const unknownAsset=r.issues.includes('Unadjudicated pick compensation')||r.netFaab!==0&&r.year!==2026;
  const knownAsset=unknownAsset?null:clamp(75+(r.year===2026?r.netFaab:0));
  const scenario=(include,assetOverride=null,bracketOverride=null)=>{
   const v=variant(r,include),others=peers.map(p=>variant(p,include));
   if(r.kind!=='player-trade'||!v||!v.exposure||!others.length||others.some(p=>!p))return null;
   // Multi-team benchmark is a peer mean, not an outgoing package counterfactual.
   const diff=v.utility-others.reduce((n,p)=>n+p.utility,0)/others.length;
   const production=.5*clamp(75+3*diff/window)+.25*clamp(65+3*v.utility/window)+.15*clamp(50+50*v.starts/v.exposure)+.10*clamp(65+5*v.utility/v.exposure);
   const lineup=.40*clamp(75+4*(v.starts?v.utility/v.starts:0))+.25*(v.starts?50+50*v.positive/v.starts:50)+.05*(50+50*v.used/r.incoming.length)+.15*(75+25*Math.min(1,3*sensitiveCount(v.observations)/window))+.15*(75+25*Math.min(1,(bracketOverride??bracketCount??0)/2));
   const asset=assetOverride??knownAsset??75;
   const base=round((60*production+30*lineup+5*asset)/95);
   return {production:round(production),lineup:round(lineup),asset,base,score:round(Math.min(100,base+keeperBonus)),grade:letter(round(Math.min(100,base+keeperBonus)))};
  };
  const candidate=scenario(false),inclusive=scenario(true);
  const low=scenario(false,unknownAsset?0:knownAsset),high=scenario(false,unknownAsset?100:knownAsset);
  const bracketLow=scenario(false,null,bracketCount??0),bracketHigh=scenario(false,null,Math.max(bracketCount??0,bracketUpper));
  const postseasonIncomplete=postEvidence?.titleMarginCoverage!=='VERIFIED_NO_TITLE_BRACKET_WINS'&&postEvidence?.titleCoverage!=='VERIFIED_NONPARTICIPANT'&&(!postEvidence||postEvidence.reconciled===false||bracketCount===null);
  const leading=r.assets.map(a=>({name:a.name,points:round(a.observed.reduce((n,p)=>n+p.points,0)),starts:a.observed.length})).filter(a=>a.starts).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name))[0];
  const peerUtility=peers.every(p=>p.utility!==null)?round(peers.reduce((n,p)=>n+p.utility,0)/peers.length):null;
  const explanation=r.manager+' received '+(r.incoming.map(p=>p.name).join(', ')||'FAAB')+' and sent '+(r.outgoing.map(p=>p.name).join(', ')||'FAAB')+'. Recorded '+r.starts+' attributed regular-season starts for '+r.points.toFixed(2)+' points'+(r.utility!==null?' and '+r.utility.toFixed(2)+' points above the observed positional starter quartile':'')+'. '+(keeperBonus?'Potential +'+keeperBonus+' keeper retention bonus. ':'')+(postEvidence?'Documented title-bracket contribution: '+(postEvidence.bracketPoints??'unknown')+' title-bracket points. ':'')+(blockers.length?'Limitations: '+blockers.join('; ')+'.':'')+(leading?' Leading acquired starter: '+leading.name+' ('+leading.points.toFixed(2)+' points across '+leading.starts+' starts). ':'')+(peerUtility!==null&&r.utility!==null&&r.kind==='player-trade'?' Relative to '+(peers.length>1?'the other managers’ average':'the other receiving package')+', this side recorded '+Math.abs(round(r.utility-peerUtility)).toFixed(2)+' '+(r.utility>=peerUtility?'more':'fewer')+' positional surplus points. ':'')+(r.netFaab?' Net FAAB: '+(r.netFaab>0?'+':'')+r.netFaab+'. ':'')+(r.voidedPicks?' Historical voided pick transfers carry no realized value. ':'')+(regularCount?' '+regularCount+' regular-season winning margins were no larger than acquired starter production. ':'')+' No causal win claim.';
  return {...r,candidate,inclusiveBoundaryScenario:inclusive,assetSensitivity:low&&high?[low.score,high.score]:null,assetBasis:unknownAsset?'UNCERTAIN_COMPENSATION':'KNOWN_RECEIPT_NEUTRAL_OR_2026_BUDGET',postseasonSensitivity:postseasonIncomplete&&bracketLow&&bracketHigh?[bracketLow.score,bracketHigh.score]:null,keeperBonus,postseason:postEvidence,regularMarginSensitiveWeeks:regularCount,observedStartWeeks:regularSensitive,blockers,explanation,officialGrade:null};
 });
}
export function aggregateCandidates(rows){
 const map=new Map();
 for(const r of rows.filter(r=>r.candidate&&r.kind==='player-trade')){
  const k=r.manager;if(!map.has(k))map.set(k,[]);map.get(k).push(r);
 }
 return [...map].map(([manager,rs])=>({manager,sides:rs.length,mean:round(rs.reduce((n,r)=>n+r.candidate.score,0)/rs.length),provisionalSides:rs.filter(r=>r.provisional).length,officialGrade:null})).sort((a,b)=>a.manager.localeCompare(b.manager));
}

 // Directional head-to-head: each shared event counts once per pair.
 // A three-way event is not interpreted as a bilateral asset exchange.
 export function buildHeadToHead(rows){
 const groups=new Map(),pairs=new Map();
 for(const r of rows){if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);}
 for(const rs of groups.values())for(const a of rs)for(const b of rs){
 if(a===b||a.kind!=='player-trade'||!a.candidate||!b.candidate)continue;
 const k=a.manager+'|'+b.manager;
 if(!pairs.has(k))pairs.set(k,{manager:a.manager,opponent:b.manager,events:[]});
 pairs.get(k).events.push({id:a.id,year:a.year,score:a.candidate.score,opponentScore:b.candidate.score,multiTeam:rs.length>2,provisional:a.provisional});
 }
 return [...pairs.values()].map(p=>({...p,count:p.events.length,mean:round(p.events.reduce((n,e)=>n+e.score,0)/p.events.length),opponentMean:round(p.events.reduce((n,e)=>n+e.opponentScore,0)/p.events.length),officialGrade:null})).sort((a,b)=>a.manager.localeCompare(b.manager)||a.opponent.localeCompare(b.opponent));
 }
 // Banger is a descriptive entertainment index, deliberately not a grade.
 // No unverifiable player reputation or imagined league reaction.
 export function buildBangers(rows,{featuredIds=[],headlineIds=[]}={}){
 const groups=new Map();for(const r of rows){if(!groups.has(r.id))groups.set(r.id,[]);groups.get(r.id).push(r);}
 return [...groups].map(([id,rs])=>{
 const players=rs.reduce((n,r)=>n+r.incoming.length,0);
 const total=rs.reduce((n,r)=>n+r.points,0);
 const reasons=[];
 if(players>=4)reasons.push('Four or more players moved');
 if(players>=7)reasons.push('Seven or more players moved');
 if(rs.length>=3)reasons.push('Multi-manager deal');
 if(total>=200)reasons.push('200+ attributed regular-season starter points');
 if(featuredIds.includes(id))reasons.push('Documented franchise-defining trade storyline');
 if(headlineIds.includes(id))reasons.push('Documented championship trade headline');
 if(rs.some(r=>r.keeperRetention.length))reasons.push('Observed later keeper retention');
 if(rs.some(r=>(r.postseason?.bracketPoints??0)>=25))reasons.push('25+ documented title-bracket points on one side');
 return {id,year:rs[0].year,players,participants:rs.map(r=>r.manager),rating:Math.min(5,Math.max(featuredIds.includes(id)?4:1,headlineIds.includes(id)?4:1,1+reasons.length)),reasons,status:'EXPERIMENTAL_RULE_BASED',provisional:rs[0].provisional};
 });
 }

export function attachCashScenarios(rows,cases){
 const byId=new Map(cases.map(c=>[c.id,c]));
 return rows.map(r=>{
  if(r.kind!=='player-for-FAAB')return r;
  const c=byId.get(r.id);assert(c,'Missing archived cash scenario '+r.id);
  const buyer=r.manager===c.buyer;
  assert(buyer||r.manager===c.seller,'Cash scenario manager mismatch');
  assert.equal(r.netFaab,buyer?-c.faab:c.faab);
  const scenarios=c.sensitivity.filter(s=>s.manager===r.manager).map(s=>({assumedUtilityPerFaab:s.assumedUtilityPerFaab,score:s.score,grade:s.grade}));
  assert.equal(scenarios.length,4);
  return {...r,cashScenario:{role:buyer?'buyer':'seller',player:c.player,faab:c.faab,scenarios,archivedPlayerPoints:c.recordedThroughW16,archivedPlayerStarts:c.recordedStartsThroughW16,laterSellerBidTotal:c.laterVerifiedBidTotal,rankingEligible:false,source:'Archived FAAB sensitivity; hypothetical exchange rates, not observed market value'},explanation:r.explanation+' Separate historical FAAB valuation sensitivity is available; not directly comparable to player-package grades.'};
 });
}
export function buildSeasonManagerCandidates(rows){
 const years=[...new Set(rows.map(r=>r.year))].sort();
 return years.flatMap(year=>aggregateCandidates(rows.filter(r=>r.year===year)).map(r=>({...r,year})));
}
export function buildCandidateReview(rows){
 const byTrade=new Map();
 for(const r of rows){if(!byTrade.has(r.id))byTrade.set(r.id,[]);byTrade.get(r.id).push(r);}
 const items=rows.filter(r=>r.kind==='player-trade').map(r=>{
 const peerIssues=byTrade.get(r.id).some(p=>p.issues.length||p.unresolvedBoundaryStarts||p.assets.some(a=>a.exitWeekBasis==='CALENDAR_ESTIMATE'));
 const gradeChanged=!!(r.candidate&&r.inclusiveBoundaryScenario&&r.candidate.grade!==r.inclusiveBoundaryScenario.grade);
 const assetGradeChanged=!!(r.assetSensitivity&&letter(r.assetSensitivity[0])!==letter(r.assetSensitivity[1]));
 const postseasonGradeChanged=!!(r.postseasonSensitivity&&letter(r.postseasonSensitivity[0])!==letter(r.postseasonSensitivity[1]));
 return {id:r.id,year:r.year,manager:r.manager,gradeChanged,assetGradeChanged,postseasonGradeChanged,peerIssues,blockers:r.blockers,requiresReview:peerIssues||gradeChanged||assetGradeChanged||postseasonGradeChanged||r.blockers.length>0};
 });
 return {rows:items,summary:{reviewRequired:items.filter(r=>r.requiresReview).length,boundarySensitive:items.filter(r=>r.gradeChanged).length,assetSensitive:items.filter(r=>r.assetGradeChanged).length,postseasonSensitive:items.filter(r=>r.postseasonGradeChanged).length,peerEvidenceSensitive:items.filter(r=>r.peerIssues).length}};
}
