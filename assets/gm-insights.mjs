import {tradeMatrixIndex} from './gm-trade-matrix.mjs';
import {decisionPoints} from './gm-decision-display.mjs';
export const metrics={overall:'Overall',draft:'Draft',keeper:'Keepers',trade:'Trades',pickup:'Pickups'};
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const mean=(a,f)=>sum(a,f)/a.length;
const round=x=>Math.round(x*100)/100;
const descending=(a,b)=>b.impact-a.impact;
const names=rows=>rows.map(r=>r.name).join(', ');

// Contributions use the engine's fixed denominators before category caps.
// This compares decisions on one scale without refitting the entire league.
export function decisions(season,r,ref,matrix=null){
 const own=season.receipts.filter(e=>e.manager===r.manager);
 const weight=10/(3+Number(Boolean(r.keeper))+Number(Boolean(r.trade)));
 const rows=own.filter(e=>e.source!=='trade').map(e=>{
  const sd=ref[{draft:'D',keeper:'K',pickup:'P'}[e.source]].sd;
  const categoryImpact=10*e.value/sd;
  const impact=e.value*weight*(e.source==='draft'?2:1)/sd;
  return {...e,seasonWeeks:season.weeks,points:round(sum(e.starts,s=>s.points)),impact,categoryImpact};
 });
 for(const t of season.tradeSides.filter(t=>t.manager===r.manager)){
  const incoming=own.filter(e=>e.tx===t.id);
  const outgoing=own.filter(e=>e.sale===t.id);
  const resale=sum(incoming.filter(e=>e.price&&e.exitPrice),e=>(e.exitPrice-e.price)/(e.exitPrice+e.price));
  const impact=r.matrixCount!==undefined?(t.matrixScore==null?0:(t.matrixScore-80)*weight/(10*r.matrixCount)):weight*(.7*t.production/(r.trades+2)/.2+.3*((t.market??0)+resale)/(r.pricedTrades+2)/.15);
  rows.push({...t,source:'trade',matrix:matrix?.lookup(season.year,t.id,t.manager)??null,impact,categoryImpact:impact*10/weight,name:names(incoming),gave:names(outgoing),
   receivedValue:sum(incoming,e=>e.lineup),
   sentValue:sum(season.receipts.filter(e=>e.tx===t.id&&outgoing.some(o=>o.id===e.id)),e=>e.lineup)});
 }
 for(const pick of rows.filter(e=>e.pick&&e.sale))
  pick.deal=rows.find(t=>t.source==='trade'&&t.id===pick.sale);
 return rows.sort(descending);
}

// Pool each category across the entire season, ranking the original full-precision impact.
export function rankedSeasonDecisions(season,ref,matrix=null){
 const byManager=new Map(season.reports.map(r=>[r.manager,decisions(season,r,ref,matrix)]));
 const all=[...byManager.values()].flat();
 for(const source of Object.keys(metrics).filter(k=>k!=='overall')){
  const pool=all.filter(e=>e.source===source&&e.matrixScore!==null).sort(descending);
  let rank=0,previous;
  pool.forEach((e,i)=>{
   if(i===0||e.impact!==previous)rank=i+1;
   e.decisionRank=rank;e.decisionCount=pool.length;previous=e.impact;
  });
 }
 return byManager;
}
function tendencies(history){
 const all=history.flatMap(r=>r.moves);
 const picks=all.filter(e=>e.source==='draft');
 const cheap=all.filter(e=>e.source==='pickup'&&e.bid<=5);
 const result=[];
 if(history.length>=2&&history.every(r=>r.draft.score>=83)) result.push('The Architect');
 if(history.filter(r=>r.trade).length>=2&&history.every(r=>r.trade?.score>=80)) result.push('The Negotiator');
 if(cheap.length>=5&&sum(cheap,e=>e.impact)>=3) result.push('The Bargain Hunter');
 if(all.filter(e=>e.source==='trade').length>=5&&all.some(e=>e.impact>=2)&&all.some(e=>e.impact<=-2)) result.push('The Gunslinger');
 if(picks.length&&picks.filter(e=>!e.sale&&e.end===e.seasonWeeks).length/picks.length>=.6) result.push('The Loyalist');
 return result;
}

