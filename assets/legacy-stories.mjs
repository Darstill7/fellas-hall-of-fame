import {fellasLeague,normalizeManager} from './league-config.mjs';

const active=fellasLeague.managers;
const record=r=>[r.w,r.l,...(r.t?[r.t]:[])].join('–');
const fmt=x=>x.toFixed(2);
const story=(kind,eyebrow,headline,number,units,body,path,label,extra={})=>
 ({kind,eyebrow,headline,number,units,body,path,label,...extra});
const archive=(g,n)=>'seasons/weekly-matchup-archive.html?'+new URLSearchParams({
 year:g.year,week:g.week,manager:n,stage:'postseason'
});

export function buildLegacy(career,placements,brackets,matrix){
 const seasons=placements?.seasons??[], data={};
 const members=career.managers;
 if(!members?.length||members.some(m=>!Number.isFinite(m.bestWeek?.points)))throw Error('Incomplete career archive');
 const peak=Math.max(...members.map(m=>m.bestWeek.points));
 let guest;
 for(const m of members){
  const name=m.manager;
  if(!active.includes(name))continue;
  const wins=m.regular,profile='managers/profile.html?manager='+encodeURIComponent(name);
  if(wins.games!==wins.w+wins.l+wins.t)throw Error('Invalid career total');
  const titles=seasons.filter(s=>normalizeManager(s.champion)===name).map(s=>s.year);
  const places=seasons.flatMap(s=>s.finishes.filter(r=>normalizeManager(r.manager)===name).map(r=>r.rank));
  const games=['bestWeek','closestWin','closestLoss','biggestWin'].flatMap((key,i)=>{
   const g=m[key];if(!g)return [];
   const a=g.points,b=g.opponentPoints,opp=normalizeManager(g.opponent);
   const leagueHigh=i===0&&a===peak;
   const title=['Your highest-scoring game','Your closest win','Your closest loss','Your biggest win'][i];
   const item=story('game',g.year+' · Week '+g.week+' · Regular season',leagueHigh?'League scoring record':title,
    fmt(i?Math.abs(a-b):a),i?'point margin':'fantasy points',
    name+(a>b?' beat ':a<b?' lost to ':' tied ')+opp+', '+fmt(a)+'–'+fmt(b)+'.',
    profile+'#seasons/'+g.year+'/'+g.week,'Revisit the game');
   if(leagueHigh)guest=item;
   return [item];
  });
  const rival=m.headToHead.filter(r=>active.includes(normalizeManager(r.opponent))).sort((a,b)=>
   b.games-a.games||Math.abs(a.w-a.l)-Math.abs(b.w-b.l)||a.opponent.localeCompare(b.opponent))[0];
  const opp=normalizeManager(rival?.opponent);
  const series=rival&&story('rival','Rivalry archive',name+' vs. '+opp,record(rival),
   rival.games+' regular-season meetings',rival.w===rival.l?'The series is tied.':
   (rival.w>rival.l?name:opp)+' leads by '+Math.abs(rival.w-rival.l)+'.',
   'analytics/rivalry-war-room.html?'+new URLSearchParams({a:name,b:opp}),'Explore the rivalry',rival);
  const matches=(brackets?.seasons??[]).flatMap(s=>s.matches);
  const finals=matches.filter(g=>g.round==='final'&&titles.includes(g.year)&&normalizeManager(g.winner)===name)
   .sort((a,b)=>b.year-a.year).map(g=>story('title','Championship archive','The '+g.year+' championship',
    fmt(Math.abs(g.homeScore-g.awayScore)),'point victory',name+' beat '+normalizeManager(g.loser)+', '+fmt(Math.max(g.homeScore,g.awayScore))+'–'+fmt(Math.min(g.homeScore,g.awayScore))+'.',
    archive(g,name),'Revisit the championship'));
  const loss=matches.filter(g=>g.round==='semifinal'&&normalizeManager(g.loser)===name&&g.year===m.firstSeason&&g.margin<=4)[0];
  const close=loss&&story('game',loss.year+' · Semifinal','Your first-season heartbreak',fmt(Math.abs(loss.homeScore-loss.awayScore)),
   'point semifinal loss',name+' lost to '+normalizeManager(loss.winner)+', '+fmt(Math.min(loss.homeScore,loss.awayScore))+'–'+fmt(Math.max(loss.homeScore,loss.awayScore))+'.',
   archive(loss,name),'Revisit the semifinal');
  // Five starts is an editorial minimum for a feature, never a change to the grade.
  const inTitle=r=>titles.includes(r.year)&&r.candidate.score>=90;
  const deal=matrix?.rows.filter(r=>r.manager===name&&r.kind==='player-trade'&&r.candidate&&!r.provisional&&
    r.classification==='Reconciled model grade'&&r.received&&r.sent&&r.starts>=5)
   .sort((a,b)=>Number(inTitle(b))-Number(inTitle(a))||b.candidate.score-a.candidate.score)[0];
  const trade=deal&&story('trade',deal.year+' · Week '+deal.transactionWeek+' · Trade Museum',
   titles.includes(deal.year)?'The trade before your title':'A trade worth revisiting',deal.candidate.grade,
   fmt(deal.candidate.score)+'/100 · Trade Matrix',fmt(deal.points)+' regular-season points in '+deal.starts+' starts.',
   'analytics/trade-museum.html?'+new URLSearchParams({manager:name,trade:deal.id}),'See the full trade',
   {received:deal.received.split(' + '),sent:deal.sent.split(' + '),classification:deal.classification});
  const lead=games[0]===guest?guest:deal&&inTitle(deal)?trade:finals[0]||close||
   (rival?.games>=4&&rival.w===rival.l&&series)||(deal?.candidate.score>=90&&trade)||games[1];
  const candidates=[lead,trade,...finals,close,series,...games].filter(Boolean);
  const stories=candidates.filter((s,i)=>candidates.findIndex(r=>r.path===s.path)===i);
  data[name]={start:m.firstSeason,record:record(wins),titles,stories,bestFinish:places.length?Math.min(...places):null};
 }
 guest ??= Object.values(data).flatMap(m=>m.stories).find(s=>s.kind==='title');
 return {managers:data,guest};
}
