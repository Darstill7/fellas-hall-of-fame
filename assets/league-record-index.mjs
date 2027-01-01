const families={archive:'Classic',recovered:'Matchups',legendary:'Legends',postseason:'Postseason',established:'Established',specialist:'Schedule & trades','weekly-specialist':'Weekly'};
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function indexRecords(data,archive){
 const originals=new Map(archive.categories.map(c=>[c.key,c]));
 return data.categories.map(c=>{
  const a=originals.get(c.id);
  const href=a?'expanded-records.html?'+new URLSearchParams({group:a.group,category:c.id}):
   c.source==='recovered'?'records.html?certifiedRecord='+encodeURIComponent(c.id)+'#certified-matchup-discovery':
   'record-holders.html?record='+encodeURIComponent(c.id)+'#selected-official-record';
  return {...c,key:c.id,label:c.title,href,family:families[c.source],terms:clean([c.id,c.title,...c.holders,families[c.source],c.scope,a?.description,a?.group].join(' '))};
 });
}
export function filterRecords(rows,query,manager='',family=''){
 const terms=clean(query).split(' ');
 return rows.filter(r=>(!manager||r.holders.includes(manager))&&(!family||r.source===family)&&terms.every(t=>r.terms.includes(t)));
}
export function showIndex(root,rows){
 const select=root.querySelector('[data-holder]'),family=root.querySelector('[data-family]'),input=root.querySelector('input');
 const more=root.querySelector('[data-more]'),list=root.querySelector('[data-results]'),status=root.querySelector('[role=status]');
 for(const n of [...new Set(rows.flatMap(c=>c.holders))].sort())select.add(new Option(n,n));
 for(const [k,v] of Object.entries(families))family.add(new Option(v,k));
 const initial=new URLSearchParams(location.search).get('holder');
 if(initial&&rows.some(c=>c.holders.includes(initial)))select.value=initial;
 let limit=5;
 function draw(){
  const matches=filterRecords(rows,input.value,select.value,family.value);
  status.textContent=matches.length+' of '+rows.length+' league records'+(matches.length?'':' · Try another name or clear filters');
  list.replaceChildren();
  for(const c of matches.slice(0,limit)){
   const link=document.createElement('a'),title=document.createElement('strong'),detail=document.createElement('span');
   link.href=c.href;title.textContent=c.title;detail.textContent=c.holders.join(' · ')+'  /  '+c.family;
   link.append(title,detail);list.append(link);
  }
  more.hidden=matches.length<=limit;
  more.textContent='Show '+Math.min(10,Math.max(0,matches.length-limit))+' more';
 }
 root.oninput=()=>{limit=5;draw()};
 root.querySelector('[data-reset]').onclick=()=>{input.value=select.value=family.value='';limit=5;draw();input.focus()};
 more.onclick=()=>{const next=limit;limit+=10;draw();list.children[next]?.focus()};
 draw();
}
