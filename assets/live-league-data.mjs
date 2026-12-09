import {loadLeagueData} from './league-data.mjs';
import {liveFreshness} from './live-data-context.mjs';
const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
export async function mountLiveLeagueData(){
 const hosts=[...document.querySelectorAll('[data-live-league]')];if(!hosts.length)return;
 try{
  const data=await loadLeagueData('liveData');
  const observed=new Date(data.observedAt).toLocaleString('en-US',{timeZone:'America/Indiana/Indianapolis',timeZoneName:'short'});
  const stale=liveFreshness(data.observedAt)!=='recent';
  for(const host of hosts){
   host.replaceChildren(el('h2','Live league activity'),el('p',(stale?'Older verified snapshot · ':'Verified snapshot · ')+observed),el('p','Provider-derived balances include net FAAB adjustments. Recent claims are separate from finalized historical statistics.'));
   const table=el('table'),head=el('thead'),header=el('tr');
   for(const title of ['Manager','FAAB remaining'])header.append(el('th',title));head.append(header);table.append(head);
   const body=el('tbody');
   for(const r of [...data.faab.rows].sort((a,b)=>b.remaining-a.remaining)){const tr=el('tr');tr.append(el('td',r.manager),el('td','$'+r.remaining));body.append(tr)}
   table.append(body);host.append(table);
   const claims=data.transactions.claims,completed=new Map(data.transactions.rows.map(r=>[r.id,r]));
   const names=new Map(data.transactions.acquisitions.flatMap(r=>r.receipt.players.map(p=>[p.id,p.name])));
   const latest=claims.filter(c=>c.status==='complete'&&completed.has(c.id)).sort((a,b)=>completed.get(b.id).timestamp-completed.get(a.id).timestamp||b.id.localeCompare(a.id)).slice(0,15);
   host.append(el('h3','Recent successful waiver claims'));
   const list=el('ul');
   for(const c of latest){const r=completed.get(c.id);list.append(el('li',r.date+' · '+data.managerNames[c.rosterIds[0]]+' · '+c.playerIds.map(id=>names.get(id)??id).join(', ')+' · $'+c.bid))}
   host.append(list);
   host.hidden=false;
  }
 }catch(e){for(const host of hosts){host.replaceChildren(el('p','Live transaction and FAAB snapshot unavailable. Historical data is unchanged.'));host.hidden=false}console.warn(e)}
}
if(typeof document!=='undefined')mountLiveLeagueData();
