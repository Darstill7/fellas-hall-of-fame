import {loadLeagueData} from './league-data.mjs';
const labels={'heartbreak-high-score-close-loss':'High-scoring close losses','heartbreak-high-score-loss':'High-scoring losses','heartbreak-margin':'Narrow losses','heartbreak-season':'Season heartbreak','heartbreak-rivalry':'Rivalry heartbreak','scoring-stretches':'Scoring stretches','weekly-scoring-titles':'Weekly scoring titles','half-season-improvement':'Comebacks','half-season-decline':'Collapses','deficit-recovery':'Deficit recovery','playoff-seed-upsets':'Playoff upsets','playoff-eliminations':'Playoff eliminations'};
export const familyLabel=c=>labels[c.family]??(c.family===c.id?'Other matchup records':c.family.replaceAll('-',' '));
export function filterCertifiedRecords(categories,{query='',family='',manager=''}={}){
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return categories.filter(c=>(!family||familyLabel(c)===family)&&(!manager||c.holders.includes(manager))&&terms.every(t=>[c.title,c.scope,familyLabel(c),...c.holders].join(' ').toLowerCase().includes(t)));
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
export async function mountCertifiedRecords(host){
 if(!host||host.dataset.mounted)return;host.dataset.mounted='yes';
 const status=el('p','Loading certified records…','rb30-status');status.setAttribute('role','status');host.append(status);
 try{
  const data=await loadLeagueData('certifiedMatchupRecords');
  const controls=el('div',null,'rb30-controls');
  const search=el('input');search.type='search';search.id='certified-search';search.placeholder='Search titles, holders or rules';
  const family=el('select');family.id='certified-family';family.append(new Option('All families',''));
  const manager=el('select');manager.id='certified-manager';manager.append(new Option('All record holders',''));
  for(const name of [...new Set(data.categories.map(familyLabel))].sort())family.append(new Option(name,name));
  for(const name of [...new Set(data.categories.flatMap(c=>c.holders))].sort())manager.append(new Option(name,name));
  for(const [title,input] of [['Find a record',search],['Record family',family],['Held by',manager]]){const field=el('div');const label=el('label',title);label.htmlFor=input.id;field.append(label,input);controls.append(field)}
  const coverage=el('p','Central matchup ledger · '+data.coverage.year+' through Week '+data.coverage.throughWeek+' · '+data.categoryCount+' additional definitions. Manager rankings use each qualifying manager’s historical best; combined ownership is not included.','rb30-status');
  const results=el('div',null,'rb30-results');const more=el('button','Show more','rb30-more');more.type='button';let limit=9;let selected=new URL(location.href).searchParams.get('certifiedRecord');if(selected){const i=data.categories.findIndex(c=>c.id===selected);if(i>=0)limit=Math.max(limit,i+1);else selected=null;}
  function paint(){
   const rows=filterCertifiedRecords(data.categories,{query:search.value,family:family.value,manager:manager.value});
   status.textContent='Showing '+Math.min(limit,rows.length)+' of '+rows.length+' matching records';results.replaceChildren();
   for(const c of rows.slice(0,limit)){
    const card=el('article',null,'rb30-result');card.dataset.certifiedRecord=c.id;if(c.id===selected)card.classList.add('record-selected');
    const mark=Number(c.value).toLocaleString('en-US',{maximumFractionDigits:2})+' '+c.unit;
    const detail=el('details');detail.append(el('summary','Qualification'),el('p',c.scope,'rb30-status'));
    const ranking=el('details');ranking.append(el('summary','Manager rankings ('+c.personalBests.length+')'));
    const list=el('ol',null,'rb30-ranking-list');
    for(const r of c.personalBests){
     const item=el('li'),copy=el('div');
     copy.append(el('strong',r.manager),el('small',r.gap===0?'League record holder':r.gap.toLocaleString('en-US',{maximumFractionDigits:2})+' '+c.unit+' from record'));
     item.append(el('span','#'+r.rank),copy,el('strong',r.value.toLocaleString('en-US',{maximumFractionDigits:2})));
     if(r.manager===manager.value)item.classList.add('rb30-ranking-selected');
     list.append(item);
    }
    ranking.append(list);if(c.id===selected)ranking.open=true;
    card.append(el('small',familyLabel(c)),el('strong',c.title),el('strong',mark),el('span',c.holders.join(' · ')+(c.holders.length>1?' · Shared first place':'')),detail,ranking);results.append(card);
   }
   if(!rows.length)results.append(el('p','No matching records. Try a different search or filter.'));
   more.hidden=rows.length<=limit;more.textContent='Show '+Math.min(9,Math.max(0,rows.length-limit))+' more records';
  }
  const reset=()=>{limit=9;selected=null;paint()};search.addEventListener('input',reset);family.addEventListener('change',reset);manager.addEventListener('change',reset);more.addEventListener('click',()=>{const old=limit;limit+=9;paint();const next=results.children[old];if(next){next.tabIndex=-1;next.focus()}});
  host.insertBefore(coverage,status);host.insertBefore(controls,status);host.append(results,more);paint();if(selected){const card=[...results.children].find(c=>c.dataset.certifiedRecord===selected);if(card){const fold=card.closest('details.record-collection-fold');if(fold)fold.open=true;card.tabIndex=-1;card.focus();card.scrollIntoView({block:'start'})}}
 }catch(e){status.textContent='Certified records temporarily unavailable. Existing Record Book collections remain accessible.';console.error('Certified records unavailable',e)}
}
if(typeof document!=='undefined')void mountCertifiedRecords(document.querySelector('#certified-matchup-discovery'));
