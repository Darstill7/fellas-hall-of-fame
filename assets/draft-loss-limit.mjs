// Nonkeeper picks only. An unused, unsold late flyer can be dropped for free.
// The limit constrains downside, never the production required to earn a gain.
const limits=[8,5,3,1,0];
export function draftLossLimit(round,starts,sold){
 if(round<11)return Infinity;
 if(round>=13&&!starts&&!sold)return 0;
 return limits[round-11]??0;
}
