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
