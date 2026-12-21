import {fellasLeague} from './league-config.mjs';
const cents=n=>Math.round(n*100);
const roundName=week=>['First round','Semifinals','Championship'][week-15];
export function buildFranchisePostseason(board,ranked,name){
 const require=(ok,msg)=>{if(!ok)throw Error(msg)};
 const {playoffTeams,playoffByes,managers}=fellasLeague;
 require(ranked.length===managers.length&&new Set(ranked).size===managers.length&&ranked.every(n=>managers.includes(n))&&ranked.includes(name),'Invalid season seeds');
 require(board?.year===fellasLeague.season&&Array.isArray(board.rounds)&&board.rounds.length>=1&&board.rounds.length<=3,'Invalid postseason board');
 const field=ranked.slice(0,playoffTeams);
 let active=field.slice(playoffByes),completed=0,latest=null,fixture=null,eliminated=false;
 for(const [i,r] of board.rounds.entries()){
  const final=r.status==='final',week=15+i;
  require(r.week===week&&(final||(r.status==='preview'&&i===board.rounds.length-1))&&r.games?.length===(i===2?1:2),'Invalid round');
  const participants=r.games.flatMap(g=>[g.home,g.away]);
  require(participants.length===active.length&&new Set(participants).size===active.length&&participants.every(n=>active.includes(n)),'Invalid bracket');
  for(const g of r.games){
   require(final?Number.isFinite(g.homeScore)&&Number.isFinite(g.awayScore)&&g.homeScore!==g.awayScore&&g.winner===(g.homeScore>g.awayScore?g.home:g.away):g.homeScore===null&&g.awayScore===null&&g.winner===null,'Invalid game');
   if(![g.home,g.away].includes(name))continue;
   const home=g.home===name,opponent=home?g.away:g.home;
   if(final){latest={week,opponent,points:home?g.homeScore:g.awayScore,against:home?g.awayScore:g.homeScore,won:g.winner===name};eliminated=!latest.won}
   else fixture={week,opponent};
  }
  if(final){completed++;active=r.games.map(g=>g.winner);if(!i)active.push(...field.slice(0,playoffByes))}
 }
 require(board.throughWeek===(completed?14+completed:null),'Invalid postseason cutoff');
 const rows=board.rows;
 require(rows?.length===4&&new Set(rows.map(r=>r.manager)).size===4&&rows.every(r=>ranked.slice(playoffTeams).includes(r.manager)&&r.scores?.length===completed&&r.scores.every(Number.isFinite)&&(completed?Number.isFinite(r.total)&&cents(r.total)===r.scores.reduce((n,p)=>n+cents(p),0):r.total===null)),'Invalid bowl scores');
 const result={seed:ranked.indexOf(name)+1,throughWeek:board.throughWeek,latest,fixture,week:board.rounds.at(-1).week};
 if(!field.includes(name)){
  const row=rows.find(r=>r.manager===name),low=completed?Math.min(...rows.map(r=>cents(r.total))):null;
  const tied=completed?rows.filter(r=>cents(r.total)===low).map(r=>r.manager):[];
  require(Array.isArray(board.lowest)&&board.lowest.length===tied.length&&new Set(board.lowest).size===tied.length&&board.lowest.every(n=>tied.includes(n)),'Invalid bowl leaders');
  return {...result,kind:'bowl',total:row.total,scores:row.scores,gap:completed?(cents(row.total)-low)/100:null,
   status:!completed?'Awaiting Week 15 finals':completed===3?(tied.includes(name)?tied.length===1?'Shitter of the Year':'Tied for lowest · ruling pending':'Bowl complete'):tied.includes(name)?'Currently lowest total':'Above lowest total'};
 }
 return {...result,kind:'championship',status:eliminated?(latest.week===17?'2026 runner-up':'Eliminated'):completed===3?'2026 champion':fixture?roundName(fixture.week):completed===0?'First-round bye':'Advanced · next pairing pending'};
}
export function renderFranchisePostseason(host,summary,board,ranked,name){
 const data=buildFranchisePostseason(board,ranked,name);
 const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
 const fmt=n=>n.toFixed(2);
 summary.textContent=data.status;
 host.replaceChildren(el('h3',data.kind==='bowl'?'Your Shitter Bowl':'Your postseason'));
 host.append(el('small','Regular-season seed #'+data.seed+' · '+(data.throughWeek?'Finals through Week '+data.throughWeek:'Awaiting verified postseason finals'),'source-note'));
 host.append(el('strong',data.status));
 if(data.fixture)host.append(el('p','Week '+data.fixture.week+' vs '+data.fixture.opponent+' · Scores pending'));
 if(data.latest)host.append(el('p','Week '+data.latest.week+' · '+(data.latest.won?'Won':'Lost')+' vs '+data.latest.opponent+' · '+fmt(data.latest.points)+'–'+fmt(data.latest.against)));
 if(data.kind==='bowl'){
  if(data.total!==null)host.append(el('p',fmt(data.total)+' cumulative points · '+fmt(data.gap)+' above lowest'));
  if(data.scores.length)host.append(el('small',data.scores.map((n,i)=>'W'+(15+i)+' '+fmt(n)).join(' · '),'source-note'));
  host.append(el('p','Lowest combined score in Weeks 15–17 loses.','source-note'));
 }
 const link=el('a','View postseason center ›','personal-insight-link');link.href='analytics/playoff-race.html?manager='+encodeURIComponent(name);host.append(link);
}
