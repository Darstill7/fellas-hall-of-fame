// Shared identity resolver backed by the existing registry. Never infer owner from roster alone.
export function buildManagerIdentity(registry){
 const aliases=new Map(), labels=new Map();
 const key=v=>String(v??'').trim().toLowerCase();
 const display=n=>n==='Tom'?'Thommy':n;
 function add(alias,owner){
  if(!key(alias)||!owner)return;
  const n=display(owner),k=key(alias);
  if(aliases.has(k)&&aliases.get(k)!==n)throw Error('Conflicting manager alias '+alias);
  aliases.set(k,n);
 }
 for(const [name,r] of Object.entries(registry.managers)){
  for(const alias of [name,r.canonical,r.currentAlias,...(r.aliases||[])])add(alias,r.canonical);
 }
 for(const r of registry.originalContinuingManagers||[]){
  for(const alias of [r.canonical,r.displayAlias,...(r.sleeperHandles||[]),...(r.espnHandles||[])])add(alias,r.canonical);
 }
 for(const r of registry.additionalVerifiedManagers||[]){
  for(const alias of [r.canonical,r.name,r.sleeper,r.espn])add(alias,r.canonical);
 }
 for(const r of registry.espnHistoricalOnlyOwners||[])add(r.name,r.name);
 for(const r of registry.verifiedSleeperHistoricalHandleAliases||[]){add(r.handle,r.manager);add(r.manager,r.manager)}
 for(const owner of new Set(aliases.values()))labels.set(key(owner),owner);
 labels.set('tom','Thommy');labels.set('evansbrandon','Evans');labels.set('gurt','Stover');
 const overrides=registry.verifiedSleeperSeasonOwnershipOverrides||[];
 return Object.freeze({
  // Use only for already-attributed manager labels, not provider handles.
  label(value){return labels.get(key(value))??null},
  sleeperOwner(handle,year){
   if(!Number.isInteger(year))throw Error('Season required for provider owner attribution');
   const override=overrides.find(r=>r.year===year&&key(r.providerHandle)===key(handle));
   return override?display(override.owner):aliases.get(key(handle))??null;
  }
 });
}
