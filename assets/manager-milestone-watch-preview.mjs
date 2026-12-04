// Preview-only manager milestone panel; source values originate in the central builder.
const norm=n=>n==='Tom'?'Thommy':n;
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
export function selectMilestoneWatch(data,name,cutoff){
 const w=data?.milestoneWatch;
 if(data?.schema!=='fellas-unified-record-book-preview-v1'||data.status!=='research-only-not-published'||w?.schema!=='fellas-manager-milestone-watch-v1'||w.year!==cutoff?.year||w.week!==cutoff?.week||data.latest?.year!==w.year||data.latest?.week!==w.week)throw Error('Milestone cutoff mismatch');
 const matches=w.managers.filter(r=>r.manager===norm(name));if(matches.length!==1)throw Error('Manager milestone identity mismatch');
 return {...matches[0],year:w.year,week:w.week,remainingWeeks:w.remainingWeeks};
}
export function renderMilestoneWatch(host,row,{root='../../'}={}){
 const doc=host.ownerDocument,el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const header=el('div',null,'mw-header');header.append(el('h2','Upcoming Milestone Watch'),el('small','Through '+row.year+' W'+row.week));host.replaceChildren(header);
 for(const m of row.achieved){const p=el('p',fmt(m.target)+' '+m.unit+' reached in Week '+row.week,'mw-achieved');host.append(p)}
 const grid=el('div',null,'mw-grid');
 for(const m of row.upcoming){
  const card=el('article',null,'mw-card'),title=el('div',null,'mw-label');
  title.append(el('strong',m.label),el('span',fmt(m.remaining)+' '+m.unit+' away'));card.append(title);
  const meter=el('progress');meter.max=m.target;meter.value=Math.max(0,m.value);meter.setAttribute('aria-label',m.label+' progress');card.append(meter,el('small',fmt(m.value)+' / '+fmt(m.target)+' '+m.unit));grid.append(card);
 }
 host.append(grid);
 if(row.chase.length){
  const detail=el('details');detail.open=true;detail.append(el('summary','League records within reach'));
  for(const c of row.chase){const a=el('div',null,'mw-chase');a.append(el('strong',c.label),el('p',c.toTie===0?'Currently at the record · '+fmt(c.toBreak)+' '+c.unit+' to extend':fmt(c.toTie)+' '+c.unit+' to tie · '+fmt(c.toBreak)+' to surpass'),el('small','Current benchmark: '+fmt(c.record)+' '+c.unit+' · '+c.holders.join(', ')+(c.canBreakThisSeason===false?' · Cannot surpass this regular season':'')));detail.append(a)}
  host.append(detail,el('p','Other managers may extend the benchmark. Gaps are not predictions.','mw-note'));
 }
 const link=el('a','Explore full record portfolio →','mw-link');link.href=root+'analytics/unified-record-book-preview.html?owner='+encodeURIComponent(row.manager);host.append(link,el('small','Research preview · Regular-season records','mw-note'));
}
export async function mountMilestoneWatch({name,host,root='../../',loadCareer}){
 if(!host||host.querySelector('[data-manager-milestone-watch]'))return;
 const panel=host.ownerDocument.createElement('section');panel.className='manager-milestone-watch';panel.dataset.managerMilestoneWatch=norm(name);panel.hidden=true;host.append(panel);
 try{
  const [core,response]=await Promise.all([loadCareer(),fetch(new URL(root+'data-integrity/unified-record-book-preview-v1.json',location.href),{cache:'no-store'})]);
  if(!response.ok)throw Error('Milestone projection unavailable');
  const data=await response.json();const row=selectMilestoneWatch(data,name,core.completedThrough);
  renderMilestoneWatch(panel,row,{root});panel.hidden=false;
 }catch(error){panel.remove();console.warn('Milestone preview unavailable',error)}
}
