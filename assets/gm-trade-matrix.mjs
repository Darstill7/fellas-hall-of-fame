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
export function tradeDecisionMarkup(e){
 const r=e.matrix?.side,peers=e.matrix?.peers??[];
 const label=r?.candidate?r.candidate.grade:r?'Scenario only':'Unavailable';
 const score=r?.candidate?r.candidate.score.toFixed(2)+'/100':'';
 const status=r?.classification??'Trade Matrix grade unavailable';
 const week=r?.transactionWeek;
 return '<div class="gm-trade-decision" data-trade-decision="'+esc(e.id)+'">'+
  '<div class="gm-trade-heading"><div><small>Trade'+(week?' · Week '+week:'')+'</small>'+
  '<b>'+esc(e.name||'No player received')+'</b></div>'+
  '<div class="gm-trade-grade"><strong>'+esc(label)+'</strong><small>Trade Matrix'+(score?' · '+score:'')+'</small></div></div>'+
  '<small>Sent: '+esc(e.gave||'No player sent')+'</small>'+
  '<small class="gm-trade-status">'+esc(status)+(r?.provisional?' · Through Week '+r.throughWeek:'')+'</small>'+
  (peers.length?'<small>Other '+(peers.length===1?'side':'sides')+': '+peers.map(p=>esc(p.manager)+' '+esc(p.candidate?.grade??'Scenario only')).join(' · ')+'</small>':'')+
  (e.matrixScore===null?'<small>Excluded from the GM grade</small>':'<div class="gm-trade-impact"><small>GM decision points <b>'+decisionPoints(e.impact)+'</b> · Overall grade impact '+signedGradePoints(e.impact)+'</small>'+
  '<small>'+esc(decisionStanding(e).replace(/^Trade rank/,'GM impact rank'))+'</small></div>')+
  (r?'<details class="gm-trade-explanation"><summary>Why this trade grade?</summary><p>'+esc(r.explanation)+'</p></details>':'')+
  tradeMatrixLink(e)+'</div>';
}
