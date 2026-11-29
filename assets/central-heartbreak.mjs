// Existing Hall of Heartbreak tables are generated from the central projection.
const host=document.getElementById('hall-of-heartbreak');
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toFixed(2);
const set=(sel,v)=>{const el=host.querySelector(sel);if(el)el.textContent=v};
function fill(key,rows,cols){const body=host.querySelector('[data-heartbreak-table="'+key+'"] tbody');if(!body)return;body.innerHTML=rows.map(r=>'<tr>'+cols.map(([label,get])=>'<td data-label="'+E(label)+'">'+E(get(r))+'</td>').join('')+'</tr>').join('')}
if(host)fetch(new URL('../data/fellas-central-heartbreak-v1.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).then(d=>{
 if(d.id!=='hall-of-heartbreak'||!d.closestRegularSeasonLosses?.length||!d.secondHighestScoreLosses?.length)throw Error('Invalid Heartbreak projection');
 const second=d.secondHighestScoreLosses[0],close=d.closestRegularSeasonLosses[0];
 set('[data-heartbreak-second]',second.manager+' leads with '+second.count+' fully paired regular-season weeks when the only higher score belonged to the actual opponent.');
 fill('second',d.secondHighestScoreLosses,[['Manager',r=>r.manager],['Second-highest losses',r=>r.count]]);
 fill('schedule',d.largestCompletedSeasonWinShortfalls.slice(0,10),[['Season',r=>r.year],['Manager',r=>r.manager],['Actual wins',r=>r.actualWinCredits],['All-play expected',r=>fmt(r.expectedWins)],['Shortfall',r=>fmt(r.winShortfall)]]);
 set('[data-heartbreak-close]','The record: '+close.winner+' '+fmt(close.winnerScore)+', '+close.loser+' '+fmt(close.loserScore)+' — a '+fmt(close.margin)+'-point finish in '+close.year+' Week '+close.week+'.');
 fill('close',d.closestRegularSeasonLosses,[['Year / Week',r=>r.year+' · W'+r.week],['Winner',r=>r.winner+' '+fmt(r.winnerScore)],['Loser',r=>r.loser+' '+fmt(r.loserScore)],['Margin',r=>fmt(r.margin)]]);
 fill('career',d.pointsScoredInLossesCareer.slice(0,10),[['Manager',r=>r.manager],['Points in losses',r=>fmt(r.pointsScoredInLosses)],['Losses',r=>r.losses],['Average per loss',r=>fmt(r.averageScoreInLosses)]]);
 set('[data-heartbreak-coverage]',d.coverage);
}).catch(()=>{set('[data-heartbreak-second]','Verified Heartbreak records unavailable.');set('[data-heartbreak-close]','Verified close-game records unavailable.');set('[data-heartbreak-coverage]','No stale fallback values displayed.');for(const body of host.querySelectorAll('[data-heartbreak-table] tbody'))body.replaceChildren();});
