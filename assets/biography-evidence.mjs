// Verified facts separate from authored prose.
export const buildBiographyEvidence=function build(core,guide,playoffs,bios){
 const finals=playoffs.seasons.map(s=>{const f=s.matches.filter(m=>m.round==='final');if(f.length!==1||guide[s.year]?.champion!==f[0].winner)throw Error('Title evidence disagreement '+s.year);return {year:s.year,...f[0]};});
 const result={};
 for(const [key,entry] of Object.entries(bios.managers)){
 const manager=key==='Tom'?'Thommy':key,c=core.managers[manager];if(!c||!entry.biography)throw Error('Missing biography evidence '+manager);
 const annual=Object.entries(c.annual).map(([year,r])=>({year:Number(year),...r})).sort((a,b)=>a.year-b.year);
 for(const r of annual){const s=guide[r.year]?.standings.find(x=>x.name===manager);if(!s||['w','l','t','games','pf','pa'].some(k=>s[k]!==r[k]))throw Error('Career standings disagreement '+manager+' '+r.year);}
 for(const k of ['w','l','t','games'])if(annual.reduce((n,r)=>n+r[k],0)!==c[k])throw Error('Career total disagreement '+manager+' '+k);
 const completed=annual.filter(r=>guide[r.year].champion).sort((a,b)=>(b.w+.5*b.t)/b.games-(a.w+.5*a.t)/a.games||b.pf-a.pf||b.year-a.year);
 const titles=finals.filter(r=>r.winner===manager).map(r=>r.year);
 result[manager]={manager,firstSeason:annual[0].year,career:{w:c.w,l:c.l,t:c.t,games:c.games},annual,titleYears:titles,finalAppearances:finals.filter(r=>r.winner===manager||r.loser===manager).map(r=>({year:r.year,result:r.winner===manager?'won':'runner-up',matchupId:r.matchupId})),bestSeason:completed[0]??null};
 }
 return result;
};
