import {loadLeagueData as data} from './league-data.mjs';
import {select2026,evaluate,positions,roundOf,mean,grade} from './draft-value-2.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=n=>n==null?'—':n.toFixed(1);
const signed=n=>n==null?'—':'<b class="'+(n>=0?'pos':'neg')+'">'+(n>0?'+':'')+n.toFixed(2)+'</b>';
const option=(value,label)=>'<option value="'+esc(value)+'">'+esc(label)+'</option>';
const table=(cols,body)=>'<div class="scroll" tabindex="0"><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>';
const earned=p=>p.rank>150?'Outside draft':'R'+roundOf(p.rank);
const total=ps=>ps.some(p=>p.rank)?ps.reduce((t,p)=>t+(p.delta??0),0):null;
let seasons,s;
function show(){
 s=seasons.find(t=>t.year===Number($('year').value));
 const managers=[...new Set(s.rows.map(p=>p.manager))].sort();
 $('manager').innerHTML=option('','All managers')+managers.map(m=>option(m,m)).join('');
 $('order').innerHTML=option('all','Draft order')+option('open','Open picks')+option('kept','Keepers')+(s.throughWeek?option('best','Best surplus')+option('worst','Biggest misses')+option('pool','Top 150 redraft')+option('missing','Unmatched'):'');
 $('status').textContent=s.complete?'':'Provisional through NFL Week '+s.throughWeek+' of 18 · Actual points to date. Round costs and grade thresholds use '+s.throughWeek+'/18 of their full-season values.';
 const matched=s.rows.filter(p=>p.rank);
 $('metrics').innerHTML='<div class="band flex">'+[[s.year,'Draft class'],[s.throughWeek?matched.length+'/150':'Pending','Graded picks'],[s.throughWeek?s.pool.length:'—','NFL players']].map(([v,k])=>'<span><b>'+v+'</b><small>'+k+'</small></span>').join('')+'</div>';
 const teams=managers.map(m=>{
  const ps=s.rows.filter(p=>p.manager===m);
  return {m,ps,all:total(ps),open:total(ps.filter(p=>!p.keeper)),kept:total(ps.filter(p=>p.keeper))};
 }).sort((a,b)=>b.all-a.all);
 $('teams').innerHTML=s.throughWeek?'<h2>Manager returns</h2><p>Surplus points by source. Select a manager to see the picks. Partial totals omit unmatched picks and can change the order.</p>'+table(['Manager','Open','Kept','Net','Graded'],teams.map(({m,ps,all,open,kept})=>'<tr><td><button>'+esc(m)+'</button></td><td>'+signed(open)+'</td><td>'+signed(kept)+'</td><td>'+signed(all)+'</td><td>'+ps.filter(p=>p.rank).length+'/'+ps.length+'</td></tr>')):'';
 $('sample').textContent=seasons.filter(t=>t.complete&&t!==s).map(t=>t.year).join(' · ')+' — open picks only. Cells show full-season average points and pick count. Cost is in points above replacement through Week '+s.throughWeek+'. Small samples can swing sharply.';
 const cell=ps=>'<td>'+num(mean(ps.map(p=>p.scaled)))+'<small>'+(ps.length?'n='+ps.length:'')+'</small></td>';
 $('chart').innerHTML=table(['Round','Cost','All',...positions],s.history.map(({cost,rows},i)=>'<tr><td>R'+(i+1)+'</td><td class="bar" style="--w:'+Math.max(0,cost/s.cost[0]*100)+'%">'+num(cost)+'</td>'+cell(rows)+positions.map(pos=>cell(rows.filter(p=>p.position===pos))).join('')+'</tr>'));
 $('depth').innerHTML=s.throughWeek?table(['Position','Drafted','Replacement'],s.lines.map(l=>'<tr><td>'+l.position+'</td><td>'+l.depth+'</td><td>'+l.replacement+'</td></tr>')):'';
 render();
}
function pick(p){
 const label=esc(p.player)+' · '+esc(p.position);
 const paid=esc(p.manager)+' · R'+p.round+' #'+p.overall+(p.keeper?' · Keeper':'')+(p.traded_same_season?' · Traded':'');
 const result=p.rank?earned(p)+' #'+p.rank+' · '+p.rating:s.throughWeek?'Unmatched':'Pending';
 const info=p.rank?'<div>'+p.points+' NFL pts · '+p.games+' games · '+p.position+p.posRank+'<br>'+p.scaled+(s.year===2020?' adjusted':'')+' − '+p.replacement+' replacement = '+p.value+'<br>'+Math.max(0,p.value)+' credited − '+p.cost+' round cost = '+signed(p.delta)+(p.cost?'<br>Break-even score '+(p.replacement+p.cost).toFixed(2)+' pts':'<br>Zero cost · No downside')+'</div><label>What if paid in <select data-value="'+Math.max(0,p.value)+'">'+s.cost.map((c,i)=>'<option '+(i+1===p.round?'selected':'')+' value="'+c+'">R'+(i+1)+'</option>').join('')+'</select> <output>'+signed(p.delta)+' '+p.rating+'</output></label>':'<div>Round cost '+p.cost+' · '+(s.throughWeek?'No verified scoring match.':'Awaiting a complete NFL season.')+'</div>';
 return '<details><summary class="flex"><span><strong>'+label+'</strong><small>'+paid+'</small></span><span>'+result+'<small>'+(p.rank?signed(p.delta):'Cost '+p.cost)+'</small></span></summary>'+info+'</details>';
}
function render(){
 const q=$('search').value.trim().toLowerCase(),m=$('manager').value,o=$('order').value;
 const filter=p=>p.player.toLowerCase().includes(q)&&(!m||m===p.manager);
 let ps=s.rows.filter(filter).sort((a,b)=>a.overall-b.overall);
 if(o==='open'||o==='kept')ps=ps.filter(p=>p.keeper===(o==='kept'));
 if(o==='missing')ps=ps.filter(p=>!p.rank);
 if(o==='best'||o==='worst')ps=ps.filter(p=>p.rank).sort((a,b)=>(o==='best'?1:-1)*(b.delta-a.delta));
 if(o==='pool')ps=s.pool.filter(p=>p.rank<=150).map(p=>({...p,...s.rows.find(x=>x.id===p.playerId&&x.rank)})).filter(filter);
 $('count').textContent=ps.length?ps.length+(o==='pool'?' players · Ranked by points above replacement':' picks · Paid on left, return on right'):'No results. Try another name or filter.';
 $('list').innerHTML=ps.map(p=>o==='pool'?'<div class="flex band"><span>#'+p.rank+' '+esc(p.player)+'<small>'+p.position+p.posRank+' · '+(p.manager?esc(p.manager)+' #'+p.overall:'No matched pick')+'</small></span>'+signed(p.value)+'</div>':pick(p)).join('');
}
$('teams').onclick=e=>{
 if(e.target.matches('button')){
  $('manager').value=e.target.textContent;
  $('order').value='all';$('search').value='';render();$('players').scrollIntoView();
 }
};
$('list').onchange=({target:t})=>{
 const v=Math.round((Number(t.dataset.value)-Number(t.value))*100)/100;
 t.nextElementSibling.innerHTML=signed(v)+' '+grade(v/s.fraction);
};
try{
 const years=[2020,2021,2022,2023,2024,2025];
 const [scores,...sources]=await Promise.all([Promise.all(years.map(y=>data('draftScores'+y))),...['draftProduction','draftReceipts','playerCareerPreview','acquisitionReceipts'].map(data)]);
 scores.push(select2026(...await Promise.all(['draftScores2026','draftExtension'].map(data))));
 seasons=evaluate(scores,...sources).sort((a,b)=>b.year-a.year);
 const params=new URLSearchParams(location.search);
 $('year').innerHTML=seasons.map(t=>option(t.year,t.year+(t.complete?'':' · W'+t.throughWeek+' live'))).join('');
 $('year').value=seasons.find(t=>String(t.year)===params.get('year'))?.year??seasons[0].year;
 $('search').value=params.get('q')||'';
 $('year').onchange=()=>{$('search').value='';show()};
 $('search').oninput=$('manager').onchange=$('order').onchange=render;
 show();$('view').hidden=false;
}catch(error){
 $('status').textContent='Draft research is unavailable. Please reload to retry.';
 console.error(error);
}
