import {loadLeagueData,loadManagerIdentity} from './league-data.mjs';
import {mountRecordShare} from './record-share-v51.mjs';
import {auditPlacementStatistics} from './placement-statistics.mjs';
import {auditAllEraFinishes} from './all-era-final-placements.mjs';
// Archived category leaders, computed from verified manager record-book rows.
// Career-wide comparisons include former managers; unfinished seasons are excluded from season records.
// A published champion is conservative evidence that a season has finished.
export function completedRecordSeasons(guide){
 return new Set(Object.entries(guide).filter(([key,season])=>/^\d{4}$/.test(key)&&typeof season?.champion==='string'&&season.champion.trim().length>0).map(([key])=>Number(key)));
}
export const recordCategoryLabels=[
 'Highest regular-season weekly score',
 'Largest regular-season victory',
 'Most career regular-season wins',
 'Most wins in a completed regular season',
 'Most championships',
 'Most points in a completed regular season',
 'Closest regular-season victory',
 'Highest career regular-season winning percentage (50+ games)',
 'Most regular-season wins against a single opponent',
 'Most championship-bracket playoff appearances',
 'Most championship-game appearances',
 'Best average final finish (all six Sleeper seasons)',
 'Most top-three final finishes (2020–2025)',
 'Most top-five final finishes (2020–2025)',
 'Best normalized career final finish (6+ seasons, 2016–2025)',
 'Most top-three finishes across 2016–2025'
];
export function buildRecordCategories(archive,guide,postseason){
 const all=archive.managers||[];
 const completed=completedRecordSeasons(guide);
 // Inputs without an identity registry must already use canonical labels.
 const normalizeManager=name=>postseason?.identity?.label(name)??name;
 const categories=[
  {label:'Highest regular-season weekly score',rows:all.filter(m=>Number.isFinite(m.bestWeek?.points)).map(m=>({manager:m.manager,value:m.bestWeek.points,game:m.bestWeek})),direction:'max',unit:'pts'},
  {label:'Largest regular-season victory',rows:all.filter(m=>Number.isFinite(m.biggestWin?.margin)).map(m=>({manager:m.manager,value:m.biggestWin.margin,game:m.biggestWin})),direction:'max',unit:'pts'},
  {label:'Most career regular-season wins',rows:all.filter(m=>Number.isInteger(m.regular?.w)).map(m=>({manager:m.manager,value:m.regular.w})),direction:'max',unit:'wins'},
  {label:'Most wins in a completed regular season',rows:all.flatMap(m=>(m.annual||[]).filter(y=>completed.has(y.year)&&Number.isInteger(y.w)).map(y=>({manager:m.manager,value:y.w,year:y.year}))),direction:'max',unit:'wins'},
  {label:'Most championships',rows:all.map(m=>({manager:m.manager,value:Object.values(guide).filter(y=>normalizeManager(y.champion)===normalizeManager(m.manager)).length})),direction:'max',unit:'titles'},
  {label:'Most points in a completed regular season',rows:Object.entries(guide).filter(([year])=>completed.has(Number(year))).flatMap(([year,season])=>(season.standings||[]).filter(row=>Number.isFinite(row.pf)).map(row=>({manager:normalizeManager(row.name),value:row.pf,year:Number(year)}))),direction:'max',unit:'pts'},
  {label:'Closest regular-season victory',rows:all.filter(m=>Number.isFinite(m.closestWin?.margin)&&m.closestWin.margin>0).map(m=>({manager:m.manager,value:m.closestWin.margin,game:m.closestWin})),direction:'min',unit:'pts'},
  {label:'Highest career regular-season winning percentage (50+ games)',rows:all.filter(m=>m.regular?.games>=50&&Number.isInteger(m.regular.w)&&Number.isInteger(m.regular.t)).map(m=>({manager:m.manager,value:Number((100*(m.regular.w+m.regular.t/2)/m.regular.games).toFixed(2)),games:m.regular.games})),direction:'max',unit:'%'},
  {label:'Most regular-season wins against a single opponent',rows:all.flatMap(m=>(m.headToHead||[]).filter(h=>Number.isInteger(h.w)&&h.w>=0&&h.opponent&&h.opponent!==m.manager).map(h=>({manager:m.manager,value:h.w,opponent:h.opponent,games:h.games}))),direction:'max',unit:'wins'}
 ];
 // Only publish complete 2016–2025 verified championship bracket seasons.
 // Bracket entrants include first-round byes; consolation games do not count.
 const seasons=[...(postseason?.espn?.seasons||[]),...(postseason?.sleeper?.seasons||[])];
 const years=seasons.map(s=>s.year);
 if(seasons.length===10&&new Set(years).size===10&&years.every(y=>Number.isInteger(y)&&y>=2016&&y<=2025)){
  for(const [label,property,unit] of [
   ['Most championship-bracket playoff appearances','entrants','berths'],
   ['Most championship-game appearances','finalists','finals']
  ]){
   const byManager=new Map();
   for(const season of seasons){
    const names=property==='entrants'?(season.participants||season.seeds):season.finalists;
    if(!Array.isArray(names))throw Error('Incomplete verified postseason bracket for '+season.year);
    for(const manager of new Set(names.map(normalizeManager))){
     if(!manager||typeof manager!=='string')throw Error('Invalid playoff entry');
     const seasonsForManager=byManager.get(manager)||[];
     seasonsForManager.push(season.year);byManager.set(manager,seasonsForManager);
    }
   }
   categories.push({label,rows:[...byManager].map(([manager,years])=>({manager,value:years.length,years:years.sort((a,b)=>a-b)})),direction:'max',unit});
  }
 }
 if(postseason?.placements&&postseason?.placementReceipts){
  const audit=auditPlacementStatistics(postseason.placements,postseason.placementReceipts);
  const full=audit.stats.filter(s=>s.seasonsPlayed===6);
  categories.push(
   {label:'Best average final finish (all six Sleeper seasons)',
    rows:full.map(s=>({manager:s.manager,value:Number(s.averageFinish.toFixed(2)),years:s.years})),
    direction:'min',unit:'avg place'},
   {label:'Most top-three final finishes (2020–2025)',
    rows:audit.stats.map(s=>({manager:s.manager,value:s.topThree,years:s.years})),
    direction:'max',unit:'podiums'},
   {label:'Most top-five final finishes (2020–2025)',
    rows:audit.stats.map(s=>({manager:s.manager,value:s.topFive,years:s.years})),
    direction:'max',unit:'top-fives'}
  );
 }
 if(postseason?.allEra){
  const entire=auditAllEraFinishes(postseason.allEra);
  categories.push(
   {label:'Best normalized career final finish (6+ seasons, 2016–2025)',
    rows:entire.managers.filter(m=>m.seasonsPlayed>=6).map(m=>({manager:m.manager,value:m.meanFinishScore,years:m.history.map(x=>x.year)})),
    direction:'max',unit:'finish score'},
   {label:'Most top-three finishes across 2016–2025',
    rows:entire.managers.map(m=>({manager:m.manager,value:m.topThree,years:m.history.filter(x=>x.rank<=3).map(x=>x.year)})),
    direction:'max',unit:'podiums'}
  );
 }
 return categories.map(category=>({...category,rows:category.rows.map(row=>({...row,manager:normalizeManager(row.manager)}))}));
}
export function findOwnedRecords(archive,guide,manager,postseason){
 manager=postseason?.identity?.label(manager)??manager;
 const categories=buildRecordCategories(archive,guide,postseason);
 const completed=[...completedRecordSeasons(guide)].sort((a,b)=>a-b);
 const through=completed.at(-1);
 return categories.flatMap(category=>{
  if(!category.rows.length)return [];
  const recordValue=Math[category.direction](...category.rows.map(x=>x.value));
  if(recordValue<=0)return [];
  const winners=category.rows.filter(x=>x.value===recordValue);
  // A manager may tie a season record in multiple years; that still owns one category.
  const selected=winners.find(x=>x.manager===manager);
  return (selected?[selected]:[]).map(x=>({
   label:category.label,value:x.value,unit:category.unit,
   shared:new Set(winners.map(w=>w.manager)).size>1,
   context:x.opponent?'Against '+winners.filter(w=>w.manager===manager).map(w=>w.opponent).join(' and '):
    x.game?'Week '+x.game.week+', '+x.game.year+' vs '+x.game.opponent:
    x.years?'Seasons '+x.years.join(', '):
    x.year?'Season '+x.year:x.games?x.games+' regular-season games through '+archive.asOf:'Archived career through '+archive.asOf,
   scope:category.label==='Best normalized career final finish (6+ seasons, 2016–2025)'?'Verified ESPN and Sleeper final ranks through 2025; 2016 had 8 teams; 100=first and 0=last; minimum six completed seasons':
    category.label==='Most top-three finishes across 2016–2025'?'Verified ESPN and Sleeper final placements, 2016–2025; includes former managers':
    category.label==='Best average final finish (all six Sleeper seasons)'?'Only managers present for all six completed Sleeper seasons, 2020–2025; lower is better':
    category.label==='Most top-three final finishes (2020–2025)'||category.label==='Most top-five final finishes (2020–2025)'?'Verified 2020–2025 final placements across all twelve participating managers':
    category.label==='Most championship-bracket playoff appearances'||category.label==='Most championship-game appearances'?'Verified ESPN and Sleeper championship brackets, 2016–2025; consolation excluded':
    category.label==='Most championships'?'Verified title seasons through '+(through??'unavailable'):
    category.label==='Most wins in a completed regular season'||category.label==='Most points in a completed regular season'?'Completed seasons through '+(through??'unavailable')+'; raw ESPN/Sleeper scores are not normalized':
    category.unit==='%'?'At least 50 archived regular-season games, ties count as half a win':
    'Recorded 2016–'+archive.asOf
  }));
 });
}
// Compare with the next-best different manager, not the holder's second season.
export function nextRecordChallenger(archive,guide,label,postseason){
 const category=buildRecordCategories(archive,guide,postseason).find(c=>c.label===label);
 if(!category||category.rows.length<2)return null;
 const ordered=[...category.rows].sort((a,b)=>category.direction==='min'?a.value-b.value:b.value-a.value);
 const leader=ordered[0].value;
 const leadingManagers=new Set(ordered.filter(r=>r.value===leader).map(r=>r.manager));
 const next=ordered.find(r=>!leadingManagers.has(r.manager));
 if(!next)return null;
 return {
  manager:next.manager,value:next.value,unit:category.unit,
  context:next.opponent?'Against '+next.opponent:
   next.game?'Week '+next.game.week+', '+next.game.year+' vs '+next.game.opponent:
   next.years?'Seasons '+next.years.join(', '):
   next.year?'Season '+next.year:next.games?next.games+' archived games':'Archived career',
  gap:Number(Math.abs(leader-next.value).toFixed(2))
 };
}
export async function mountRecordOwnership(){
 const root=document.getElementById('owned-records');
 const picker=document.getElementById('manager');
 if(!root||!picker)return;
 try{
  // Preview is explicit and fail-closed; never silently substitute legacy numbers.
  const preview=new URLSearchParams(location.search).get('recordRegistryPreview')==='1';
  let getOwned,categoryCount=recordCategoryLabels.length;
  if(preview){
   const {createRecordRegistryView}=await import('./record-registry-view.mjs');
   const response=await fetch(new URL('../data-integrity/record-registry-preview.generated.json',import.meta.url),{cache:'no-store'});
   if(!response.ok)throw Error('Record registry preview unavailable; generate it in this checkout first');
   const view=createRecordRegistryView(await response.json(),{allowPreview:true});
   getOwned=view.owned;categoryCount=view.categoryCount;
  }else{
   const [archive,guide,espn,sleeper,placements,placementReceipts,allEra]=await Promise.all(["careerRecords","seasonGuide","espnBrackets","sleeperBrackets","sleeperPlacements","placementReceipts","finalPlacements"].map(loadLeagueData));
   const identity=await loadManagerIdentity();
   const postseason={espn,sleeper,placements,placementReceipts,allEra,identity};
   getOwned=manager=>findOwnedRecords(archive,guide,manager,postseason);
  }
  const draw=()=>{
   const manager=picker.value;
   const owned=getOwned(manager);
   root.replaceChildren();
   const heading=document.createElement('h2');heading.textContent='Records '+manager+' owns · '+owned.length;root.append(heading);
   const intro=document.createElement('p');intro.className='muted';intro.textContent=(preview?'Development preview — not published. ':'')+'First place in '+categoryCount+' '+(preview?'proposed':'verified')+' categories. Shared records are labeled; personal bests appear below.';root.append(intro);
   if(!owned.length){
    const message=document.createElement('p');message.className='note';
    message.textContent='No league-leading record in these '+categoryCount+' categories yet. See personal records below for this manager’s biggest performances.';
    root.append(message);return;
   }
   const list=document.createElement('div');list.className='owned-record-grid';
   for(const r of owned){
    const card=document.createElement('article');card.className='owned-record';
    const label=document.createElement('h3');label.textContent=r.label;
    const value=document.createElement('strong');value.textContent=String(r.value)+(r.unit==='pts'?' pts':r.unit==='%'?'%':' '+r.unit);
    const context=document.createElement('p');context.textContent=r.context;
    const scope=document.createElement('small');scope.textContent=(r.shared?'Shared league record · ':'League record · ')+r.scope;
    card.append(label,value,context,scope);if(!preview)mountRecordShare(card,manager,r);list.append(card);
   }
   root.append(list);
  };
  picker.addEventListener('change',draw);
  if(picker.options.length)draw();
  else{
   // The historical selector populates from a separate async fetch.
   // Do not render an empty state before its options and default selection exist.
   const observer=new MutationObserver(()=>{
    if(!picker.options.length)return;
    observer.disconnect();
    draw();
   });
   observer.observe(picker,{childList:true});
  }
 }catch(e){
  root.textContent='League record ownership is temporarily unavailable; personal records remain below.';
  console.error('Record ownership unavailable',e);
 }
}
if(typeof document!=='undefined')mountRecordOwnership();
