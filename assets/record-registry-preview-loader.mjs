// Explicit development preview shared by the manager and global record pages.
import {createRecordRegistryView} from './record-registry-view.mjs';
export const previewEnabled=()=>new URLSearchParams(location.search).get('recordRegistryPreview')==='1';
let pending;
export function loadRecordRegistryPreview(){
 return pending??=fetch(new URL('../data-integrity/record-registry-preview.generated.json',import.meta.url),{cache:'no-store'}).then(r=>{
  if(!r.ok)throw Error('Record registry preview unavailable; generate it in this checkout first');
  return r.json();
 }).then(registry=>({registry,view:createRecordRegistryView(registry,{allowPreview:true})})).catch(e=>{pending=undefined;throw e});
}
export function previewManagerHref(name){
 return '../managers/record-books.html?manager='+encodeURIComponent(name)+'&recordRegistryPreview=1#owned-records';
}
