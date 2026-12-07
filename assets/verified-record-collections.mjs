import {buildWeeklySpecialistCollections,ranks} from './weekly-specialist-records.mjs';
import {loadCentralMatchups} from './fellas-matchup-source.mjs';
// Verified record collections; uses only fully paired regular-season weeks.
// Historical career/season leaders exclude the latest incomplete season.
const root=document.getElementById('verified-record-collections');
const create=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const num=(v,places=2)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
function metricTable(entries,columns,caption){
 const table=create('table',undefined,'record-collections-table');
 table.append(create('caption',caption));
 const head=create('thead'),hrow=create('tr');
 for(const [label] of columns)hrow.append(create('th',label));
 head.append(hrow);table.append(head);
 const body=create('tbody');
 for(const row of entries){
  const tr=create('tr');if(row.rank===1)tr.className='record-collections-leader';
  for(const [,get] of columns)tr.append(create('td',String(get(row))));
  body.append(tr);
 }table.append(body);
 return table;
}
function section(name,description,rows,columns,format,limit=10){
 const section=create('section',undefined,'record-collections-family');
 section.append(create('h3',name),create('p',description,'muted'));
 if(!rows.length){section.append(create('p','No eligible verified results.','muted'));return section}
 const winner=rows[0],hero=create('div',undefined,'record-collections-hero');
 hero.append(create('span',winner.manager+(winner.year?' · '+winner.year:''),'record-collections-holder'),
             create('strong',format(winner),'record-collections-number'));
 section.append(hero);
 section.append(metricTable(rows.slice(0,limit),columns,name+' · leaderboard'));
 if(rows.length>limit){
  const details=create('details');details.append(create('summary','Explore the complete '+rows.length+'-entry leaderboard'));
  details.append(metricTable(rows,columns,name+' · all eligible entries'));section.append(details);
 }
 return section;
}
async function start(){
 try{
  const ledger=await loadCentralMatchups();
  const {families,eligibleWeeks,excludedWeeks,firstYear,latest,current}=buildWeeklySpecialistCollections(ledger);
  root.replaceChildren();
  const stats=create('p','Verified from '+eligibleWeeks+' fully paired regular-season weeks; '+excludedWeeks+' incomplete weeks excluded from field rankings. Completed seasons: '+firstYear+'–'+(latest-1)+'.','muted');
  root.append(stats);
  // Advertise actual completed-season category winners to the manager-first Record Holders view.
  // Tied first-place managers share credit; a single manager can have multiple tied seasons.
  const ownership=families.flatMap(family=>family.items.flatMap(([name,description,rows,columns,format])=>{
   if(!rows.length)return [];
   const first=rows[0].rank===1?rows[0]:null;
   if(!first)return [];
   return rows.filter(r=>r.rank===1).map(r=>({
    manager:r.manager,label:name,value:format(r),year:r.year||null,
    family:family.title,anchor:'records-'+family.id
   }));
  }));
  // Store the payload as well as emitting the event: the two data modules load asynchronously.
  // The manager finder must never miss record owners when the collection fetch finishes first.
  document.__fellasVerifiedRecordOwners=ownership;
  document.dispatchEvent(new CustomEvent('fellas:verified-record-owners',{detail:{records:ownership}}));
  for(const family of families){
   const node=create('div',undefined,'record-collections-group');node.id='records-'+family.id;
   node.append(create('h2',family.title));
   for(const [name,description,rows,columns,format]of family.items)
    node.append(section(name,description,rows,columns,format));
   root.append(node);
  }
  
  if(current.length){
   const active=create('details',undefined,'record-collections-provisional');
   active.append(create('summary',latest+' provisional weekly rankings · separate from the completed records'));
   active.append(metricTable(ranks(current,x=>x.weeklyTitles),[
    ['#',x=>x.rank],['Manager',x=>x.manager],['Weekly titles',x=>x.weeklyTitles],
    ['Top three',x=>x.topThree],['Bottom',x=>x.lowest],['Weeks',x=>x.games]],latest+' current-season record watch'));
   root.append(active);
  }
  root.append(create('p','Statistical scope: team scores only; postseason excluded. Early ESPN and later Sleeper scoring formats differed. All-play is a descriptive opponent-draw comparison, not a prediction or an alternative official standings table.','muted'));
 }catch(e){
  console.error('Record collection unavailable:',e);
  root.replaceChildren(create('p','Verified record collections are unavailable. No unverified rankings will be substituted.','scope'));
 }
}
if(root)start();
