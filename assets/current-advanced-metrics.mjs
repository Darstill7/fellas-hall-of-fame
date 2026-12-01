import {scorePairedWeek} from './paired-week-statistics.mjs';
import {latestSeasonYear} from './season-context.mjs';
import {loadLeagueData} from './league-data.mjs';
// Current-season Advanced Metrics: derive all-play from the same verified weekly team scores as the season hub.
// No historical claims are inferred from incomplete weeks or older editorial snapshots.
const rows = document.getElementById('current-metrics-rows');
const status = document.getElementById('current-metrics-status');
const weekBadge = document.getElementById('current-metrics-week');
const slug = name => name === 'Thommy' ? 'tom' : name.toLowerCase();
const fmt = n => Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent = n => (n>=0?'+':'')+fmt(n);
try {
  const [data,guide] = await Promise.all([loadLeagueData('weeklyMatchups'),loadLeagueData('seasonGuide')]);
  const year=latestSeasonYear(guide),season=data.bySeason?.[year];
  if (!season) throw Error('Verified season dataset is missing');
  const names=guide[year].standings.map(r=>r.name==='Tom'?'Thommy':r.name);
  if(names.length<2||names.length%2||new Set(names).size!==names.length)throw Error('Invalid season membership');
  const games = season.games.filter(g => g.stage === 'regular');
  const lastWeek = Math.max(...games.map(g=>g.week));
  if (!Number.isInteger(lastWeek) || lastWeek<1) throw Error('No verified regular-season week');
  const totals = new Map(names.map(name => [name,{name,w:0,l:0,t:0,pf:0,pa:0,allWins:0,allTies:0,games:0}]));
  for (let week=1;week<=lastWeek;week++) {
    const matches = games.filter(g => g.week===week);
    if (matches.length!==names.length/2) throw Error('Incomplete Week '+week+' matchups');
    for(const entry of scorePairedWeek(matches,names)){
      const row=totals.get(entry.name);
      for(const key of ['games','w','l','t','pf','pa','allWins','allTies'])row[key]+=entry[key];
    }
  }
  if (season.regularGames!==games.length) throw Error('Regular-season game count disagrees with verified ledger');
  const ranked = [...totals.values()].sort((a,b)=>(b.w+b.t/2)-(a.w+a.t/2)||b.pf-a.pf);
  rows.replaceChildren();
  for(const r of ranked) {
    const expected=(r.allWins + r.allTies/2)/(names.length-1);
    const fortune=r.w+r.t/2-expected;
    const tr=document.createElement('tr');
    tr.innerHTML='<td><a href="../managers/'+slug(r.name)+'/">'+esc(r.name)+'</a></td>'+
      '<td>'+r.w+'–'+r.l+(r.t?'–'+r.t:'')+'</td>'+
      '<td>'+fmt(r.pf)+'</td>'+
      '<td>'+r.allWins+'–'+(r.games*(names.length-1)-r.allWins-r.allTies)+(r.allTies?' ('+r.allTies+' ties)':'')+'</td>'+
      '<td>'+fmt(expected)+'</td>'+
      '<td class="'+(fortune>=0?'pos':'neg')+'">'+percent(fortune)+'</td>';
    rows.append(tr);
  }
  weekBadge.textContent='Verified through Week '+lastWeek;
  status.textContent='Latest approved '+year+' dataset: '+lastWeek+' completed weeks, '+games.length+' final matchups, '+names.length+' managers. Historical Week 6 analysis appears only in the collapsed archive below.';
} catch (error) {
  rows.innerHTML='<tr><td colspan="6">Current metrics are temporarily unavailable. <a href="../seasons/2026.html">Open the verified 2026 Season Hub</a>.</td></tr>';
  weekBadge.textContent='Verification unavailable';
  status.textContent='Current metrics could not be verified; archived figures are not substituted as current.';
  console.error('Current Advanced Metrics:',error);
}
