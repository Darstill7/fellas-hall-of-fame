(()=>{'use strict';
const scriptURL=document.currentScript.src;const loadLeagueData=key=>import(new URL('league-data.mjs',scriptURL).href).then(m=>m.loadLeagueData(key));const targets=[...document.querySelectorAll('[data-canonical-manager-record]')];
if(!targets.length)return;
const legacy=location.pathname.match(/\/managers\/([a-z]+)\.html$/);
const kicker=document.querySelector('.page-kicker');
if(legacy&&kicker){
 const link=document.createElement('a');
 link.href='./'+legacy[1]+'/';
 link.textContent='Open current profile ›';
 kicker.replaceChildren(document.createTextNode('Franchise archive · Dated notes below '),link);
 loadLeagueData('ownerHub').then(hub=>{
  const row=hub.rows.find(r=>r.manager===targets[0].dataset.canonicalManagerRecord);
  if(row)kicker.firstChild.textContent='Franchise archive · '+hub.season+' W'+hub.throughWeek+' · '+row.record+' ';
 }).catch(()=>{ /* The archive and profile link remain available. */ });
}
Promise.all([loadLeagueData('careerCore'),import(new URL('league-data.mjs',scriptURL).href).then(m=>m.loadManagerIdentity())])
.then(([data,identity])=>{
 for(const node of targets){
  const id=identity.label(node.dataset.canonicalManagerRecord);
  const m=data.managers[id];
  if(!m){node.dataset.canonicalUpdated='missing';continue}
  node.textContent=m.w+'–'+m.l+(m.t?'–'+m.t:'');
  node.dataset.canonicalUpdated='yes';
  const years=Object.keys(m.annual).map(Number).sort((a,b)=>a-b);
  const range=years.length?years[0]+'–'+years[years.length-1]:'Archived';
  const pct=m.games?((m.w+0.5*m.t)/m.games*100).toFixed(1):'0.0';
  if(node.classList.contains('metric')){
   const parent=node.closest('.callout');
   if(parent){
    const b=parent.querySelector('b');if(b)b.textContent=pct+'% career win rate';
    const label=parent.querySelector('.label');if(label)label.textContent='ALL-TIME REGULAR SEASON · '+range;
    const note=parent.querySelector('.muted');if(note)note.textContent=m.games+' archived regular-season games · ESPN + Sleeper';
   }
  }
  node.title=range+' regular season, '+m.games+' archived games · ESPN + Sleeper';
  for(const countNode of document.querySelectorAll('[data-canonical-manager-games="'+node.dataset.canonicalManagerRecord+'"]')){
   countNode.textContent=String(m.games);
   countNode.dataset.canonicalUpdated='yes';
  }
 }
}).catch(()=>{for(const node of targets){node.textContent='Unavailable';node.dataset.canonicalUpdated='missing'}});
})();
