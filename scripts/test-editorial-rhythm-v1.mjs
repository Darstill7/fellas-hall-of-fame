import assert from 'node:assert/strict';
import {homepageEditorialPlan,applyHomepageEditorialPlan} from '../assets/league-hq-v40.mjs';
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
for(const [i,day] of days.entries()){
 const date=new Date(Date.UTC(2026,10,30+i,17));
 const p=homepageEditorialPlan(date);
 assert.equal(p.day,day);
 assert.equal(p.lead,i<3?'hangover':'shitter');
 assert(p.theme&&p.caption);
}
// League-local midnight, rather than the runner's UTC day, selects the lead.
assert.equal(homepageEditorialPlan(new Date('2026-12-03T04:59:59Z')).day,'Wed');
assert.equal(homepageEditorialPlan(new Date('2026-12-03T05:00:00Z')).day,'Thu');
assert.equal(homepageEditorialPlan(new Date('2026-07-02T03:59:59Z')).day,'Wed');
assert.equal(homepageEditorialPlan(new Date('2026-07-02T04:00:00Z')).day,'Thu');
const node=(href)=>{const classes=new Set();return {href,textContent:'',classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)}}};
const hangover=node('tuesday-hangover/2026-week-12.html'),shitter=node('weekly-shitter/issue-03.html'),heading=node(),context=node();
const host={dataset:{},order:[],append(...nodes){this.order=nodes},querySelector(s){return ({'[data-news="hangover"]':hangover,'[data-news="shitter"]':shitter,'#news-heading':heading,'[data-editorial-theme]':context})[s]}};
const doc={getElementById(id){return id==='news'?host:null}};
for(const [i,day] of days.entries()){
 applyHomepageEditorialPlan(doc,new Date(Date.UTC(2026,10,30+i,17)));
 const lead=i<3?hangover:shitter,secondary=i<3?shitter:hangover;
 assert.deepEqual(host.order,[lead,secondary]);
 assert(lead.classList.contains('editorial-lead'));
 assert(!lead.classList.contains('editorial-secondary'));
 assert(secondary.classList.contains('editorial-secondary'));
 assert(!secondary.classList.contains('editorial-lead'));
 assert.equal(host.dataset.editorialDay,day);
 assert.equal(heading.textContent,'The press box');
 assert(context.textContent.endsWith('Published editions'));
 assert.equal(hangover.href,'tuesday-hangover/2026-week-12.html');
 assert.equal(shitter.href,'weekly-shitter/issue-03.html');
}
applyHomepageEditorialPlan({getElementById:()=>null});
console.log('PASS: all seven editorial days, Eastern midnight/DST, repeated rotation, unchanged publication links and safe missing host');
