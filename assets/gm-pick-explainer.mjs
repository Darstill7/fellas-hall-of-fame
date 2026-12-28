import {tradeMatrixLabel,tradeMatrixLink} from './gm-trade-matrix.mjs';
import {decisionPoints,signedGradePoints,decisionStanding} from './gm-decision-display.mjs';
export const signed=signedGradePoints;
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function standing(e){
 return e.starterRank?safe(e.position)+e.starterRank+' through Week '+e.end:'No ranked starts';
}
export function why(e){
 if(!e.pick)return '';
 const t=e.deal,keeper=e.source==='keeper';
 const extra=e.value-(e.relief||0)-e.marketValue-e.ownedValue-e.exitValue;
 const protectedPick=!keeper&&e.round>=13&&!e.starts.length&&!e.sale;
 const line=(title,body)=>'<p><strong>'+title+'</strong> '+body+'</p>';
 return '<details class="pick-why"><summary>Why this grade?</summary>'+
  line(protectedPick?'Unused late pick. The cost is waived.':signed(e.lineup-e.target)+' vs. target.',
   'Round '+e.round+' costs '+e.capital.toFixed(2)+' points above baseline over '+e.seasonWeeks+
   ' weeks. For '+e.end+' weeks on this roster, the target was '+e.target.toFixed(2)+'.')+
  line('Draft day','Pick #'+e.pick+(e.draftRank?' · '+safe(e.position)+e.draftRank+' off the board including keepers':'')+
   ' · Average draft position '+(e.adp??'unavailable')+'.')+
  line(standing(e)+'.',e.points.toFixed(2)+' points in '+e.starts.length+' starts here'+
   (e.starts.length?' ('+e.starts.map(s=>'W'+s.week+' '+s.points.toFixed(2)).join(', ')+')':'')+
   '. Rank uses cumulative Fellas starter points only.')+
  line(signed(e.lineup)+' vs. baseline.','Each start is compared with the weekly '+
   (e.position==='DEF'?'middle defense score':'average of the lowest third of starters at that position')+'. Short samples carry less weight.')+
  (e.sale?line('At the trade.',(e.exitAdp?'Market equivalent of pick #'+e.exitAdp+'.':'No market estimate available.')+
   ' Later starts belong to the new roster.'):e.exitValue&&!protectedPick?line('Released.','The unused share of the round cost counts before protections.'):'')+
  line('Weighted pick value',signed(e.marketValue)+' draft market, '+signed(e.ownedValue)+' production and '+signed(e.exitValue)+' exit value.'+
   (keeper?' Keeper adjustment '+signed(extra)+' includes a '+e.slotFee.toFixed(2)+' slot fee.':
    Math.abs(extra)>.004?' Protection adjustment '+signed(extra)+'.':'')+
   (e.relief?' Injury relief '+signed(e.relief)+'.':' No injury adjustment.')+' Total '+signed(e.value)+'.')+
  line(decisionPoints(e.impact)+' decision points.','Overall grade impact '+signed(e.impact)+' · '+(keeper?'Keeper':'Draft')+' category impact '+signed(e.categoryImpact)+'. '+
   (decisionStanding(e)?decisionStanding(e)+'. ':'')+'Decision points use 10× overall grade impact, before category caps and shared offsets.')+
  (t?line('Trade graded separately.','Sent '+safe(t.gave)+'. Received '+safe(t.name)+
   '. Subsequent points above baseline were '+signed(t.receivedValue)+' in and '+signed(t.sentValue)+' out. '+(t.matrixScore===null?'This scenario is excluded from GM scoring.': 'The whole deal contributes '+decisionPoints(t.impact)+' decision points in Trades (overall grade impact '+signed(t.impact)+').')+' Trade Matrix: '+safe(tradeMatrixLabel(t))+'. '+tradeMatrixLink(t,'View trade')):'')+'</details>';
}
