import {loadLeagueData} from './league-data.mjs';

import {latestSeasonYear} from './season-context.mjs';
import {makeRatings,WEIGHTS} from './fellas-rating-model.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const slugs={Stilly:'stilly',Stew:'stew',Thommy:'tom',Stover:'stover',Birch:'birch',Tony:'tony',Mitch:'mitch',Kuhl:'kuhl',JMid:'jmid',Scott:'scott'};
try{
 const paths=['seasonGuide','careerCore','ratingLuckEvidence','seasonEndings','espnBrackets','sleeperBrackets'];
 const [guide,careers,luck,endings,espnBrackets,sleeperBrackets]=await Promise.all(paths.map(loadLeagueData));
 const rows=makeRatings({guide,careers,luck,endings,playoffBrackets:[...espnBrackets.seasons,...sleeperBrackets.seasons]});
 const year=latestSeasonYear(guide),standings=guide[year]?.standings??[];
 const games=standings.map(r=>r.games);const week=games.length&&games.every(w=>Number.isInteger(w)&&w===games[0])?games[0]:null;
 const coverage=document.getElementById('rating-coverage-week'),label=document.getElementById('rating-coverage-label'),method=document.getElementById('rating-method-coverage');
 if(coverage)coverage.textContent=week===null?'Mixed coverage':'Week '+week;
 if(label)label.textContent=year+' regular season · '+(guide[year].champion?'completed':'provisional');
 if(method)method.textContent=week===null?'Regular-season coverage varies by team; consult the season archive.':'Rating inputs include verified '+year+' regular-season results through Week '+week+'. The rating will shift as additional games enter the canonical archive.';
 const names={titles:'Rings',finals:'Finals',playoffs:'Playoffs',regular:'W–L',allPlay:'All-play',recent:'Form',peak:'Peak',tenure:'Tenure'};
 document.getElementById('ranking').innerHTML=rows.map(row=>'<article class="card" data-rating-manager="'+esc(row.name)+'"><div class="place">#'+row.rank+'</div><div><div class="name"><a href="'+(slugs[row.name]?'../managers/'+slugs[row.name]+'/':'../seasons/espn-origins.html')+'">'+esc(row.name)+'</a></div><div class="fine">'+row.career+' career '+(row.historical?'· former manager ':'')+'· '+row.titleYears.length+' title'+(row.titleYears.length===1?'':'s')+' · '+row.sevenYearTitles+' in last 7 seasons · '+row.tenure+' finished seasons</div><div class="bar"><span style="width:'+row.score+'%"></span></div><details class="rating-breakdown"><summary>Show rating breakdown</summary><div class="components">'+Object.entries(row.breakdown).map(([k,v])=>'<div class="component">'+names[k]+'<strong>'+v.toFixed(1)+' / '+WEIGHTS[k]+'</strong></div>').join('')+'</div></details></div><div class="score">'+row.score.toFixed(1)+'<small>of 100</small></div></article>').join('');
}catch(e){for(const id of ['rating-coverage-week','rating-coverage-label','rating-method-coverage']){const n=document.getElementById(id);if(n)n.textContent='Verified coverage unavailable';}document.getElementById('ranking').innerHTML='<p class="error">Rating archive could not be loaded. No fallback scores are shown.</p>';console.error(e)}
