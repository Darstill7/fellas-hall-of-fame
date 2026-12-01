// Week 12 edition consumes the canonical ledger, never a second scoreboard.
const status=document.getElementById('status');
const edition=document.getElementById('edition');
const cents=x=>Math.round(x*100);
const fmt=x=>(x/100).toFixed(2);
try {
 const response=await fetch('../data/unified_record_book_2016_2026.json',{cache:'no-cache'});
 if(!response.ok)throw Error('Ledger unavailable');
 const {games}=await response.json();
 const season=games.filter(g=>g.year===2026&&g.stage==='regular'&&g.week<=12);
 const week=season.filter(g=>g.week===12);
 if(season.length!==60||week.length!==5)throw Error('Canonical Week 12 not yet complete');
 const cards=[...document.querySelectorAll('section.game[data-winner]')];
 const names=new Set(season.flatMap(g=>[g.home,g.away]));
 if(names.size!==10||cards.length!==5)throw Error('Unexpected league coverage');
 const rows=[...names].map(name=>{
 const matches=season.filter(g=>g.home===name||g.away===name).sort((a,b)=>a.week-b.week);
 if(matches.length!==12||matches.some((g,i)=>g.week!==i+1||!['HOME','AWAY'].includes(g.winner)||!Number.isFinite(g.homeScore)||!Number.isFinite(g.awayScore)))throw Error('Incomplete team history');
 const results=matches.map(g=>g.home===name?g.winner==='HOME':g.winner==='AWAY');
 let streak=0;for(let i=11;i>=0&&results[i]===results[11];i--)streak++;
 return {name,w:results.filter(Boolean).length,pf:matches.reduce((s,g)=>s+cents(g.home===name?g.homeScore:g.awayScore),0),streak:(results[11]?'W':'L')+streak};
 }).sort((a,b)=>b.w-a.w||b.pf-a.pf);
 const used=new Set();
 for(const card of cards){
 const g=week.find(g=>(g.winner==='HOME'?g.home:g.away)===card.dataset.winner&&(g.winner==='HOME'?g.away:g.home)===card.dataset.loser);
 if(!g||used.has(g))throw Error('Matchup mismatch');used.add(g);
 const win=cents(g.winner==='HOME'?g.homeScore:g.awayScore),loss=cents(g.winner==='HOME'?g.awayScore:g.homeScore);
 if(win<=loss)throw Error('Invalid winner');
 card.querySelector('[data-win]').textContent=fmt(win);card.querySelector('[data-loss]').textContent=fmt(loss);card.querySelector('[data-margin]').textContent='+'+fmt(win-loss)+' WIN';
 }
 for(const row of rows){const tr=document.createElement('tr');for(const value of [row.name,row.w+'–'+(12-row.w),row.streak,(row.pf/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})]){const td=document.createElement('td');td.textContent=value;tr.append(td)}document.getElementById('table').append(tr)}
 status.hidden=true;edition.hidden=false;
} catch(error){status.textContent='Edition awaiting canonical validation. '+error.message;}
document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);document.getElementById('copy').textContent='Copied'}catch{prompt('Copy link',location.href)}};
document.getElementById('share').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'The Tuesday Hangover: Six Yards from a Felony',url:location.href})}catch{}}else document.getElementById('copy').click()};
