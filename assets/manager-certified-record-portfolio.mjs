import {loadLeagueData} from './league-data.mjs';
export function certifiedPortfolio(data,manager){
 const name=manager==='Tom'?'Thommy':manager;
 const rows=data.categories.flatMap(c=>{
  const best=c.personalBests.find(r=>r.manager===name);
  return best?[{id:c.id,title:c.title,unit:c.unit,scope:c.scope,shared:c.holders.length>1,...best}]:[];
 }).sort((a,b)=>a.rank-b.rank||a.title.localeCompare(b.title));
 return {rows,owned:rows.filter(r=>r.rank===1),podium:rows.filter(r=>r.rank<=3)};
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
export async function mountCertifiedPortfolio(){
 const root=document.getElementById('certified-manager-portfolio'),picker=document.getElementById('manager');
 if(!root||!picker)return;
 try{
  const data=await loadLeagueData('certifiedMatchupRecords');
  const draw=()=>{
   if(!picker.value)return;
   const p=certifiedPortfolio(data,picker.value);
   root.replaceChildren(el('h2',picker.value+' · additional record portfolio'),el('p','70 independently certified matchup categories · '+data.coverage.year+' through Week '+data.coverage.throughWeek+'. Separate collection; counts are not combined with other Record Books.','muted'));
   const summary=el('div',null,'cards');
   for(const [label,value] of [['Records held',p.owned.length],['Top-three ranks',p.podium.length],['Qualifying categories',p.rows.length]]){
    const card=el('div',null,'card');card.append(el('small',label),el('strong',String(value)));summary.append(card);
   }
   root.append(summary);
   if(!p.rows.length){root.append(el('p','No qualifying personal best in this collection.','muted'));return}
   const details=el('details');details.append(el('summary','Explore all '+p.rows.length+' personal bests'));
   const list=el('div',null,'owned-record-grid');
   for(const r of p.rows){
    const card=el('article',null,'owned-record');card.dataset.certifiedPortfolioRecord=r.id;
    const link=el('a',r.title);link.href='../analytics/records.html#certified-matchup-discovery';
    card.append(link,el('strong','#'+r.rank+' · '+r.value.toLocaleString('en-US',{maximumFractionDigits:2})+' '+r.unit),el('p',r.rank===1?(r.shared?'Shared league record':'League record'):r.gap.toLocaleString('en-US',{maximumFractionDigits:2})+' '+r.unit+' from historical record'),el('small',r.scope));list.append(card);
   }
   details.append(list);root.append(details);
  };
  picker.addEventListener('change',draw);
  if(picker.options.length)draw();else{const observer=new MutationObserver(()=>{if(picker.options.length){observer.disconnect();draw()}});observer.observe(picker,{childList:true})}
 }catch(e){root.textContent='Additional record portfolio temporarily unavailable. Other manager records remain accessible.';console.error(e)}
}
if(typeof document!=='undefined')void mountCertifiedPortfolio();
