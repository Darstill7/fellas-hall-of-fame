// Isolated review-only UI; deliberately not imported by the live museum.
export function validatePreview(d){
 if(d?.schema!=='fellas-trade-grade-preview-v1'||d.status!=='EXPERIMENTAL_NOT_FOR_PUBLICATION'||d.rows?.length!==118||d.bangers?.length!==58||d.rows.some(r=>r.officialGrade!==null)||new Set(d.rows.map(r=>r.id+':'+r.manager)).size!==118)throw Error('Invalid experimental trade preview');
 return d;
}
export function selectPreview(d,{manager='all',year='all',search='',reviewOnly=false}={}){
 const q=search.trim().toLowerCase(),review=new Set(d.review.rows.filter(r=>r.requiresReview).map(r=>r.id+':'+r.manager));
 return d.rows.filter(r=>(manager==='all'||r.manager===manager)&&(year==='all'||String(r.year)===String(year))&&(!reviewOnly||review.has(r.id+':'+r.manager))&&[r.manager,r.id,r.explanation,r.received,r.sent].join(' ').toLowerCase().includes(q));
}
export function groupPreview(rows){
 const grouped=new Map();for(const r of rows){if(!grouped.has(r.id))grouped.set(r.id,[]);grouped.get(r.id).push(r);}
 return [...grouped].map(([id,sides])=>({id,year:sides[0].year,sides})).sort((a,b)=>b.year-a.year||b.id.localeCompare(a.id));
}
