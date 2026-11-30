// Render the existing specialty tables using the same generated sources as record stories.
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toFixed(2);
for(const kind of ['highest','lowest']){
 const root=document.getElementById(kind+'-scoring-matchups');if(!root)continue;
 const status=root.querySelector('[data-extremes-status]'),body=root.querySelector('tbody'),note=root.querySelector('[data-extremes-coverage]');
 const url=new URL('../data/fellas-central-'+kind+'-matchups-v1.json',import.meta.url);
 fetch(url).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).then(d=>{
  if(d.id!==kind+'-scoring-single-week-matchups'||!Array.isArray(d.leaderboard)||!d.leaderboard.length)throw Error('Invalid leaderboard');
  const first=d.leaderboard[0];
  status.textContent='The record: '+first.winner+' '+fmt(first.winnerScore)+' – '+first.loser+' '+fmt(first.loserScore)+' — '+fmt(first.combinedScore)+' combined points in Week '+first.week+' of '+first.year+'.';
  body.innerHTML=d.leaderboard.map(r=>'<tr><td data-label="Rank"><a href="record-stories.html?record='+kind+'&rank='+r.rank+'&matchup='+encodeURIComponent(r.matchupId)+'">'+r.rank+'</a></td><td data-label="Matchup"><strong>'+E(r.winner)+'</strong> '+fmt(r.winnerScore)+' – '+E(r.loser)+' '+fmt(r.loserScore)+'</td><td data-label="When">'+r.year+' · W'+r.week+'</td><td data-label="Combined points"><strong>'+fmt(r.combinedScore)+'</strong></td></tr>').join('');
  note.textContent=d.coverage+' '+d.rule+' '+d.eligibleMatchups+' eligible matchups.';
 }).catch(()=>{status.textContent='Verified matchup leaderboard unavailable.';body.innerHTML='';note.textContent='No archived fallback is shown.'});
}
