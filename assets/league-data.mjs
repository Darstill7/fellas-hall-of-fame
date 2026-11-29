// Single logical entry point for published league datasets. Physical files remain
// independently versionable; no provider requests or research fallbacks at runtime.
const sources=Object.freeze({
 matchups:'unified_record_book_2016_2026.json',
 trades:'trade_museum_stage66.json',
 playoffBrackets:'playoff_explorer_verified_2016_2025_v1.json',
 identities:'manager_identity_map_v1.json',
 careerCore:'career_core_generated.json',
 careerRecords:'manager_record_books_2016_2026.json',
 weeklyMatchups:'season_weekly_matchups_2016_2026_v1.json',
 frontOffice:'front-office/managers.json'
});
const pending=new Map();
export function loadLeagueData(key){
 if(!Object.hasOwn(sources,key))return Promise.reject(Error('Unknown league dataset: '+key));
 if(pending.has(key))return pending.get(key);
 const url=new URL('../data/'+sources[key],import.meta.url);
 const request=fetch(url).then(r=>{
  if(!r.ok)throw Error('League dataset unavailable: '+key+' ('+r.status+')');
  return r.json();
 }).then(data=>{
  if(!data||typeof data!=='object')throw Error('Invalid league dataset: '+key);
  return data;
 }).catch(e=>{pending.delete(key);throw e});
 pending.set(key,request);
 return request;
}
