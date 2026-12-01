import {loadLeagueData} from './league-data.mjs';
const scope=document.getElementById('faab-scope'),select=document.getElementById('faab-year'),body=document.getElementById('faab-summary');
try{
 const data=await loadLeagueData('waiverReceipts');
 if(data.schema!=='fellas-central-waiver-receipts-v1'||!Array.isArray(data.coverage)||!Array.isArray(data.managerSeasons))throw Error('Invalid waiver archive');
 for(const s of [...data.coverage].reverse()){const o=document.createElement('option');o.value=String(s.year);o.textContent=s.year+' · through provider Week '+s.throughWeek;select.append(o)}
 function render(){
  const selected=select.value,coverage=data.coverage.filter(s=>selected==='all'||String(s.year)===selected),rows=data.managerSeasons.filter(s=>selected==='all'||String(s.year)===selected),totals=new Map();
  for(const r of rows){const s=totals.get(r.manager)||{manager:r.manager,complete:0,failed:0,spend:0};for(const k of ['complete','failed','spend'])s[k]+=r[k];totals.set(r.manager,s)}
  const sums=k=>coverage.reduce((n,r)=>n+r[k],0);
  scope.textContent=coverage.map(s=>s.year+' W1–'+s.throughWeek).join(' · ')+' | '+sums('complete')+' successful, '+sums('failed')+' failed, $'+sums('spend')+' actual winning bids. Archived claim windows only; failed bids excluded from spend. No skill grades.';
  body.replaceChildren();for(const r of [...totals.values()].sort((a,b)=>b.spend-a.spend||a.manager.localeCompare(b.manager))){const tr=document.createElement('tr');for(const x of [r.manager,r.complete,r.failed,'$'+r.spend]){const td=document.createElement('td');td.textContent=String(x);tr.append(td)}body.append(tr)}
 }
 select.addEventListener('change',render);render();
}catch(error){scope.textContent='Verified waiver receipts unavailable. No estimated spending displayed.';body.replaceChildren();select.disabled=true;console.error(error)}
