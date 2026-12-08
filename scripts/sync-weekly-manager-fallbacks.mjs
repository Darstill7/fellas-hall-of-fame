// Refresh only canonical career WLT fallbacks; preserve editorial and title data.
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const careers=JSON.parse(read('data/career_core_generated.json')).managers;
const ledger=JSON.parse(read('data/unified_record_book_2016_2026.json'));
const week=Math.max(...ledger.games.filter(g=>g.year===2026&&g.stage==='regular').map(g=>g.week));
const slugs={stilly:'Stilly',stew:'Stew',tom:'Thommy',stover:'Stover',birch:'Birch',tony:'Tony',mitch:'Mitch',kuhl:'Kuhl',jmid:'JMid',scott:'Scott'};
const canonical=id=>{const m=careers[id==='Tom'?'Thommy':id];if(!m)throw Error('Unknown manager '+id);return m};
const record=id=>{const {w,l,t}=canonical(id);return w+'–'+l+(t?'–'+t:'')};
const changes=new Map();
for(const [slug,id] of Object.entries(slugs)){
 for(const path of ['managers/'+slug+'/index.html','managers/'+slug+'.html']){
  const raw=read(path);let count=0;
  const next=raw.replace(/(<strong data-canonical-manager-record="([^"]+)"[^>]*>)[^<]+(<\/strong>)/g,(_,a,name,b)=>{if(name!==id)throw Error('Identity mismatch '+path);count++;return a+record(id)+b});
  if(path.endsWith('/index.html')&&!count)throw Error('Missing hero '+path);
  changes.set(path,next);
 }
}
for(const path of ['data/league.json','data/manager_legacy_resumes.json']){
 const raw=read(path),doc=JSON.parse(raw),rows=path.endsWith('league.json')?doc.managers:doc;
 for(const id of Object.values(slugs)){const key=id==='Thommy'?'Tom':id;if(!rows[key])throw Error('Missing '+key+' in '+path);rows[key].record=record(id)}
 if(path.endsWith('manager_legacy_resumes.json'))for(const key of Object.keys(rows))if(careers[key==='Tom'?'Thommy':key])rows[key].record=record(key);
 changes.set(path,JSON.stringify(doc,null,2)+'\n');
}
// Legacy prototype now consumes central evidence; fail if retired inline data reappears.
const legacy=read('analytics/legacy.html');
if(/id="legacyData"/.test(legacy)||!legacy.includes('loadLegacyEvidence')||!legacy.includes('legacy-central-evidence.mjs'))throw Error('Legacy prototype is not using central evidence');
for(const [path,next] of changes)if(next!==read(path))fs.writeFileSync(path,next);
console.log('Manager hero, shared WLT and legacy fallback refresh through Week '+week);
