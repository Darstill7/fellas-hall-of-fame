// Use completed weeks only. A missing score is distinct from a verified zero.
export function renderBowl(host,board,field){
 const {rows,throughWeek,year}=board;
 const count=throughWeek===null?0:throughWeek-14;
 if(year!==2026 || !Number.isInteger(count) || count<0 || count>3 ||
    rows.length!==4 || new Set(rows.map(r=>r.manager)).size!==4)throw Error('Invalid postseason coverage');
 const cents=x=>Math.round(x*100);
 for(const r of rows){
  if(!field.includes(r.manager) || r.scores.length!==count || !r.scores.every(Number.isFinite) ||
    (count===0?r.total!==null:!Number.isFinite(r.total)||cents(r.total)!==r.scores.reduce((n,p)=>n+cents(p),0)))
    throw Error('Invalid cumulative score');
 }
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 const table=document.createElement('table');
 table.className='table';
 table.setAttribute('aria-label','Shitter Bowl cumulative standings');
 const headings=table.createTHead().insertRow();
 for(const title of ['Manager','W15','W16','W17','Total']){
  const th=node('th',title);th.scope='col';headings.append(th);
 }
 const body=table.createTBody();
 const sorted=[...rows].sort((a,b)=>a.total-b.total);
 const low=sorted.filter(r=>count && cents(r.total)===cents(sorted[0].total));
 for(const r of sorted){
  const tr=body.insertRow(), label=node('th',r.manager);
  label.scope='row';tr.append(label);
  for(const value of [r.scores[0],r.scores[1],r.scores[2],r.total]){
   tr.insertCell().textContent=value==null?'—':value.toFixed(2);
  }
 }
 const names=low.map(r=>r.manager).join(' & ');
 const status=!count?'Awaiting Week 15 finals.':count<3?
  'Through Week '+throughWeek+' · Lowest total: '+names:
  low.length===1?'Shitter of the Year · '+names:'Tied for lowest total · '+names+' · Pending ruling';
 const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table);
 host.replaceChildren(node('h2','Shitter Bowl'),node('p',status),wrap,
  node('small','Lowest combined score across Weeks 15–17 loses. Only verified finals count.'));
}

// Pairings come from the reviewed bracket. Advancement alone never implies reseeding.
export function renderRounds(board,field){
 const get=id=>document.getElementById(id);
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 const seed=name=>field.indexOf(name)+1;
 const titles=['First round','Semifinals','Championship'];
 const rounds=board.rounds;
 if(!Array.isArray(rounds)||!rounds.length||rounds.length>3)throw Error('Missing rounds');
 let eligible=field.slice(2,6);
 const sections=rounds.map(({week,status,games},i)=>{
  const final=status==='final';
  if(week!==15+i||(!final&&(status!=='preview'||i!==rounds.length-1))||
     games.length!==(i===2?1:2))throw Error('Invalid round');
  const entrants=games.flatMap(g=>[g.home,g.away]);
  if(new Set(entrants).size!==eligible.length||entrants.some(n=>!eligible.includes(n)))
   throw Error('Invalid playoff field');
  const grid=document.createElement('div');
  grid.className='result-grid';
  for(const game of games){
   const {home,away,homeScore,awayScore,winner}=game;
   if(final?(!Number.isFinite(homeScore)||!Number.isFinite(awayScore)||homeScore===awayScore||
      winner!==(homeScore>awayScore?home:away)):(homeScore!=null||awayScore!=null||winner!=null))
    throw Error('Invalid matchup');
   const card=document.createElement('article');
   for(const name of [home,away].sort((a,b)=>seed(a)-seed(b))){
    const row=node('strong','#'+seed(name)+' '+name);
    row.style.display='block';
    if(final)row.append(node('span',' · '+(name===home?homeScore:awayScore).toFixed(2)));
    card.append(row);
   }
   if(final)card.append(node('small',i===2?winner+' wins the championship':winner+' advances'));
   grid.append(card);
  }
  eligible=games.map(g=>g.winner);
  if(!i)eligible.push(...field.slice(0,2));
  return grid;
 });
 const last=rounds.at(-1),final=last.status==='final',i=rounds.length-1;
 if(board.throughWeek!==(final?last.week:i?last.week-1:null))throw Error('Inconsistent scoring windows');
 const host=get('record-bounds-results');
 get('race-asof').textContent='THE FELLAS · WEEK '+last.week+' · '+titles[i].toUpperCase();
 get('record-bounds-title').textContent=i===0&&!final?'First-round matchups':titles[i]+(final?' results':' matchups');
 if(final)get('race-subtitle').textContent=i===2?eligible[0]+' wins the 2026 championship.':
  eligible.join(' · ')+' advance. Next pairings pending verification.';
 else if(i)get('race-subtitle').textContent='Matchups confirmed for Week '+last.week+'. Scores pending verification.';
 host.replaceChildren(...sections.pop().children);
 if(sections.length){
  const archive=document.createElement('details');
  archive.append(node('summary','Earlier playoff results'));
  sections.forEach((grid,index)=>archive.append(node('h3',titles[index]),grid));
  host.after(archive);
 }
}
