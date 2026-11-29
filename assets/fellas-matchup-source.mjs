// One browser-side access point for the generated central matchup projection.
let cached;
export function loadCentralMatchups(){
 if(!cached)cached=fetch(new URL('../data/fellas-central-matchups-v1.json',import.meta.url)).then(async r=>{
  if(!r.ok)throw Error('Central matchup projection HTTP '+r.status);
  const d=await r.json();
  if(d.schema!=='fellas-central-matchups-v1'||!Array.isArray(d.games)||new Set(d.games.map(g=>g.id)).size!==d.games.length)throw Error('Invalid central matchup projection');
  return d;
 }).catch(e=>{cached=undefined;throw e});
 return cached;
}
