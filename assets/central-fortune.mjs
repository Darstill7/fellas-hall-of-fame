// Shared renderer for Hall of Fortune and career schedule luck.
const root=document.getElementById('hall-of-fortune'),leader=document.getElementById('schedule-luck-record'),board=document.getElementById('schedule-luck-leaderboard');
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,p=2)=>Number(n).toFixed(p),signed=(n,p=2)=>(n>=0?'+':'')+fmt(n,p);
const fill=(host,rows,columns)=>{const body=host?.querySelector('tbody');if(!body)return;body.innerHTML=rows.map(r=>'<tr>'+columns.map(([label,get])=>'<td data-label="'+E(label)+'">'+E(get(r))+'</td>').join('')+'</tr>').join('')};
const set=(host,selector,value)=>{const node=host?.querySelector(selector);if(node)node.textContent=value};
if(root||leader||board)fetch(new URL('../data/fellas-central-fortune-v1.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).then(d=>{
 if(d.id!=='hall-of-fortune'||!d.careerScheduleSurplusNormalized?.length)throw Error('Invalid fortune dataset');
 const career=d.careerScheduleSurplusNormalized,top=[...career].sort((a,b)=>b.winSurplus-a.winSurplus||a.manager.localeCompare(b.manager))[0],season=d.mostFavorableCompletedSeasons[0],low=d.lowestRegularSeasonWinningScores[0],second=d.secondLowestScoringWinsByManager[0];
 const careerSummary=top.manager+' earned '+top.actualWinCredits+' actual win credits against '+fmt(top.expectedWins,3)+' expected across '+top.seasons+' completed seasons ('+top.pairedWeeks+' weeks).';
 if(root){
  set(root,'[data-fortune-summary]',careerSummary+' '+season.manager+' holds the single-season record: '+signed(season.surplus)+' wins in '+season.year+'.');
  fill(root.querySelector('[data-fortune-table="season"]'),d.mostFavorableCompletedSeasons.slice(0,10),[['Year',r=>r.year],['Manager',r=>r.manager],['Actual wins',r=>r.actualWinCredits],['Expected wins',r=>fmt(r.expectedWins)],['Surplus',r=>signed(r.surplus)]]);
  fill(root.querySelector('[data-fortune-table="career"]'),career.filter(r=>r.seasons>=8),[['Manager',r=>r.manager],['Seasons',r=>r.seasons],['Actual - expected wins',r=>signed(r.winSurplus)],['Surplus per week',r=>signed(r.surplusPerWeek,4)]]);
  set(root,'[data-fortune-second]',second.manager+' leads with '+second.count+' wins despite beating only one other weekly score. A strictly lowest score cannot win.');
  fill(root.querySelector('[data-fortune-table="second"]'),d.secondLowestScoringWinsByManager,[['Manager',r=>r.manager],['Second-lowest scoring wins',r=>r.count]]);
  set(root,'[data-fortune-low]',low.winner+' defeated '+low.loser+' '+fmt(low.winnerScore)+'–'+fmt(low.loserScore)+' in '+low.year+' Week '+low.week+'.');
  fill(root.querySelector('[data-fortune-table="low"]'),d.lowestRegularSeasonWinningScores,[['#',r=>r.rank],['Winner',r=>r.winner+' '+fmt(r.winnerScore)],['Loser',r=>r.loser+' '+fmt(r.loserScore)],['Year / Week',r=>r.year+' · W'+r.week]]);
  set(root,'[data-fortune-coverage]',d.coverage+' No cross-era raw score normalization.');
 }
 if(leader){set(leader,'h2',top.manager+' · '+signed(top.winSurplus)+' wins above expectation');set(leader,'[data-luck-summary]',careerSummary);}
 if(board){set(board,'[data-luck-summary]','Official career record: '+top.manager+' '+signed(top.winSurplus)+' wins over '+top.seasons+' completed seasons.');
 const cols=[['Manager',r=>r.manager],['Seasons',r=>r.seasons],['Wins',r=>r.actualWinCredits],['Expected',r=>fmt(r.expectedWins)],['Schedule Luck',r=>signed(r.winSurplus)],['Per week',r=>signed(r.surplusPerWeek,4)]];
 fill(board.querySelector('[data-luck-table="established"]'),career.filter(r=>r.seasons>=8),cols);fill(board.querySelector('[data-luck-table="short"]'),career.filter(r=>r.seasons<8),cols);
 for(const cell of board.querySelectorAll('tbody tr td:first-child')){const name=cell.textContent,a=document.createElement('a');a.href='?manager='+encodeURIComponent(name)+'#manager-record-finder';a.textContent=name;cell.replaceChildren(a);}
 }
}).catch(()=>{for(const host of [root,leader,board].filter(Boolean)){for(const node of host.querySelectorAll('[data-fortune-summary],[data-luck-summary]'))node.textContent='Verified schedule luck data unavailable.';}});
