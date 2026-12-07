import {loadLeagueData} from './league-data.mjs';
import {recordCategoryLabels} from './manager-record-ownership.mjs';
import {buildWeeklySpecialistCollections} from './weekly-specialist-records.mjs';
import {buildUnifiedOwnershipPreview} from './combined-record-ownership.mjs';
import {classifyOwnership,ownershipLeaderboard} from './record-ownership-classification.mjs';
let pending;
export function loadUnifiedOwnership(){
 if(!pending)pending=Promise.all(['expandedRecords','certifiedMatchupRecords','legendaryRecords','postseasonRecords','matchups','scheduleLuck','championshipTradeAwards','tradeRevenge','careerRecords','seasonGuide','currentRosters'].map(key=>loadLeagueData(key))).then(([archive,certified,legendary,postseason,ledger,fortune,trade,revenge,career,guide,rosters])=>classifyOwnership(buildUnifiedOwnershipPreview({archive,certified,legendary,postseason,establishedLabels:recordCategoryLabels,weekly:buildWeeklySpecialistCollections(ledger),fortune,trade,revenge,names:career.managers.map(m=>m.manager),guide,currentMembers:rosters.teams.map(t=>t.manager)}))).catch(error=>{pending=undefined;throw error});
 return pending;
}
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const modes={overall:'Overall',positive:'Hall of Fame',infamous:'Hall of Shame',neutral:'Historical',exclusive:'Exclusive'};
export async function mountUnifiedOwnership(root){
 if(!root)return;
 try{
 const data=await loadUnifiedOwnership();
 const status=make('p',data.categoryCount+' reconciled categories · through '+data.coverage.year+' Week '+data.coverage.throughWeek+' · preview, historical holder audit pending','muted');
 const nav=make('div',undefined,'record-family-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label','Ownership leaderboard view');
 const output=make('div',undefined,'ownership-board');output.setAttribute('aria-live','polite');
 let mode='overall',expanded=false;
 const buttons=Object.entries(modes).map(([key,label])=>{const button=make('button',label);button.type='button';button.addEventListener('click',()=>{mode=key;render()});nav.append(button);return [key,button]});
 const more=make('button','View all managers','ownership-more');more.type='button';more.addEventListener('click',()=>{expanded=!expanded;render();more.focus()});
 function render(){
 for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===mode));
 const board=ownershipLeaderboard(data,mode),leader=board[0],max=leader?.score||1;
 output.replaceChildren();
 const lead=make('div',undefined,'ownership-lead');lead.append(make('small',modes[mode]+' leader'),make('strong',leader.manager),make('b',String(leader.score)));output.append(lead);
 for(const row of board.slice(0,expanded?board.length:6)){
 const details=make('details',undefined,'ownership-row'),summary=make('summary');
 const identity=make('span',row.rank+'. '+row.manager,'ownership-name'),value=make('strong',String(row.score),'ownership-score'),track=make('span',undefined,'ownership-track'),fill=make('span');
 fill.style.width=(row.score/max*100)+'%';track.append(fill);track.setAttribute('aria-hidden','true');summary.append(identity,value,track);
 const records=row.records.filter(r=>mode==='overall'||(mode==='exclusive'?!r.shared:r.classification===mode));
 const list=make('ul',undefined,'ownership-records');
 for(const record of [...records].sort((a,b)=>a.title.localeCompare(b.title)))list.append(make('li',record.title+(record.shared?' · shared':'')));
 details.append(summary,make('p',row.sole+' exclusive · '+row.shared+' shared overall','muted'),records.length?list:make('p','No records in this view.','muted'));output.append(details);
 }
 more.textContent=expanded?'Show top six':'View all '+board.length+' managers';more.setAttribute('aria-expanded',String(expanded));
 }
 root.replaceChildren(status,nav,output,more);render();
 }catch(error){console.error('Unified ownership preview unavailable',error);root.replaceChildren(make('p','Combined ownership preview unavailable. Existing verified record collections remain accessible.','scope'))}
}
if(typeof document!=='undefined')mountUnifiedOwnership(document.getElementById('unified-ownership-preview'));
