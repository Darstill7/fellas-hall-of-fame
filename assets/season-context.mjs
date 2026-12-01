// Current season comes from the newest published numeric season key, never the wall clock.
export function latestSeasonYear(guide){
 const years=Object.keys(guide??{}).filter(k=>/^\d{4}$/.test(k)).map(Number);
 if(!years.length)throw Error('No canonical seasons available');
 return Math.max(...years);
}