function highlights(reports,annual){
 const cards=[];
 function add(title,candidates,score,detail,low=false){
  if(!candidates.length) return;
  const best=(low?Math.min:Math.max)(...candidates.map(score));
  cards.push({title,winners:candidates.filter(x=>score(x)===best).map(x=>({
   manager:x.manager,year:x.year,detail:detail(x),source:x.source,id:x.id,tx:x.tx
  }))});
 }
 const category=(title,k,low=false)=>add(title,reports.filter(r=>r[k]),r=>r[k].score,
  r=>r[k].letter+' · '+r[k].score.toFixed(2),low);
 const moves=reports.flatMap(r=>r.moves.map(e=>({...e,year:r.year})));
 const top=(title,filter,low=false)=>add(title,moves.filter(filter),e=>e.impact,e=>e.name+' · '+decisionPoints(e.impact)+' decision pts',low);
 category(annual?'Executive of the Year':'Highest GM score','overall');
 category(annual?'Draft Architect':'Best draft class','draft');
 if(annual){
  category('Trade Master','trade');
  category('Waiver Wire Wizard','pickup');
  category('Keeper King','keeper');
  top('Diamond in the Rough',e=>e.source==='draft'&&e.round>=11&&e.impact>0);
  top("Buyer’s Remorse",e=>e.source==='draft'&&e.impact<0,true);
 }else{
  category('Lowest GM score','overall',true);
  top('Best keeper value',e=>e.source==='keeper'&&e.impact>0);
  top('Best waiver acquisition',e=>e.source==='pickup'&&e.impact>0);
  add('Most improved GM',reports.filter(r=>r.context.overall.change>0),r=>r.context.overall.change,
   r=>'+'+r.context.overall.change.toFixed(2)+' vs '+(r.year-1));
  const streaks=[];
  for(const r of reports) for(const k of Object.keys(metrics)){
   let n=0;
   while(reports.find(x=>x.manager===r.manager&&x.year===r.year-n)?.[k]?.letter.startsWith('A')) n++;
   if(n) streaks.push({...r,k,n});
  }
  add('Longest A streak',streaks,x=>x.n,x=>metrics[x.k]+' · '+x.n+' season'+(x.n===1?'':'s'));
 }
 const deals=moves.filter(e=>e.source==='trade'&&Number.isFinite(e.matrixScore)&&moves.some(p=>p.id===e.id&&p.manager!==e.manager&&Number.isFinite(p.matrixScore)));
 const balance=e=>e.matrixScore;
 const spread=e=>balance(e)-Math.min(...deals.filter(o=>o.id===e.id).map(balance));
 add(annual?'Highway Robbery':'Most lopsided trade',deals,spread,e=>e.name+' for '+e.gave);
 return cards;
}

export function buildInsights(grades,guide,endings,model,projection=null){
 const matrix=tradeMatrixIndex(projection);
 const all=grades.seasons.flatMap(s=>{const ranked=rankedSeasonDecisions(s,model.reference,matrix);return s.reports.map(r=>({...r,year:s.year,weeks:s.weeks,moves:ranked.get(r.manager)}))});
 for(const r of all){
  const standings=guide[r.year].standings;
  const index=standings.findIndex(x=>x.name===r.manager);
  const team=standings[index];
  if(!team||team.games!==r.weeks) throw Error('Incomplete GM standings');
  r.regular=index+1;
  r.record=[team.w,team.l,...(team.t?[team.t]:[])].join('–');
  r.finish=endings.managers[r.manager]?.find(x=>x.year===r.year)?.finalRank??null;
  const prior=all.find(x=>x.manager===r.manager&&x.year===r.year-1);
  r.context={};
  for(const k of Object.keys(metrics)){
   if(!r[k]) continue;
   const eligible=all.filter(x=>x[k]),year=eligible.filter(x=>x.year===r.year);
   const score=r[k].score;
   r.context[k]={rank:1+year.filter(x=>x[k].score>score).length,count:year.length,
    percentile:Math.round(100*eligible.filter(x=>x[k].score<=score).length/eligible.length),
    change:prior?.[k]?round(score-prior[k].score):null};
  }
  const history=all.filter(x=>x.manager===r.manager&&x.year<=r.year);
  r.styles=tendencies(history);
  r.average=round(mean(history,x=>x.overall.score));
  r.history=history.map(x=>({year:x.year,...x.overall}));
 }
 return {seasons:grades.seasons.map(s=>{
  const reports=all.filter(x=>x.year===s.year);
  return {year:s.year,reports,coverage:s.coverage,awards:highlights(reports,true)};
 }),records:highlights(all,false)};
}
