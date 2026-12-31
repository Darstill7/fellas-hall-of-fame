import {tradeDecisionMarkup,compareTradeMatrixDecisions} from './gm-trade-matrix.mjs';
import {decisionPoints,decisionStanding,DECISION_SCALE_NOTE} from './gm-decision-display.mjs';
import {why,signed} from './gm-pick-explainer.mjs';
import {careerBoard,careerSorts} from './gm-careers.mjs';
import {loadLeagueData,loadGMWeeks} from './league-data.mjs';
import {buildInsights,metrics} from './gm-insights.mjs';

const $=s=>document.querySelector(s);
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

const delta=n=>n==null?'—':'<span class="'+(n>0?'positive':n<0?'negative':'')+'">'+signed(n)+'</span>';
const rank=n=>'#'+n;
let data,season,manager,view,filter,metric;
const claimIndex=new Map();
function pickupReceipt(e){
 if(e.source!=='pickup')return '';
 const claim=claimIndex.get(season.year+'/'+e.tx);
 const verified=claim?.managers.includes(e.manager)&&claim.receipt.playerIds.includes(e.id)&&claim.receipt.bid===e.bid;
 return '<details class="pick-why"><summary>Acquisition receipt</summary><p>'+safe(e.acquired??'Date unavailable')+' · '+safe(e.manager)+' · '+(verified?'Verified winning waiver bid $'+e.bid:e.acquisitionType==='waiver'?'Archived waiver acquisition':e.acquisitionType==='add'?'Free-agent addition':'Acquisition type unavailable')+'</p><p>Transaction '+safe(e.tx)+'</p><p>'+signed(e.lineup)+' lineup value · '+signed(e.value-e.lineup)+' FAAB adjustment · '+signed(e.value)+' net value</p></details>';
}
const year=$('#year'),result=$('#result');
const gradeText=l=>({'A+':'Elite',A:'Exceptional','A−':'Excellent','B+':'Very good',B:'Good','B−':'Above average',
 'C+':'Slightly above average',C:'Average','C−':'Below average','D+':'Below expectations',D:'Poor','D−':'Very poor',F:'Disastrous'})[l];

