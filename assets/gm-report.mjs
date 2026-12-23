import {loadLeagueData} from './league-data.mjs';
import {buildInsights,metrics} from './gm-insights.mjs';

const $=s=>document.querySelector(s);
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const signed=n=>(n>0?'+':'')+n.toFixed(2);
const delta=n=>n==null?'—':'<span class="'+(n>0?'positive':n<0?'negative':'')+'">'+signed(n)+'</span>';
const rank=n=>'#'+n;
let data,season,manager,view,filter;
const year=$('#year'),result=$('#result');
const gradeText=l=>({'A+':'Elite',A:'Exceptional','A−':'Excellent','B+':'Very good',B:'Good','B−':'Above average',
 'C+':'Slightly above average',C:'Average','C−':'Below average','D+':'Below expectations',D:'Poor','D−':'Very poor',F:'Disastrous'})[l];

function move(e){
 const trade=e.source==='trade';
 const tags=[];
 if(e.source==='draft'&&e.round>=11&&e.impact>=1) tags.push('Draft steal');
 else if(e.source==='draft'&&e.round>=13&&!e.starts.length&&!e.sale) tags.push('Protected late pick');
 else tags.push(Math.abs(e.impact)<.005?'Met expectations':e.impact>0?'Value gained':'Value lost');
 if(e.relief) tags.push('Injury impacted');
 if(e.sale) tags.push('Traded away');
 let label=e.pick?'Round '+e.round+' · Pick '+e.pick:e.source==='pickup'?'$'+e.bid+' FAAB':'Trade';
 let detail=trade?'Gave up '+safe(e.gave)+'. Lineup value received '+signed(e.receivedValue)+
  ', sent '+signed(e.sentValue)+'. '+(e.market===null?'Incomplete prices': 'Market balance '+signed(e.market)):
  e.starts.length+' starts · '+e.points.toFixed(2)+' points · '+signed(e.lineup)+' above baseline';
 if(e.pick) detail+=' · ADP '+(e.adp??'unavailable');
 if(e.source==='keeper') detail+=' · Adjusted '+e.adjustedAdp+' · Slot fee '+e.slotFee+' · Available value '+signed(e.performance);

 if(e.relief) detail+=' · Injury relief +'+e.relief.toFixed(2);
 if(e.sale) detail+=e.end?' · Traded after '+e.end+' weeks':' · Traded preseason';
 return '<div class="move"><div class="split"><b>'+safe(e.name)+'</b><strong>'+delta(e.impact)+'</strong></div><small>'+
  (trade?'Trade':metrics[e.source]+' · '+label)+' · '+detail+'</small>'+tags.map(t=>'<span class="badge">'+t+'</span>').join(' ')+'</div>';
}
function highlights(r,positive){
 const moves=(positive?r.moves:[...r.moves].reverse()).filter(e=>positive?e.impact>0:e.impact<0).slice(0,3);
 return '<section><h3>'+(positive?'Best decisions':'Costliest decisions')+'</h3>'+
  (moves.map(move).join('')||'<p class="note">No qualifying decisions.</p>')+'</section>';
}
function table(r){
 return '<table aria-label="Category grades"><thead><tr><th>Category</th><th>Grade</th><th>Score</th><th>Rank</th><th>Hist. %</th><th>YoY</th></tr></thead><tbody>'+
 Object.entries(metrics).map(([k,title])=>{
  const g=r[k],c=r.context[k];
  return '<tr><td>'+title+'</td>'+(g?'<td class="mark" title="'+gradeText(g.letter)+'">'+g.letter+'</td><td>'+g.score.toFixed(2)+
   '</td><td>'+c.rank+'/'+c.count+'</td><td>'+c.percentile+'%</td><td>'+delta(c.change)+'</td>':'<td colspan="5">No trades</td>')+'</tr>';
 }).join('')+'</tbody></table>';
}
function receipts(r){
 const rows=r.moves.filter(e=>filter==='all'||e.source===filter);
 return '<div class="filter">'+Object.entries({all:'All',...metrics}).filter(([k])=>k!=='overall').map(([k,title])=>
 '<button data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+title+'</button>').join('')+'</div>'+
 (rows.map(move).join('')||'<p>No decisions in this category.</p>');
}
function board(r){
 const standing=r.context.overall.rank;
 const gap=standing-r.regular;
 const finish=r.finish===1?'Champion':r.finish?rank(r.finish):r.regular>6?'Missed playoffs':'Pending';
 const style=r.styles.map(x=>'<span>'+x+'</span>').join('');
 const stats=[['GM rank',rank(standing)],['Record',r.record],['Regular season',rank(r.regular)],['Final finish',finish]];
 const context=gap===0?'Regular-season finish matched GM rank.':'Finished '+Math.abs(gap)+' place'+(Math.abs(gap)===1?'':'s')+
   (gap>0?' above':' below')+' GM rank in the regular season.';
 return '<div class="layout"><aside class="panel rail"><div class="pad split"><h3>GM rankings</h3><span class="kicker">Score / Grade</span></div><div class="list">'+
 season.reports.map(t=>'<button class="row" aria-current="'+(t===r)+'" data-manager="'+safe(t.manager)+'"><span class="place">'+
 rank(t.context.overall.rank)+'</span><span class="name">'+safe(t.manager)+'</span><span class="score">'+t.overall.score.toFixed(2)+
 '</span><span class="mark">'+t.overall.letter+'</span></button>').join('')+'</div></aside>'+
 '<section id="card" tabindex="-1"><div class="panel"><div class="hero"><div class="split"><div><p class="eyebrow">'+r.year+
 ' &nbsp; / &nbsp; Manager report</p><h2>'+safe(r.manager)+'</h2></div><div class="grade-summary"><div class="big">'+r.overall.letter+'</div><small>'+r.overall.score.toFixed(2)+' · '+gradeText(r.overall.letter)+'</small></div></div>'+
 (style?'<div class="flags">'+style+'</div>':'')+'<div class="stats">'+stats.map(([k,v])=>'<div><span class="kicker">'+k+'</span><strong>'+v+
 '</strong></div>').join('')+'</div><p class="note">'+context+'</p></div><div class="pad">'+table(r)+
 '<p class="note">Historical % shows the share of eligible 2025–26 grades at or below this score. YoY compares with the prior year.</p>'+
 '<p class="note">'+(r.trades?r.pricedTrades+' of '+r.trades+' trades fully priced. ':'')+'Through '+r.year+' · '+r.history.map(x=>x.year+' '+x.letter).join(' / ')+
 ' · Average '+r.average.toFixed(2)+'</p></div></div>'+
 '<div class="return-links"><a href="../managers/profile.html?manager='+encodeURIComponent(r.manager)+'&amp;gmYear='+r.year+'#gm">'+safe(r.manager)+'’s GM history ↗</a>'+
 '<a href="../analytics/manager-report-cards.html?manager='+encodeURIComponent(r.manager)+'">Historical report card ↗</a></div>'+
 '<div class="choices">'+highlights(r,true)+highlights(r,false)+'</div><p class="note">Signed numbers estimate the contribution to GM score before category caps.</p>'+
 '<details class="panel pad"><summary>All decisions ('+r.moves.length+')</summary><div id="receipts">'+receipts(r)+'</div></details></section></div>';
}
function cards(list){
 return '<div class="cards">'+list.map(c=>'<article class="panel"><p class="eyebrow">'+safe(c.title)+'</p>'+
 c.winners.map(x=>'<button data-year="'+x.year+'" data-manager="'+safe(x.manager)+'"><b>'+safe(x.manager)+
 ' ↗</b><small>'+x.year+' · '+safe(x.detail)+'</small></button>').join('')+'</article>').join('')+'</div>';
}
function guide(){
 return '<article class="method panel"><h2>How grades work</h2>'+
 '<h3>One score, four categories</h3><p>Draft 40%, keepers 20%, trades 20% and pickups 20%. With no trades the weights become 50%, 25% and 25%. Grades use rounded scores, with A starting at 93, B at 83, C at 73 and D at 63. Each band includes plus and minus grades. Scores below 60 earn F.</p>'+
 '<h3>Ownership and value</h3><p>Starts count during each ownership period. Weekly value compares points to the lowest third of starters at the position. Defenses use the fifth and sixth scores. Draft cost falls by round. Unused, untraded picks in rounds 13–15 are protected. A trade closes the pick with half the remaining market adjustment. Three injury cases receive 10% loss relief.</p>'+
 '<h3>Keepers, trades and pickups</h3><p>Keepers combine market price, available production and starts. A reach beyond ten picks on the keeper-adjusted board costs half a unit per additional pick, capped at ten. Trades use production (70%) and available market comparisons (30%). Six deals lack full pricing. Pickups deduct about 0.27 value units per FAAB dollar.</p>'+
 '<h3>Decision rankings</h3><p>Contributions use fixed category scales and weights before caps. They exclude baseline offsets. Trade contributions include priced resales. A draft steal adds at least one estimated GM point in rounds 11–15. Diamond in the Rough covers rounds 11–15. Highway Robbery uses the largest spread between fully priced trade sides, weighted 70% production and 30% market. Positive and negative decisions are shown separately.</p>'+
 '<h3>Manager tendencies</h3><p>Through the selected season, Architects score 83+ in every draft and Negotiators 80+ in trading every year, each requiring two years. Bargain Hunters earn three contribution points across at least five pickups costing $5 or less. Gunslingers make five trades and have decisions of at least +2 and −2. Loyalists hold at least 60% of ordinary picks through Week 14.</p>'+
 '<h3>Historical scope</h3><p>Records cover 2025 and 2026 only. Percentiles include ties and exclude ungraded years. A streak includes A− through A+. Unconfirmed playoff placements remain pending. Select an award or record to see that manager’s report.</p></article>';
}
function render(){
 const r=season.reports.find(x=>x.manager===manager);
 year.value=season.year;
 year.disabled=['records','guide'].includes(view);
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 result.innerHTML=view==='board'?board(r):view==='guide'?guide():view==='records'?
 '<h2>Record book</h2><p class="note">2025–26 · Two graded seasons</p>'+cards(data.records):
 '<h2>'+season.year+' awards</h2><p class="note">'+season.coverage.unpriced.length+' of '+season.coverage.trades+
 ' deals lack full prices. Highway Robbery includes only fully priced deals.</p>'+cards(season.awards);
}
function read(){
 const params=new URLSearchParams(location.hash.slice(1));
 season=data.seasons.find(s=>s.year===+params.get('year'))||data.seasons.at(-1);
 manager=season.reports.find(r=>r.manager===(params.get('gm')==='Tom'?'Thommy':params.get('gm')))?.manager||season.reports[0].manager;
 view=['awards','guide','records'].includes(params.get('view'))?params.get('view'):'board';
 filter='all';
 render();
}
function openView(v,m,y){
 history.pushState(null,'','#'+new URLSearchParams({view:v,gm:m,year:y}));
 read();
}
try{
 data=buildInsights(...await Promise.all(['gmGradesPreview','seasonGuide','seasonEndings','gmEvidenceV1'].map(loadLeagueData)));
 year.innerHTML=data.seasons.map(s=>'<option>'+s.year+'</option>').join('');
 read();
 window.addEventListener('popstate',()=>{if(location.hash!=='#main-content') read()});
 year.onchange=()=>openView(view,manager,year.value);
 document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b) return;
  const d=b.dataset;
  if(d.view) openView(d.view,manager,season.year);
  if(d.manager){
   openView('board',d.manager,d.year||season.year);
   $('#card').focus({preventScroll:true});
   if(d.year||innerWidth<=900) $('#card').scrollIntoView({block:'start'});
  }
  if(d.filter){
   filter=d.filter;
   $('#receipts').innerHTML=receipts(season.reports.find(r=>r.manager===manager));
   $('#receipts [aria-pressed=true]').focus({preventScroll:true});
  }
 });
}catch(error){
 console.error(error);
 result.innerHTML='<p role="alert">The GM report could not verify the league data. Reload to try again.</p>';
}
