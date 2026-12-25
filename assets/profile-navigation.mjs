import {buildFranchisePostseason} from './franchise-postseason.mjs';

export function gameHash({year,week}){
 return '#seasons/'+year+'/'+week;
}

export function selectedGame(hash,rows){
 const parts=/^#seasons\/(\d{4})\/(\d{1,2})$/.exec(hash);
 return parts?rows.find(g=>g.year===Number(parts[1])&&g.week===Number(parts[2])):undefined;
}

export function decisionURL(manager,year){
 if(year<2020)return null;
 return '../analytics/gm-report.html#'+new URLSearchParams({view:'profile',gm:manager,year});
}

export function playoffSummary(board,ranked,manager){
 const p=buildFranchisePostseason(board,ranked,manager);
 if(p.kind==='bowl'){
  const total=p.total===null?'Awaiting final scores':'Through Week '+p.throughWeek+' · '+p.total.toFixed(2)+' points';
  return ['Shitter Bowl · '+p.status,total+' · Lowest total loses'];
 }
 const lines=[];
 if(p.fixture)lines.push('Week '+p.fixture.week+' vs '+p.fixture.opponent);
 if(p.latest){
  const g=p.latest;
  lines.push('Week '+g.week+' · '+(g.won?'W':'L')+' vs '+g.opponent+' · '+g.points.toFixed(2)+'–'+g.against.toFixed(2));
 }
 return [p.status,lines.join(' / ')||'Regular-season seed #'+p.seed];
}
