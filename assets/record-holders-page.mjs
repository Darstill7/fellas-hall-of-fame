import {loadLeagueData,loadManagerIdentity} from './league-data.mjs';
import {findOwnedRecords,recordCategoryLabels,nextRecordChallenger} from './manager-record-ownership.mjs';
let active=new Set(),currentManagers=[],currentSeason;
const categories=recordCategoryLabels;
const catalogGroups=['All','Single-game','Career','Season','Rivalries','Final standings'];
let identity;
// Preserve explicit historical labels not present in the registry; never infer provider ownership.
const displayName=name=>identity.label(name)??name;
const formatExpanded=(record,unit)=>{const val=Number(record.value);const formatted=Number.isFinite(val)?new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(val):String(record.value);return unit==='%'?formatted+'%':unit==='score / 100'?formatted+'/100':formatted+(unit?' '+unit:'')};
const toLabel=record=>{const n=Number(record.value);const value=Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):String(record.value);return value+(record.unit==='pts'?' pts':record.unit==='%'?'%':' '+record.unit)};
const target=name=>'../managers/record-books.html?manager='+encodeURIComponent(name)+'#owned-records';
const tag=(name,value,cls)=>{const e=document.createElement(name);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e};

let collectionWinners=[],managerRows=[],expandedData=null,fortuneRecord=null,scheduleLuckRows=[],championshipTradeRecord=null,tradeRevenge=null;
function renderManagerFinder(){
 // Read the source snapshot as well as event updates; either module may load first.
 if(Array.isArray(document.__fellasVerifiedRecordOwners))collectionWinners=document.__fellasVerifiedRecordOwners;
 const root=document.getElementById('manager-record-finder');
 if(!root||!managerRows.length||!expandedData)return;
 const requested=new URLSearchParams(location.search).get('manager');
 const names=new Set(managerRows.map(r=>r.name));
 const selected=names.has(requested)?requested:currentManagers.find(n=>names.has(n))??managerRows[0].name;
 const chooser=document.getElementById('record-manager-choices');
 const selectedLabel=document.getElementById('record-manager-selected');
 const results=document.getElementById('record-manager-results');
 chooser.replaceChildren();
 for(const name of currentManagers){
  if(!names.has(name))continue;
  const button=tag('button',name,'record-manager-choice');
  button.type='button';button.setAttribute('aria-pressed',String(name===selected));
  button.addEventListener('click',()=>chooseManager(name));
  chooser.append(button);
 }
 const former=document.getElementById('record-former-manager');
 former.replaceChildren();
 const placeholder=tag('option','Former managers');placeholder.value='';former.append(placeholder);
 for(const name of [...names].filter(n=>!active.has(n)).sort()){
  const opt=tag('option',name);opt.value=name;former.append(opt);
 }
 former.value=active.has(selected)?'':selected;
 former.onchange=()=>{if(former.value)chooseManager(former.value)};
 const row=managerRows.find(r=>r.name===selected);
 if(!row)return;
 const expanded=expandedData.categories.flatMap(c=>{
  const winners=c.leaders.filter(r=>r.rank===1&&displayName(r.manager)===selected);
  return winners.length?[{label:c.label,group:c.group,value:formatExpanded(winners[0],c.unit),href:'expanded-records.html?group='+encodeURIComponent(c.group)+'&category='+encodeURIComponent(c.key)+'&manager='+encodeURIComponent(winners[0].manager)}]:[];
 });
 const legacy=row.records.map(r=>({label:r.label,group:'Established records',value:toLabel(r),href:target(selected)}));
 const collection=collectionWinners.filter(r=>r.manager===selected).map(r=>({label:r.label,group:r.family,value:r.value+(r.year?' · '+r.year:''),href:'#'+r.anchor}));
  if(fortuneRecord&&displayName(fortuneRecord.manager)===selected)collection.push({label:'Most favorable career schedule draw · Schedule Luck',group:'Career',value:'+'+fortuneRecord.winSurplus.toFixed(2)+' wins',href:'#schedule-luck-record'});
  if(championshipTradeRecord&&selected===championshipTradeRecord.holder)collection.push({label:'Most championship-run starter points from one trade · 2020–2025',group:'Postseason',value:championshipTradeRecord.value.toFixed(2)+' points · '+championshipTradeRecord.year,href:'#championship-trade-record'});
  if(tradeRevenge?.recordA?.holder===selected)collection.push({label:'Former players scoring against their original manager · 2020–2025',group:'Postseason',value:tradeRevenge.recordA.points.toFixed(2)+' points · '+tradeRevenge.recordA.year,href:'#playoff-trade-revenge-records'});
  if(tradeRevenge?.recordB?.holder===selected)collection.push({label:'Former-player playoff points from one direct trade · 2020–2025',group:'Postseason',value:tradeRevenge.recordB.points.toFixed(2)+' points · '+tradeRevenge.recordB.year,href:'#playoff-trade-revenge-records'});
 // A concept can appear in multiple historical catalogs; display a warning instead of adding counts.
 const sections=[['Expanded league records',expanded],['Established records',legacy],['Specialty historical collections',collection]];
 const count=collection.length+expanded.length+legacy.length;
 selectedLabel.textContent=selected+' · '+count+' first-place category entries';
 results.replaceChildren();
 const warning=tag('p','These are first-place category entries, not '+count+' necessarily distinct records. Overlapping concepts across collections are retained for transparency. Ties share first place. Current-season ('+currentSeason+') watchlists are excluded.','muted');
 results.append(warning);
 const luck=scheduleLuckRows.find(r=>displayName(r.manager)===selected);
 for(const [heading,items] of sections){
  const section=tag('section',undefined,'record-finder-section');
  const h=tag('h3',heading+' · '+items.length);section.append(h);
  if(!items.length)section.append(tag('p','No current first-place record in this collection.','muted'));
  else{
   const grid=tag('div',undefined,'record-finder-results');
   for(const item of items){
    const a=tag('a',undefined,'record-finder-result');a.href=item.href;
    a.append(tag('span',item.label,'record-finder-record'),tag('strong',item.value,'record-finder-value'));
    grid.append(a);
   }
   section.append(grid);
  }
  results.append(section);
 }
 if(luck){
  const metric=tag('details',undefined,'record-finder-section');
  const title=tag('summary','Advanced metric · Career Schedule Luck');
  const signed=(x,d=2)=>(x>0?'+':'')+x.toFixed(d);
  const value=tag('strong',signed(luck.winSurplus)+' wins above expectation');
  const explanation=tag('p',luck.actualWinCredits+' actual win credits vs '+luck.expectedWins.toFixed(2)+' expected across '+luck.seasons+' completed seasons ('+luck.pairedWeeks+' paired weeks). Per-week differential: '+signed(luck.surplusPerWeek,4)+'. This describes schedule fortune, not a championship or a league record.','muted');
  const source=tag('a','Compare every manager →');source.href='#schedule-luck-leaderboard';
  metric.append(title,value,explanation,source);
  results.append(metric);
 }
 const more=tag('a','See '+selected+'’s full personal record book →','record-finder-more');
 more.href=target(selected);results.append(more);
}
// Compare canonical expanded-category *ownership* only. The 16 legacy and
// specialty catalogs overlap with these records and must not be summed here.
function renderManagerComparison(){
 if(!expandedData||!managerRows.length)return;
 const left=document.getElementById('record-compare-left');
 const right=document.getElementById('record-compare-right');
 const results=document.getElementById('record-compare-results');
 if(!left||!right||!results)return;
 const names=[...new Set(managerRows.map(row=>row.name))];
 const requested=new URLSearchParams(location.search).get('manager');
 const first=names.includes(left.value)?left.value:names.includes(requested)?requested:currentManagers.find(n=>names.includes(n))??names[0];
 const second=names.includes(right.value)&&right.value!==first?right.value:
  (currentManagers.find(n=>n!==first&&names.includes(n))??names.find(n=>n!==first));
 const populate=(select,chosen)=>{
  select.replaceChildren();
  for(const name of names){const option=tag('option',name);option.value=name;select.append(option)}
  select.value=chosen;
 };
 populate(left,first);populate(right,second);
 const recordMap=name=>expandedData.categories.filter(c=>
  c.leaders.some(record=>record.rank===1&&displayName(record.manager)===name));
 const draw=()=>{
  results.replaceChildren();
  if(!left.value||!right.value||left.value===right.value){
   results.append(tag('p','Choose two different managers to compare verified record ownership.','muted'));return;
  }
  const a=recordMap(left.value),b=recordMap(right.value);
  const keysA=new Set(a.map(c=>c.key)),keysB=new Set(b.map(c=>c.key));
  const shared=a.filter(c=>keysB.has(c.key));
  const firstOnly=a.filter(c=>!keysB.has(c.key));
  const secondOnly=b.filter(c=>!keysA.has(c.key));
  const scoreboard=tag('div',undefined,'record-compare-scoreboard');
  for(const [value,label] of [[a.length,left.value+' leads'],[shared.length,'Shared first-place categories'],[b.length,right.value+' leads']]){
   const stat=tag('div',undefined,'record-compare-stat');
   stat.append(tag('strong',String(value)),tag('span',label));
   scoreboard.append(stat);
  }
  results.append(scoreboard);
  const board=tag('div',undefined,'record-compare-evidence');
  const groups=[[left.value+' only',firstOnly],['Shared leads',shared],[right.value+' only',secondOnly]];
  for(const [label,categoriesOwned] of groups){
   const section=tag('div');
   section.append(tag('h3',label+' · '+categoriesOwned.length));
   if(!categoriesOwned.length)section.append(tag('p','No categories in this group.'));
   for(const category of categoriesOwned){
    const link=tag('a',category.label+' →');
    link.href='expanded-records.html?group='+encodeURIComponent(category.group)+
     '&category='+encodeURIComponent(category.key);
    section.append(link);
   }
   board.append(section);
  }
  results.append(board);
 };
 left.onchange=draw;right.onchange=draw;draw();
}
function chooseManager(name){
 const url=new URL(location.href);url.searchParams.set('manager',name);
 history.replaceState(null,'',url);
 renderManagerFinder();
 const summary=document.getElementById('record-manager-selected');
 if(summary)summary.focus({preventScroll:true});
}
document.addEventListener('fellas:verified-record-owners',event=>{
 collectionWinners=Array.isArray(event.detail?.records)?event.detail.records:[];
 renderManagerFinder();
});

