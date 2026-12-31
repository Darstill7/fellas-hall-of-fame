import {decisionPoints,decisionStanding,signedGradePoints} from './gm-decision-display.mjs';

// The same qualified projection consumed by the Trade Museum. Identity is the
// immutable transaction ID, season and receiving manager, never player names.
const key=(year,id,manager)=>JSON.stringify([year,String(id),manager]);
export function tradeMatrixIndex(projection){
 if(!projection)return null;
 const sides=new Map(),deals=new Map();
 for(const r of projection.rows){
  const k=key(r.year,r.id,r.manager);
  if(sides.has(k))throw Error('Duplicate Trade Matrix side: '+k);
  sides.set(k,r);
  const t=key(r.year,r.id,'');
  if(!deals.has(t))deals.set(t,[]);
  deals.get(t).push(r);
 }
 return {lookup(year,id,manager){
  const side=sides.get(key(year,id,manager));
  return side?{side,peers:deals.get(key(year,id,'')).filter(r=>r.manager!==manager)}:null;
 }};
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const tradeMatrixHref=e=>'../analytics/trade-museum.html?manager='+encodeURIComponent(e.manager)+'&amp;trade='+encodeURIComponent(e.id);
export function compareTradeMatrixDecisions(a,b){
 const score=e=>e.matrix?.side?.candidate?.score??-1;
 return score(b)-score(a)||b.impact-a.impact||String(a.id).localeCompare(String(b.id));
}
export function tradeMatrixLabel(e){
 const r=e.matrix?.side;
 return r?.candidate?r.candidate.grade+' · '+r.candidate.score.toFixed(2)+'/100':r?'Scenario only':'Grade unavailable';
}
export function tradeMatrixLink(e,label='View full trade breakdown'){
 return '<a class="gm-trade-link" href="'+tradeMatrixHref(e)+'">'+esc(label)+' ›</a>';
}
// The Matrix is the deal evaluation. The distinct contribution is not a
// second letter grade: it remains the existing seasonal GM calculation.
// The names in the decision projection are joined from the original player
// receipts. Render them as a package without changing the transaction model.
function tradePackage(label,names,empty,side,extra=[]){
 const players=[...String(names||'').split(', ').filter(Boolean),...extra];
 return '<div class="gm-trade-package '+side+'"><small>'+label+'</small>'+
  (players.length?'<ul>'+players.map(name=>'<li>'+esc(name)+'</li>').join('')+'</ul>':
   '<p class="gm-empty-package">'+empty+'</p>')+'</div>';
}
export function tradeDecisionMarkup(e){
 const r=e.matrix?.side,peers=e.matrix?.peers??[];
 const label=r?.candidate?r.candidate.grade:r?'Scenario only':'Unavailable';
 const score=r?.candidate?r.candidate.score.toFixed(2)+'/100':'';
 const status=r?.classification??'Trade Matrix grade unavailable';
 const week=r?.transactionWeek;
 const impactRank=decisionStanding(e).replace(/^Trade rank #/,'#');
 const cash=r?.cashScenario;
 const faab=cash&&Number.isFinite(cash.faab)?['$'+cash.faab+' FAAB']:[];
 const tone=e.impact>0?'positive':e.impact<0?'negative':'neutral';
 return '<div class="gm-trade-decision" data-trade-decision="'+esc(e.id)+'">'+
  '<div class="gm-trade-heading"><div class="gm-trade-context"><small>Trade'+(week?' · Week '+week:'')+'</small>'+
  (peers.length?'<div class="gm-trade-peers"><small>'+ (peers.length===1?'Other side':'Other sides')+'</small>'+peers.map(p=>'<span><b>'+esc(p.manager)+'</b> <span>'+esc(p.candidate?.grade??'Scenario only')+'</span></span>').join('')+'</div>':'')+
  '<small class="gm-trade-status">'+esc(status)+(r?.provisional?' · Through Week '+r.throughWeek:'')+'</small></div>'+
  '<div class="gm-trade-grade'+(r?.candidate?'':' gm-trade-grade-unavailable')+'"><strong>'+esc(label)+'</strong><small>Trade Matrix</small>'+(score?'<span class="gm-trade-score">'+score+'</span>':'')+'</div></div>'+
  '<div class="gm-trade-packages">'+tradePackage('Received',e.name,'No player received','incoming',cash?.role==='seller'?faab:[])+
  tradePackage('Sent',e.gave,'No player sent','outgoing',cash?.role==='buyer'?faab:[])+'</div>'+
  (e.matrixScore===null?'<div class="gm-trade-excluded">Excluded from the GM grade</div>':
   '<div class="gm-trade-impact"><small class="gm-trade-impact-title">GM contribution</small><div class="gm-trade-metrics">'+
   '<div><b class="'+tone+'" data-metric="decision">'+decisionPoints(e.impact)+'</b><small>Decision pts</small></div>'+
   '<div><b class="'+tone+'" data-metric="overall">'+signedGradePoints(e.impact)+'</b><small>Overall impact</small></div>'+
   (impactRank?'<div><b data-metric="rank">'+esc(impactRank)+'</b><small>Impact rank</small></div>':'')+'</div></div>')+
  '<div class="gm-trade-actions">'+(r?'<details class="gm-trade-explanation"><summary>Why this grade?</summary><p>'+esc(r.explanation)+'</p></details>':'')+
  tradeMatrixLink(e,'Full trade')+'</div></div>';
}