function move(e){
 if(e.source==='trade')return '<div class="move move--trade">'+tradeDecisionMarkup(e)+'</div>';
 const tags=[];
 const person=e.starts.length?'<a class="decision-source" href="../labs/player-directory-preview.html?player='+encodeURIComponent(e.id)+'">Player history ›</a>':'';
 const sourceLink=e.pick?'<a class="decision-source" href="drafts.html?'+new URLSearchParams({year:season.year,manager:e.manager,q:e.name,type:e.source==='keeper'?'kept':'open'}).toString().replaceAll('&','&amp;')+'">View '+(e.source==='keeper'?'keeper selection':'draft pick')+' ›</a>':' ';
 if(e.source==='draft'&&e.round>=11&&e.impact>=1) tags.push('Draft steal');
 else if(e.source==='draft'&&e.round>=13&&!e.starts.length&&!e.sale) tags.push('Protected late pick');
 else tags.push(Math.abs(e.impact)<.005?'Met expectations':e.impact>0?'Value gained':'Value lost');
 if(e.relief) tags.push('Injury impacted');
 if(e.sale) tags.push('Traded away');
 let label=e.pick?'Round '+e.round+' · Pick '+e.pick:e.source==='pickup'?(e.acquisitionType==='waiver'?'Waiver · $'+e.bid+' FAAB':e.acquisitionType==='add'?'Free agent':'Archived pickup · $'+e.bid)+(e.acquired?' · '+safe(e.acquired):''):'Trade';
 let detail=e.starts.length+' starts · '+e.points.toFixed(2)+' points · '+signed(e.lineup)+' vs. baseline';
 if(e.pick) detail+=' · ADP '+(e.adp??'unavailable');
 if(e.source==='keeper') detail+=' · Adjusted '+e.adjustedAdp+' · Slot fee '+e.slotFee+' · Available value '+signed(e.performance);

 if(e.relief) detail+=' · Injury relief +'+e.relief.toFixed(2);
 if(e.sale) detail+=e.end?' · Traded after '+e.end+' weeks':' · Traded preseason';
 return '<div class="move" data-decision="'+safe(e.tx+'/'+e.id)+'"><div class="split"><b>'+safe(e.name)+'</b><div class="move-decision"><strong class="'+(e.impact>0?'positive':e.impact<0?'negative':'')+'">'+decisionPoints(e.impact)+'</strong><small>Decision pts</small></div></div><small>'+
  (metrics[e.source]+' · '+label)+' · '+detail+'</small><small>'+decisionStanding(e)+' · Overall grade impact '+signed(e.impact)+'</small>'+tags.map(t=>'<span class="badge">'+t+'</span>').join(' ')+why(e)+pickupReceipt(e)+sourceLink+person+(e.source==='keeper'&&season.year===2026?'<a class="decision-source" href="keeper-tracker.html?manager='+encodeURIComponent(e.manager)+'">Keeper tracker ›</a>':'')+'</div>';
}
function highlights(r,positive){
 const moves=(positive?r.moves:[...r.moves].reverse()).filter(e=>positive?e.impact>0:e.impact<0).slice(0,3);
 return '<section><h3>'+(positive?'Best decisions':'Costliest decisions')+'</h3>'+
  (moves.map(move).join('')||'<p class="note">No qualifying decisions.</p>')+'</section>';
}
function table(r){
 return '<table aria-label="Category grades"><thead><tr><th>Category</th><th>Grade</th><th>Score</th><th>Rank</th><th>Hist.</th><th>YoY</th></tr></thead><tbody>'+
 availableMetrics().map(([k,title])=>{
  const g=r[k],c=r.context[k];
  return '<tr><td><button class="drill" data-filter="'+(k==='overall'?'all':k)+'">'+title+' ›</button></td>'+(g?'<td class="mark" title="'+gradeText(g.letter)+'">'+g.letter+'</td><td>'+g.score.toFixed(2)+
   '</td><td><button class="rank-link" data-sort="'+k+'" aria-label="View '+title+' owner rankings">'+c.rank+'/'+c.count+' ›</button></td><td>'+c.percentile+'%</td><td>'+delta(c.change)+'</td>':'<td colspan="5">No graded trades</td>')+'</tr>';
 }).join('')+'</tbody></table>';
}
function receipts(r){
 const rows=r.moves.filter(e=>filter==='all'||e.source===filter);
 if(filter==='trade')rows.sort(compareTradeMatrixDecisions);
 return '<div class="filter gm-receipt-filter" aria-label="Decision category">'+[['all','All'],...availableMetrics()].filter(([k])=>k!=='overall').map(([k,title])=>
 '<button data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+title+'</button>').join('')+'</div>'+
 (filter==='trade'?'<p class="note gm-filter-note">'+rows.length+' deals · Sorted by Trade Matrix grade</p>':'')+
 '<div class="gm-receipt-list">'+(rows.map(move).join('')||'<p>No decisions in this category.</p>')+'</div>';
}
const historyByYear=new Map();
let cutoff=0;
const timeline=()=>historyByYear.get(season.year)?.weeks||[];
const snapshot=()=>timeline()[cutoff-1];
function periodPicker(){
 if(!timeline().length)return '<p class="note">Weekly history unavailable. Showing season grades.</p>';
 return '<div class="period"><label>Show<select id="period"><option value="0">Season report</option>'+
 timeline().map(w=>'<option value="'+w.week+'" '+(w.week===cutoff?'selected':'')+'>Week '+w.week+'</option>').join('')+
 '</select></label><span>'+ (snapshot()?snapshot().confidence+' · Through Week '+cutoff+' · Archived projection using production and market estimates. Season reports use the Trade Matrix.':'Full season')+'</span></div>';
}
function weekReport(row){
 const prev=timeline()[cutoff-2]?.reports.find(t=>t.manager===row.manager);
 const context={};
 for(const key of Object.keys(metrics)){
  if(row[key])context[key]={rank:row.ranks[key],change:prev?.[key]?row[key].score-prev[key].score:null};
 }
 return {...row,context};
}
function lineupLink(r,week){
 return '<a href="manager-lineup-research.html?season='+season.year+'&amp;manager='+encodeURIComponent(r.manager)+'&amp;review=1'+(week?'&amp;week='+week:'')+'">Start/sit review ↗</a>';
}
function weeklyCard(r){
 const t=weekReport(snapshot().reports.find(x=>x.manager===r.manager));
 return '<div class="profile-layout">'+profilePicker(r)+periodPicker()+
 '<section id="card" tabindex="-1"><div class="panel"><div class="hero split"><div><p class="eyebrow">'+season.year+' · Week '+cutoff+
 ' · #'+t.ranks.overall+'</p><h2>'+safe(r.manager)+'</h2></div><div class="grade-summary"><div class="big">'+t.overall.letter+
 '</div><small>'+t.overall.score.toFixed(2)+' points</small></div></div><div class="pad"><table aria-label="Weekly grades">'+
 '<thead><tr><th>Category</th><th>Grade</th><th>Score</th><th>Rank</th><th>Change</th></tr></thead><tbody>'+
 availableMetrics().map(([key,label])=>'<tr><td>'+label+'</td>'+(t[key]?'<td class="mark">'+t[key].letter+'</td><td>'+
 t[key].score.toFixed(2)+'</td><td><button class="rank-link" data-sort="'+key+'" aria-label="View '+label+' owner rankings">#'+t.ranks[key]+' ›</button></td><td>'+delta(t.context[key].change)+'</td>':'<td colspan="4">No trades</td>')+'</tr>').join('')+
 '</tbody></table><p class="note">Change compares scores with the previous week. '+t.pricedTrades+' of '+t.trades+
 ' trades fully priced.</p></div></div>'+ownerLeaderboard()+'<div class="return-links">'+lineupLink(r,cutoff)+'</div><button class="drill" data-week="0">Full season and decisions ›</button></section></div>';
}

function availableMetrics(){
 return Object.entries(metrics).filter(([key])=>key!=='keeper'||season.reports.some(r=>r.keeper));
}
function categoryTabs(control){
 return '<div class="owner-category-tabs" role="group" aria-label="Rank owners by">'+availableMetrics().map(([k,title])=>
  '<button '+control+'="'+k+'" aria-pressed="'+(metric===k)+'">'+title+'</button>').join('')+'</div>';
}
function ownerLeaderboard(){
 const pool=snapshot()?snapshot().reports.map(weekReport):season.reports;
 const rows=[...pool].sort((a,b)=>(b[metric]?.score??-1)-(a[metric]?.score??-1)||a.manager.localeCompare(b.manager));
 return '<section class="panel pad owner-comparison" aria-label="Owner leaderboards"><div class="split"><h3>Owner leaderboards</h3>'+
 '<button class="drill" data-view="board">Full rankings ›</button></div>'+categoryTabs('data-compare')+
 '<table class="owner-table"><caption class="sr">'+season.year+' '+metrics[metric]+' owner leaderboard</caption><thead><tr><th>Rank</th><th>Owner</th><th>Grade</th><th>Score</th></tr></thead><tbody>'+
 rows.map(r=>{const g=r[metric],c=r.context[metric];return '<tr'+(r.manager===manager?' class="selected" aria-current="true"':'')+'><td>'+(g?'#'+c.rank:'—')+
 '</td><th scope="row"><button class="open-profile" data-manager="'+safe(r.manager)+'">'+safe(r.manager)+' ›</button></th><td class="mark">'+(g?g.letter:'—')+'</td><td>'+(g?g.score.toFixed(2):'—')+'</td></tr>'}).join('')+
 '</tbody></table><p class="note">'+(cutoff?'Through Week '+cutoff:'Season report')+' · '+rows.filter(r=>r[metric]).length+' of '+rows.length+' owners graded.</p></section>';
}
function leaderboard(){
 const pool=snapshot()?snapshot().reports.map(weekReport):season.reports;
 const ordered=[...pool].sort((a,b)=>(b[metric]?.score??-1)-(a[metric]?.score??-1));
 const eligible=ordered.filter(r=>r[metric]).length;
 const columns=availableMetrics();
 const leaders=ordered.map(r=>{
  const g=r[metric],c=r.context[metric];
  return '<tr'+(r.manager===manager?' class="selected"':'')+'><td class="ordinal">'+(c?rank(c.rank):'—')+
   '</td><th scope="row"><button class="open-profile" data-manager="'+safe(r.manager)+'">'+safe(r.manager)+' <span aria-hidden="true">›</span></button></th>'+
   columns.map(([k])=>'<td class="grade-cell '+(metric===k?'active':'')+'">'+
    (r[k]?'<span class="letter" data-tier="'+r[k].letter[0]+'">'+r[k].letter+'</span>':'<span aria-label="No trades">—</span>')+'</td>').join('')+
   '<td class="points">'+(g?g.score.toFixed(2):'—')+'</td><td class="change">'+delta(c?.change)+'</td></tr>';
 }).join('');
 return '<section aria-label="Season leaderboards"><div class="split board-title"><h2>Owner leaderboards</h2>'+
  '<label>Rank by<select id="metric">'+columns.map(([k,title])=>'<option value="'+k+'" '+(k===metric?'selected':'')+'>'+title+'</option>').join('')+'</select></label></div>'+
  categoryTabs('data-sort')+periodPicker()+'<p class="note instruction">Ranked by '+metrics[metric]+'. Select an owner for details.'+(eligible<ordered.length?' Owners without graded trades are unranked.':'')+'</p>'+
  '<div class="panel"><table class="leaders"><caption class="sr">'+season.year+' '+metrics[metric]+' leaderboard</caption><thead><tr><th>Rank</th><th>Manager</th>'+
  columns.map(([k,title])=>'<th class="grade-cell '+(metric===k?'active':'')+'" '+(metric===k?'aria-sort="descending"':'')+'><button data-sort="'+k+'">'+title+
   (metric===k?' ↓':'')+'</button><span class="phone-grade">Grade</span></th>').join('')+
  '<th>Score</th><th class="change">Change</th></tr></thead><tbody>'+leaders+'</tbody></table></div>'+
  '<p class="note">Rank and score follow the selected category. Change is the difference in points from '+(cutoff?'the previous week':'last season')+'. A dash means no comparable grade.</p></section>';
}
function profilePicker(r){
 return '<div class="split profile-controls"><button data-view="board">‹ Owner leaderboards</button>'+
 '<select id="profile-picker" aria-label="Manager">'+[...season.reports].sort((a,b)=>a.manager.localeCompare(b.manager)).map(t=>
 '<option '+(t===r?'selected':'')+'>'+safe(t.manager)+'</option>').join('')+'</select></div>';
}
function board(r){
 if(snapshot())return weeklyCard(r);
 const standing=r.context.overall.rank;
 const gap=standing-r.regular;
 const finish=r.finish===1?'Champion':r.finish?rank(r.finish):r.regular>6?'Missed playoffs':'Pending';
 const style=r.styles.map(x=>'<span>'+x+'</span>').join('');
 const stats=[['GM rank',rank(standing)],['Record',r.record],['Regular season',rank(r.regular)],['Postseason',finish]];
 const context=gap===0?'Regular-season finish matched GM rank.':'Finished '+Math.abs(gap)+' place'+(Math.abs(gap)===1?'':'s')+
   (gap>0?' above':' below')+' GM rank in the regular season.';
 return '<div class="profile-layout">'+profilePicker(r)+periodPicker()+
 '<section id="card" tabindex="-1"><div class="panel"><div class="hero"><div class="split"><div><p class="eyebrow">'+r.year+
 ' &nbsp; / &nbsp; Manager report</p><h2>'+safe(r.manager)+'</h2></div><div class="grade-summary"><div class="big">'+r.overall.letter+'</div><small>'+r.overall.score.toFixed(2)+' · '+gradeText(r.overall.letter)+'</small></div></div>'+
 (style?'<div class="flags">'+style+'</div>':'')+'<div class="stats">'+stats.map(([k,v])=>'<div><span class="kicker">'+k+'</span><strong>'+v+
 '</strong></div>').join('')+'</div><p class="note">'+context+'</p></div><div class="pad">'+table(r)+
 '<p class="note">Select a category for its decisions or its rank for the owner leaderboard. Historical % shows the share of eligible grades since 2020 at or below this score. YoY compares with the prior year.</p>'+
 '<p class="note">'+(r.trades?r.matrixCount+' of '+r.trades+' trades graded by the Trade Matrix. ':'')+'Through '+r.year+' · '+r.history.map(x=>x.year+' '+x.letter).join(' / ')+
 ' · Average '+r.average.toFixed(2)+'</p></div></div>'+
 ownerLeaderboard()+'<div class="return-links"><a href="../managers/profile.html?manager='+encodeURIComponent(r.manager)+'&amp;gmYear='+r.year+'#gm">'+safe(r.manager)+'’s GM history ↗</a>'+
 '<a href="../analytics/manager-report-cards.html?manager='+encodeURIComponent(r.manager)+'">Historical report card ↗</a>'+lineupLink(r)+'</div>'+
 '<div class="choices">'+highlights(r,true)+highlights(r,false)+'</div><p class="note">'+DECISION_SCALE_NOTE+'</p>'+
 '<details class="panel pad gm-receipt-panel"'+(filter!=='all'?' open':'')+'><summary>All decisions ('+r.moves.length+')</summary><div id="receipts">'+receipts(r)+'</div></details></section></div>';
}
function cards(list){
 return '<div class="cards">'+list.map(c=>'<article class="panel"><p class="eyebrow">'+safe(c.title)+'</p>'+
 c.winners.map(x=>'<button data-year="'+x.year+'" data-manager="'+safe(x.manager)+'"'+(x.source?' data-receipt="'+safe(x.source==='trade'?x.id:x.tx+'/'+x.id)+'"':'')+'><b>'+safe(x.manager)+
 ' ↗</b><small>'+x.year+' · '+safe(x.detail)+'</small></button>').join('')+'</article>').join('')+'</div>';
}
function career(){
 const sort=Object.hasOwn(careerSorts,metric)?metric:'overall';
 const rows=careerBoard(data.seasons,sort);
 const years=data.seasons.map(s=>s.year);
 const recent=years.at(-2)+'–'+years.at(-1);
 const notes={
  overall:'Each season counts equally. Select a manager for category averages and annual reports.',
  total:'Sum of annual GM scores. Longer careers have more opportunities to add points.',
  spread:'Lower is steadier. Population standard deviation of annual GM scores, in points. Requires two seasons.',
  best:'Highest overall score in a single regular season.',
  change:'Change in overall score from '+years.at(-2)+' to '+years.at(-1)+'. Both seasons required.',
  keeper:'Only seasons with a keeper grade count. Keepers began in 2025.',
  trade:'Only seasons in which the manager traded count.'
 };
 const value=x=>x==null?'—':x.toFixed(2);
 const timeline=r=>years.map(y=>{
  const s=r.history.find(h=>h.year===y);
  if(!s)return '<span class="absent"><small>'+y+'</small>—</span>';
  return '<button data-manager="'+safe(r.manager)+'" data-year="'+y+'" aria-label="'+safe(r.manager)+' '+y+', score '+value(s.overall.score)+', rank '+s.context.overall.rank+'">'+
   '<small>'+y+'</small><b>'+value(s.overall.score)+'</b><span>#'+s.context.overall.rank+'</span></button>';
 }).join('');
 const content=rows.map(r=>{
  const v=r.values,h=r.history;
  const trend=years.map(y=>{
   const s=h.find(x=>x.year===y);
   return '<i style="height:'+(s?Math.max(3,Math.round((s.overall.score-60)*.9)):1)+'px"></i>';
  }).join('');
  return '<details class="career-row" data-owner="'+safe(r.manager)+'"><summary><span class="crank">'+(r.rank?rank(r.rank):'—')+
   '</span><strong>'+safe(r.manager)+'</strong><span>'+ (r.counts[sort]??h.length)+'</span>'+
   '<span class="spark" aria-hidden="true">'+trend+'</span><span class="peak">'+value(v.best)+' <small>'+r.peaks.join(', ')+'</small></span>'+
   '<span class="recent">'+delta(v.change)+'</span><b class="cvalue">'+(sort==='change'?delta(r.score):value(r.score))+'</b><span class="chevron" aria-hidden="true">›</span></summary>'+
   '<div class="career-body"><div class="career-averages">'+Object.entries(metrics).map(([key,label])=>
    '<div><small>'+label+'</small><b>'+value(v[key])+'</b><small>'+r.counts[key]+' graded</small></div>').join('')+'</div>'+
   '<p class="note">Total '+value(v.total)+' · Best '+value(v.best)+' ('+r.peaks.join(', ')+') · Std. dev. '+value(v.spread)+' · '+recent+' '+delta(v.change)+'</p>'+
   '<div class="career-years">'+timeline(r)+'</div><p class="note">Select a season to open the full report. Ranks cover that season’s managers.</p></div></details>';
 }).join('');
 return '<section aria-label="Career rankings"><div class="split board-title"><div><p class="eyebrow">'+years[0]+'–'+years.at(-1)+' · '+rows.length+' managers</p><h2>Career rankings</h2></div>'+
 '<label>Rank by<select id="career-sort">'+Object.entries(careerSorts).map(([k,label])=>'<option value="'+k+'" '+(k===sort?'selected':'')+'>'+label+'</option>').join('')+
 '</select></label></div><p class="note instruction">'+(notes[sort]||'Average across seasons with a grade in this category.')+'</p>'+
 '<div class="panel careers"><div class="career-head kicker"><span>Rank</span><span>Manager</span><span>Yrs</span><span class="spark">Trend</span><span class="peak">Best</span><span class="recent">Change</span><span>Score</span></div>'+content+
 '</div><p class="note">Years count eligible seasons. Trends show annual overall scores from '+years[0]+' to '+years.at(-1)+'. Change compares '+recent+'. Missing grades are excluded. Before 2025, market prices and injury adjustments are unavailable.</p></section>';
}
function guide(){
 return '<article class="method panel"><h2>How grades work</h2>'+
 '<h3>One score, four categories</h3><p>Draft 40%, keepers 20%, trades 20% and pickups 20%. With no trades the weights become 50%, 25% and 25%. Before 2025, keepers are excluded. Draft counts twice as much as each other eligible category. Grades use rounded scores, with A starting at 93, B at 83, C at 73 and D at 63. Each band includes plus and minus grades. Scores below 60 earn F.</p>'+
 '<h3>Ownership and value</h3><p>Starts count during each ownership period. Weekly value compares points to the lowest third of starters at the position. Defenses use the fifth and sixth scores. Draft cost falls by round. A nonkeeper pick in round 15 cannot hurt your grade. Round 11 through 14 losses are capped at 8, 5, 3 and 1 value points respectively before weighting. Unused, untraded picks in rounds 13–15 are protected. A trade closes the pick with half the remaining market adjustment. Three documented cases in 2025–26 receive 10% loss relief.</p>'+
 '<h3>Keepers, trades and pickups</h3><p>Keepers combine market price, available production and starts. A reach beyond ten picks on the keeper-adjusted board costs half a unit per additional pick, capped at ten. The season trade score averages your graded Trade Matrix sides. Each deal’s contribution is its difference from 80 divided by the number of graded deals and multiplied by the category weight. Scenario-only trades are excluded. Weekly projections retain their original production and market estimates to avoid using later results. Pickups deduct about 0.27 value units per FAAB dollar.</p>'+
 '<h3>Decision rankings</h3><p>'+DECISION_SCALE_NOTE+' Contributions exclude baseline offsets. Trade contributions use the Matrix score relative to 80. A draft steal adds at least 10 decision points in rounds 11–15. Diamond in the Rough covers rounds 11–15. Highway Robbery uses the largest gap between graded Trade Matrix sides. Positive and negative decisions are shown separately.</p>'+
 '<h3>Manager tendencies</h3><p>Through the selected season, Architects score 83+ in every draft and Negotiators 80+ in trading every year, each requiring two years. Bargain Hunters earn 30 decision points across at least five pickups costing $5 or less. Gunslingers make five trades and have decisions of at least +20 and −20. Loyalists hold at least 60% of ordinary picks through Week 14.</p>'+
 '<h3>Historical scope</h3><p>Records begin in 2020. Before 2025, draft counts 50%, pickups 25% and trades 25%. Without trades the split is two thirds draft and one third pickups. Historical ADP and trade prices are unavailable for 2020–24. Those components stay neutral and no injury adjustments apply. Percentiles include ties and exclude ungraded years. A streak includes A− through A+. Unconfirmed playoff placements remain pending. Select an award or record to see that manager’s report.</p></article>';
}
function render(){
 const r=season.reports.find(x=>x.manager===manager);
 year.value=season.year;
 year.disabled=['records','guide','career'].includes(view);
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 const note=season.year<2025&&!year.disabled?
  '<p class="note">Pre-keeper season · Grades use lineup production, round cost and FAAB. No historical market prices or injury adjustments.</p>':'';
 result.innerHTML=note+(view==='career'?career():view==='board'?leaderboard():view==='profile'?board(r):view==='guide'?guide():view==='records'?
 '<h2>Record book</h2><p class="note">2020–26 · Seven graded seasons. '+DECISION_SCALE_NOTE+'</p>'+cards(data.records):
 '<h2>'+season.year+' awards</h2><p class="note">'+season.coverage.unpriced.length+' of '+season.coverage.trades+
 ' deals lack full prices. Highway Robbery compares graded Trade Matrix sides. '+DECISION_SCALE_NOTE+'</p>'+cards(season.awards));
}
function read(){
 const params=new URLSearchParams(location.hash.slice(1));
 season=data.seasons.find(s=>s.year===+params.get('year'))||data.seasons.at(-1);
 const chosen=season.reports.find(r=>r.manager===(params.get('gm')==='Tom'?'Thommy':params.get('gm')));
 manager=(chosen||season.reports[0]).manager;
 view=['board','profile','awards','guide','records','career'].includes(params.get('view'))?params.get('view'):chosen?'profile':'board';
 if(view==='profile'&&params.has('gm')&&!chosen)view='board';
 metric=Object.hasOwn(view==='career'?careerSorts:metrics,params.get('rank'))?params.get('rank'):'overall';
 if(view!=='career'&&!availableMetrics().some(([k])=>k===metric))metric='overall';
 cutoff=timeline().find(w=>w.week===Number(params.get('week')))?.week||0;
 const deal=view==='profile'&&!cutoff&&chosen?.moves.find(e=>e.source==='trade'&&e.id===params.get('trade'));
 const receipt=view==='profile'&&!cutoff&&chosen?.moves.find(e=>e.source!=='trade'&&e.tx+'/'+e.id===params.get('decision'));
 filter=deal?'trade':receipt?.source||'all';
 render();
 if(receipt){const el=[...$('#receipts').querySelectorAll('[data-decision]')].find(n=>n.dataset.decision===params.get('decision'));if(el){const why=el.querySelector('details');if(why)why.open=true;el.tabIndex=-1;requestAnimationFrame(()=>{el.focus({preventScroll:true});el.scrollIntoView({block:'center'})})}}
 if(deal){const card=[...$('#receipts').querySelectorAll('[data-trade-decision]')].find(el=>el.dataset.tradeDecision===deal.id);if(card)requestAnimationFrame(()=>card.scrollIntoView({block:'center'}));}
}
function openView(v,m,y,k=metric,w=cutoff){
 if(view==='career'){
  const expanded=Array.from(result.querySelectorAll('.career-row[open]'),row=>row.dataset.owner);
  history.replaceState({...history.state,expanded},'');
 }
 history.pushState(null,'','#'+new URLSearchParams({view:v,gm:m,year:y,rank:k,...(w&&['profile','board'].includes(v)?{week:w}:{})}));
 read();
}
try{
 const claims=loadLeagueData('waiverReceipts').catch(()=>null);
 data=buildInsights(...await Promise.all([...['gmGradesPreview','seasonGuide','seasonEndings','gmEvidenceV1'].map(loadLeagueData),loadLeagueData('tradeGrades').catch(()=>null)]));
 for(const c of (await claims)?.rows??[])if(c.receipt.status==='complete')claimIndex.set(c.year+'/'+c.receipt.id,c);
 await Promise.all(data.seasons.map(async s=>{
  try{
   const doc=await loadGMWeeks(s.year);
   if(doc.weeks.every(w=>w.reports.length===s.reports.length&&s.reports.every(r=>w.reports.some(x=>x.manager===r.manager&&x.overall&&x.ranks?.overall))))historyByYear.set(s.year,doc);
  }catch{ /* Annual reports remain available independently. */ }
 }));
 year.innerHTML=data.seasons.map(s=>'<option>'+s.year+'</option>').join('');
 read();
 window.addEventListener('popstate',event=>{
  if(location.hash==='#main-content')return;
  read();
  // Restore row heights before the browser restores the previous scroll position.
  if(view==='career'&&Array.isArray(event.state?.expanded)){
   for(const row of result.querySelectorAll('.career-row'))row.open=event.state.expanded.includes(row.dataset.owner);
  }
 });
 year.onchange=()=>openView(view,manager,year.value);
 result.addEventListener('change',event=>{
  if(event.target.id==='period'){
   openView(view,manager,season.year,metric,Number(event.target.value));
   ($('#period')||$('#profile-picker')).focus({preventScroll:true});
  }
  if(event.target.id==='career-sort'){
   openView('career',manager,season.year,event.target.value,0);
   $('#career-sort').focus({preventScroll:true});
  }
  if(event.target.id==='metric'){
   openView('board',manager,season.year,event.target.value);
   $('#metric').focus({preventScroll:true});
  }
  if(event.target.id==='profile-picker'){
   openView('profile',event.target.value,season.year);
   $('#profile-picker').focus({preventScroll:true});
  }
 });
 document.addEventListener('click',event=>{
  const b=event.target.closest('button');
  if(!b) return;
  const d=b.dataset;
  if(d.week!==undefined){
   openView('profile',manager,season.year,metric,Number(d.week));
   $('#card').focus();
   return;
  }
  if(d.view){
   openView(d.view,manager,season.year,d.view==='career'||view==='career'?'overall':metric);
   if(!b.closest('nav')){window.scrollTo(0,0);$('nav [data-view="board"]').focus({preventScroll:true})}
  }
  if(d.compare&&availableMetrics().some(([k])=>k===d.compare)){
   metric=d.compare;
   const params=new URLSearchParams(location.hash.slice(1));params.set('rank',metric);
   history.replaceState(history.state,'','#'+params);
   const host=$('.owner-comparison');host.outerHTML=ownerLeaderboard();
   $('.owner-comparison [data-compare="'+metric+'"]').focus({preventScroll:true});
   return;
  }
  if(d.sort){
   openView('board',manager,season.year,d.sort);
   $('[data-sort="'+metric+'"]').focus({preventScroll:true});
  }
  if(d.manager&&d.receipt){
   history.pushState(null,'','#'+new URLSearchParams({gm:d.manager,year:d.year,[d.receipt.includes('/')?'decision':'trade']:d.receipt}));read();return;
  }
  if(d.manager){
   openView('profile',d.manager,d.year||season.year);
   $('#card').focus({preventScroll:true});
   window.scrollTo(0,0);
  }
  if(d.filter){
   filter=d.filter;
   const detail=$('#receipts').closest('details');
   detail.open=true;
   $('#receipts').innerHTML=receipts(season.reports.find(r=>r.manager===manager));
   $('#receipts [aria-pressed=true]').focus({preventScroll:true});
   detail.scrollIntoView({block:'start'});
  }
 });
}catch(error){
 console.error(error);
 result.innerHTML='<p role="alert">The GM report could not verify the league data. Reload to try again.</p>';
}
