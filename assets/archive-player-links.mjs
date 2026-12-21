import {loadLeagueData} from './league-data.mjs';
// Older display tables contain names only. Never choose between ambiguous identities.
const clean=name=>name.toLowerCase().replace(/\s+(jr\.?|sr\.?|ii|iii|iv)$/i,'').replace(/[^a-z0-9]/g,'');
export function archiveLinks(index){
 const ids=new Map();
 for(const p of index.players.values()){
  const key=clean(p.name);
  if(!ids.has(key))ids.set(key,[]);
  ids.get(key).push(p);
 }
 return (name,pos)=>{
  const matches=(ids.get(clean(name))??[]).filter(p=>!pos||p.position===pos);
  return matches.length===1?matches[0].playerId:null;
 };
}
export async function linkTable(root){
 const lookup=archiveLinks(await loadLeagueData('playerPostseason'));
 function apply(){
  for(const cell of root.querySelectorAll('td.player,td[data-label="Player"]')){
   if(cell.querySelector('a'))continue;
   const name=cell.textContent.trim(),pos=cell.closest('table.draft-table')?cell.nextElementSibling?.textContent.trim():null;
   const id=lookup(name,pos);
   if(!id)continue;
   const a=document.createElement('a');a.href=new URL('../labs/player-directory-preview.html?player='+encodeURIComponent(id),import.meta.url);
   a.textContent=name;a.style.textUnderlineOffset='3px';cell.replaceChildren(a);
  }
 }
 apply();
 if(root.id==='rows')new MutationObserver(apply).observe(root,{childList:true});
}