const detail=(name,label)=>{const a=tag('a',label);a.href=target(name);return a};
async function start(){
 const list=document.getElementById('record-leaders'),other=document.getElementById('record-other'),otherDisclosure=document.getElementById('leader-other'),categoryHost=document.getElementById('record-categories');
 const expandedHost=document.getElementById('expanded-record-categories'),familyNav=document.getElementById('record-family-nav'),summary=document.getElementById('record-count-summary');
 try{
  const [archive,guide,espn,sleeper,placements,placementReceipts,allEra,expanded,rosters,home,managerIdentity]=await Promise.all([
   loadLeagueData('careerRecords'),
   loadLeagueData('seasonGuide'),
   loadLeagueData('espnBrackets'),
   loadLeagueData('sleeperBrackets'),
   loadLeagueData('sleeperPlacements'),
   loadLeagueData('placementReceipts'),
   loadLeagueData('finalPlacements'),
   loadLeagueData('expandedRecords'),
   loadLeagueData('currentRosters'),
   loadLeagueData('homeProjection'),
   loadManagerIdentity()
  ]);
  if(expanded.version!==1||expanded.categoryCount!==44||expanded.categories?.length!==44||categories.length!==16)throw Error('Expanded and legacy record catalog mismatch');
  if(rosters.schemaVersion!==1||home.schemaVersion!==1||!Number.isInteger(home.year)||rosters.season!==home.year||!Array.isArray(rosters.teams)||!rosters.teams.length||!Number.isFinite(Date.parse(rosters.collectedAt)))throw Error('Invalid membership snapshot');
  identity=managerIdentity;
  const members=rosters.teams.map(t=>identity.label(t.manager));
  if(members.some(n=>typeof n!=='string'||!n.trim())||new Set(members).size!==members.length||new Set(rosters.teams.map(t=>t.rosterId)).size!==members.length||rosters.teams.some(t=>!Number.isInteger(t.rosterId)))throw Error('Invalid roster membership');
  currentManagers=members;active=new Set(members);currentSeason=home.year;
  const leadersByManager=new Map();
  for(const category of expanded.categories){
   if(!category.key||!category.label||!Array.isArray(category.leaders)||!category.leaders.length)throw Error('Incomplete expanded category: '+category.key);
   const names=new Set(category.leaders.filter(r=>r.rank===1).map(r=>displayName(r.manager)));
   for(const name of names){const records=leadersByManager.get(name)||[];records.push({key:category.key,label:category.label,group:category.group});leadersByManager.set(name,records)}
  }
  const postseason={espn,sleeper,placements,placementReceipts,allEra,identity};
  if(!Array.isArray(archive.managers)||archive.managers.length<10||!archive.asOf)throw Error('Unexpected record archive');
  const rows=archive.managers.map(m=>({name:m.manager,records:findOwnedRecords(archive,guide,m.manager,postseason),expandedRecords:leadersByManager.get(displayName(m.manager))||[]}))
   .sort((a,b)=>b.expandedRecords.length-a.expandedRecords.length||b.records.length-a.records.length||a.name.localeCompare(b.name));
  for(const [name,records] of leadersByManager)if(!rows.some(row=>displayName(row.name)===name))rows.push({name,records:[],expandedRecords:records});
  rows.sort((a,b)=>b.expandedRecords.length-a.expandedRecords.length||b.records.length-a.records.length||a.name.localeCompare(b.name));
  if(currentManagers.some(n=>!rows.some(r=>r.name===n)))throw Error('Membership not reconciled with record archive');
  managerRows=rows;expandedData=expanded;renderManagerFinder();renderManagerComparison();
  loadLeagueData('scheduleLuck').then(data=>{const ranks=data.careerScheduleSurplusNormalized||[];scheduleLuckRows=ranks;const leader=ranks[0];if(leader&&leader.winSurplus>0)fortuneRecord=leader;renderManagerFinder()}).catch(()=>{fortuneRecord=null});
  loadLeagueData('championshipTradeAwards').then(data=>{const record=data.officialScopedRecord;if(data.schema==='fellas-championship-trade-awards-2020-2025-v1'&&data.status==='scoped_verifiable_awards_no_counterfactual_winners'&&typeof record?.holder==='string'&&record.holder.trim()&&Number.isFinite(record.value)&&Number.isInteger(record.year)&&typeof record.tradeId==='string'&&typeof record.scope==='string'){championshipTradeRecord=record;renderManagerFinder()}}).catch(()=>{championshipTradeRecord=null});
  loadLeagueData('tradeRevenge').then(data=>{if(data.schema==='fellas-playoff-trade-revenge-2020-2025-v1'&&data.status==='verified_matched_opponent_and_acquired_starter_scores_scoped'&&[data.recordA,data.recordB].every(record=>typeof record?.holder==='string'&&record.holder.trim()&&Number.isFinite(record.points)&&Number.isInteger(record.year))&&Array.isArray(data.recordA.tradeIds)&&data.recordA.tradeIds.length>0&&typeof data.recordB.tradeId==='string'){tradeRevenge=data;renderManagerFinder()}}).catch(()=>{tradeRevenge=null});
  summary.textContent=expanded.categoryCount+' expanded categories + '+categories.length+' established categories · Tied first-place managers share credit · Some record concepts overlap.';
  list.replaceChildren();
  other.replaceChildren();
  const remaining=rows.filter(row=>!row.records.length&&!row.expandedRecords.length);
  otherDisclosure.hidden=remaining.length===0;
  for(const row of rows){
   const a=tag('a',undefined,'leader-card');a.href=target(row.name);
   const heading=tag('h3',row.name+(active.has(row.name)?'':' · Former manager'));
   const count=tag('span',row.expandedRecords.length+' expanded '+(row.expandedRecords.length===1?'record':'records'),'count');
   const breakdown=tag('span',row.records.length+' established-category leads · First-place records only','leader-count-breakdown');
   const preview=tag('small',row.expandedRecords.length?row.expandedRecords.slice(0,3).map(r=>r.label).join(' · '):row.records.length?row.records.slice(0,2).map(r=>r.label).join(' · '):'No current first-place category lead');
   const link=tag('span','Explore this manager’s records →','cta');
   a.append(heading,count,breakdown,preview,link);(row.records.length||row.expandedRecords.length?list:other).append(a);
  }
  // Filter the existing verified 44-category catalog; never compute or invent
  // records from search text. The family and keyword filters combine.
  const queryInput=document.getElementById('record-category-query');
  const resultCount=document.getElementById('record-category-results-count');
  if(!queryInput||!resultCount)throw Error('Record category search controls unavailable');
  let selectedFamily='All';
  const searchableCategory=c=>{
   const winners=c.leaders.filter(r=>r.rank===1);
   return [c.label,c.group,c.qualifier||'',c.key,
     ...winners.flatMap(r=>[displayName(r.manager),r.year||'',r.week?'Week '+r.week:'',
       r.evidence?.opponent||''])].join(' ').toLocaleLowerCase('en-US');
  };
  const drawExpanded=()=>{
   const normalized=queryInput.value.trim().replace(/\s+/g,' ').toLocaleLowerCase('en-US');
   const parts=normalized?normalized.split(' '):[];
   expandedHost.replaceChildren();
   const filtered=expanded.categories.filter(c=>
     (selectedFamily==='All'||c.group===selectedFamily)&&
     parts.every(part=>searchableCategory(c).includes(part)));
   resultCount.textContent='Showing '+filtered.length+' of '+expanded.categories.length+
     ' verified categories'+(selectedFamily==='All'?'':' in '+selectedFamily)+
     (normalized?' for “'+queryInput.value.trim()+'”':'')+'.';
   if(!filtered.length){
    const empty=tag('div',undefined,'record-category-empty');
    empty.append(tag('p','No verified record category matches these filters. Try another manager, season or keyword.'));
    const clear=tag('button','Clear search and filters','record-category-clear');
    clear.type='button';
    clear.addEventListener('click',()=>{
     queryInput.value='';selectedFamily='All';
     for(const button of familyNav.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.dataset.family==='All'));
     drawExpanded();queryInput.focus();
    });
    empty.append(clear);expandedHost.append(empty);return;
   }
   for(const category of filtered){
    const winners=category.leaders.filter(r=>r.rank===1);
    const card=tag('article',undefined,'category-card');
    card.append(tag('h3',category.label));
    if(!winners.length){card.append(tag('p','No verified leader','empty'));expandedHost.append(card);continue}
    card.append(tag('div',formatExpanded(winners[0],category.unit),'category-meta'));
    const owners=tag('div',undefined,'category-owners');
    for(const name of new Set(winners.map(r=>displayName(r.manager))))owners.append(detail(displayName(name),displayName(name)));
    card.append(owners);
    const receipt=winners[0];const evidence=receipt.evidence||{};
    const context=[receipt.year?String(receipt.year):'',receipt.week?'Week '+receipt.week:'',evidence.opponent?'vs '+evidence.opponent:''].filter(Boolean).join(' · ');
    card.append(tag('small',category.group+(context?' · '+context:'')+(category.qualifier?' · '+category.qualifier:''),'record-source'));
    const exact=tag('a','View full ranked evidence →');exact.href='expanded-records.html?group='+encodeURIComponent(category.group)+'&category='+encodeURIComponent(category.key);exact.className='cta';exact.style.display='inline-flex';exact.style.minHeight='44px';exact.style.alignItems='center';exact.style.marginTop='8px';card.append(exact);
    expandedHost.append(card);
   }
  };
  familyNav.replaceChildren();
  for(const group of catalogGroups){
   const button=tag('button',group+(group==='All'?' ('+expanded.categoryCount+')':' ('+expanded.categories.filter(c=>c.group===group).length+')'));
   button.type='button';button.dataset.family=group;button.setAttribute('aria-pressed',group==='All'?'true':'false');
   button.addEventListener('click',()=>{selectedFamily=group;
    for(const b of familyNav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
    drawExpanded();
   });
   familyNav.append(button);
  }
  queryInput.addEventListener('input',drawExpanded);
  drawExpanded();
  categoryHost.replaceChildren();
  for(const label of categories){
   const categoryHolders=rows.flatMap(r=>r.records.filter(record=>record.label===label).map(record=>({name:r.name,record})));
   const card=tag('article',undefined,'category-card');
   card.append(tag('h3',label));
   if(!categoryHolders.length){card.append(tag('p','No verified record holder available','empty'));categoryHost.append(card);continue}
   const value=tag('div',toLabel(categoryHolders[0].record),'category-meta');
   const names=tag('div',undefined,'category-owners');
   for(const holder of categoryHolders)names.append(detail(holder.name,holder.name));
   const context=tag('small',categoryHolders[0].record.context+' · '+categoryHolders[0].record.scope);
   card.append(value,names,context);
   const challenger=nextRecordChallenger(archive,guide,label,postseason);
   if(challenger){
    const disclosure=tag('details',undefined,'record-context');
    const summary=tag('summary','How close is the next manager?');
    const explanation=tag('p',
      'Next-best different manager: '+challenger.manager+' · '+toLabel(challenger)+
      ' · '+challenger.context+'. Gap to the record: '+(Number.isFinite(Number(challenger.gap))?Number(challenger.gap).toLocaleString('en-US',{maximumFractionDigits:2}):String(challenger.gap))+
      (challenger.unit==='%'?' percentage points':challenger.unit==='pts'?' points':' '+challenger.unit)+'.');
    disclosure.append(summary,explanation);card.append(disclosure);
   }
   categoryHost.append(card);
  }
 }catch(error){
  list.replaceChildren(tag('p','Record holders are temporarily unavailable. Try the personal record books below.','scope'));
  categoryHost.replaceChildren();
  expandedHost.replaceChildren(tag('p','Expanded records are temporarily unavailable. Try the full expanded Record Book.','scope'));
  const link=tag('a','Open expanded Record Book →');link.href='expanded-records.html';expandedHost.append(link);
  summary.textContent='Record categories temporarily unavailable.';
  const finder=document.getElementById('record-manager-results');
  if(finder){finder.replaceChildren(tag('p','The combined manager finder is temporarily unavailable. The individual record books remain accessible.','scope'));const link=tag('a','Open manager record books →');link.href='../managers/record-books.html';finder.append(link)}
  const selectedLabel=document.getElementById('record-manager-selected');if(selectedLabel)selectedLabel.textContent='Manager record finder unavailable';
  console.error('Record holder leaderboard unavailable',error);
 }
}
if(new URLSearchParams(location.search).get('recordRegistryPreview')==='1'){
 import('./record-holders-preview.mjs').then(m=>m.mountRecordHoldersPreview()).catch(error=>{document.getElementById('record-count-summary').textContent='Record registry preview unavailable.';console.error(error)});
}else start();
