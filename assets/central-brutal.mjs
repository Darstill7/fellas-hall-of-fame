// Existing Brutal Wins & Losses collections, generated from central facts.
const root=document.getElementById('brutal-wins-losses');
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toFixed(2);
const set=(sel,v)=>{const el=root.querySelector(sel);if(el)el.textContent=v};
function fill(kind,rows,loss){const body=root.querySelector('[data-brutal-table="'+kind+'"] tbody');body.innerHTML=rows.map(r=>'<tr><td data-label="Rank">'+r.rank+'</td><td data-label="Manager"><strong>'+E(loss?r.loser:r.winner)+'</strong></td><td data-label="Score">'+fmt(loss?r.loserScore:r.winnerScore)+'</td><td data-label="Opponent">'+E(loss?r.winner:r.loser)+' ('+fmt(loss?r.winnerScore:r.loserScore)+')</td><td data-label="Week">'+r.year+' · W'+r.week+'</td></tr>').join('')}
if(root)fetch(new URL('../data/fellas-central-brutal-v1.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).then(d=>{
 if(d.id!=='brutal-wins-losses'||!d.highestScoresInLosses?.length||!d.lowestScoresInWins?.length)throw Error('Invalid projection');
 const high=d.highestScoresInLosses[0],low=d.lowestScoresInWins[0],s=d.fullSpectrum;
 set('[data-brutal-high]',high.loser+' scored '+fmt(high.loserScore)+' in defeat against '+high.winner+' ('+fmt(high.winnerScore)+') in '+high.year+' Week '+high.week+'.');
 set('[data-brutal-low]',low.winner+' defeated '+low.loser+' '+fmt(low.winnerScore)+'–'+fmt(low.loserScore)+' in '+low.year+' Week '+low.week+'.');
 fill('high',d.highestScoresInLosses,true);fill('low',d.lowestScoresInWins,false);
 const total=r=>fmt(r.winnerScore+r.loserScore),desc=r=>r.winner+' vs. '+r.loser+' ('+total(r)+' combined points, '+r.year+' W'+r.week+')';
 set('[data-brutal-spectrum]',s.sharedLoser?s.sharedLoser+' lost both the highest and lowest combined-scoring decided games: '+desc(s.highest)+' and '+desc(s.lowest)+'.':'Highest-scoring decided game: '+desc(s.highest)+'. Lowest-scoring decided game: '+desc(s.lowest)+'. The losing managers are different.');
 set('[data-brutal-coverage]',d.coverage+' '+d.rule+' '+d.eligibleMatchups+' eligible games.');
}).catch(()=>{set('[data-brutal-high]','Verified results unavailable.');set('[data-brutal-low]','Verified results unavailable.');set('[data-brutal-spectrum]','Verified results unavailable.');for(const b of root.querySelectorAll('[data-brutal-table] tbody'))b.replaceChildren();});
