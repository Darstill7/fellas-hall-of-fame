// Shared postseason editorial presentation; only validated evidence enters generated tables.
import assert from 'node:assert/strict';
import {validatePostseasonEvidence} from './postseason-editorial-evidence.mjs';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const points=n=>Number(n).toFixed(2);
export function postseasonSections(evidence,kind){
 assert(['hangover','shitter'].includes(kind));
 assert.equal(evidence.status,kind==='hangover'?'final':'preview','Publication requires matching evidence status');
 const d=validatePostseasonEvidence(evidence);
 const roundLabel={opening:'Opening round',semifinal:'Semifinals',final:'Championship'}[d.round];
 const titleGames=d.titleGames.map(g=>'<section class="game"><div class="kicker">'+esc(roundLabel)+'</div><h3>'+esc(g.home)+' vs. '+esc(g.away)+'</h3>'+(kind==='hangover'?'<p>'+esc(g.home)+' '+points(g.homeScore)+' — '+esc(g.away)+' '+points(g.awayScore)+'</p><p>Winner: '+esc(g.winner)+'</p>':'<p>Upcoming matchup · no final result</p>')+'</section>').join('');
 const bye=d.byes.length?'<p>First-round byes: '+d.byes.map(esc).join(', ')+'. No matchup wins credited.</p>':'';
 const totals='<table class="standings"><thead><tr><th>Manager</th><th>Cumulative PF</th></tr></thead><tbody>'+d.shitterBowl.map(r=>'<tr><td>'+esc(r.manager)+'</td><td>'+points(r.cumulativePoints)+'</td></tr>').join('')+'</tbody></table>';
 const label=d.finalShitterEligible?(d.lowestCumulative.length===1?'Shitter of the Year: '+d.lowestCumulative[0]:'Tied lowest total — Commissioner review required: '+d.lowestCumulative.join(', ')):'Lowest cumulative total so far: '+d.lowestCumulative.join(', ')+' (not a final award)';
 const champion=d.round==='final'&&kind==='hangover'?'<p>Champion: '+esc(d.titleGames[0].winner)+'</p>':'';
 return {roundLabel,championshipHtml:titleGames+bye+champion,consolationHtml:evidence.status==='preview'&&evidence.week===15?"<p class=\"shitter-bowl-preview\">The Shitter Bowl begins in Week 15. Cumulative standings debut after the opening week is final.</p>":totals+'<p>'+esc(label)+'</p>',finalAwards:d.finalShitterEligible,regularSeasonFrozen:true};
}
