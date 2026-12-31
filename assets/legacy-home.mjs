import {loadLeagueData} from './league-data.mjs';
import {buildLegacy} from './legacy-stories.mjs';
import {readPreference,savePreference} from './home-app-v3.mjs';
const q=id=>document.getElementById(id),who=q('who'),key='fellas.legacy.story';
let storage;
try{storage=localStorage}catch{}
async function mount(){
 const [career,places,brackets,matrix]=await Promise.all(['careerDetail','finalPlacements','playoffBrackets','tradeReview'].map(
  k=>k==='careerDetail'?loadLeagueData(k):loadLeagueData(k).catch(()=>null)));
 const {managers:data,guest}=buildLegacy(career,places,brackets,matrix);
 if(!guest)throw Error('Missing league feature');
 q('loading').hidden=true;
 document.querySelector('.personal').hidden=false;
 who.disabled=false;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const anchor=(path,label,attrs='')=>'<a href="'+esc(path)+'" '+attrs+'>'+esc(label)+'</a>';
for(const n of Object.keys(data))who.add(new Option(n,n));
who.value=readPreference(storage);
let index=0;
function profile(name){return 'managers/profile.html?manager='+encodeURIComponent(name)}
function restore(){
 try{const chosen=sessionStorage.getItem(key+who.value);
 const list=data[who.value]?.stories??[];
 index=Math.max(0,list.findIndex(s=>s.path===chosen))}catch{index=0}
}
function saveIndex(){try{sessionStorage.setItem(key+who.value,data[who.value].stories[index%data[who.value].stories.length].path)}catch{}}
function identity(){
 const n=who.value,m=data[n];
 q('team').href=m?profile(n):'index.html#my-team-section';
 if(!m){
  q('identity').innerHTML='<div><h1>The Fellas Hall of Fame</h1><p>Choose a franchise to personalize your home.</p></div>';
  q('quick').innerHTML=anchor('hall/','Champions')+anchor('analytics/records.html','Records')+anchor('seasons/','Seasons');
  q('more-section').hidden=true;return;
 }
 q('identity').innerHTML='<div><h1><a href="'+esc(profile(n))+'">'+esc(n)+' <span aria-hidden="true" style="color:var(--gold);font-size:20px">›</span></a></h1><p>Member since '+m.start+'</p>'+(m.titles.length?'<p class="champ">'+m.titles.length+(m.titles.length===1?' title':' titles')+' · '+esc(m.titles.join(', '))+'</p>':m.bestFinish?'<p class="champ">Best completed finish · #'+m.bestFinish+'</p>':'')+'</div><a class="career" href="'+esc(profile(n))+'"><b>'+esc(m.record)+'</b><small>Regular-season career</small></a>';
 q('quick').innerHTML=anchor('managers/record-books.html?manager='+encodeURIComponent(n)+'#owned-records','My records')+anchor(profile(n)+'#gm','GM grades')+anchor(profile(n)+'#rivals','Rivalries');
 q('more-section').hidden=false;q('full-profile').href=profile(n);
}
function renderStory(){
 const m=data[who.value],stories=m?m.stories:[guest];index=((index%stories.length)+stories.length)%stories.length;
 const s=stories[index];q('feature-category').textContent=s.eyebrow;
 q('next').hidden=stories.length===1;
 const packages=s.kind==='trade'?'<div class="trade-assets">'+[['Received',s.received],['Sent',s.sent]].map(([label,players])=>'<div class="package"><span>'+label+'</span>'+players.map(p=>'<b>'+esc(p)+'</b>').join('')+'</div>').join('')+'</div>':'';
 const bar=s.kind==='rival'?'<div class="rival-bar" aria-hidden="true"><i style="flex:'+s.w+'"></i><i style="flex:'+s.l+'"></i><i style="flex:'+s.t+'"></i></div>':'';
 q('feature-body').innerHTML='<h3>'+esc(s.headline)+'</h3><div class="focal"><b class="'+(s.kind==='trade'?'grade':'')+'">'+esc(s.number)+'</b><small>'+esc(s.units)+'</small></div>'+packages+bar+'<p class="detail">'+esc(s.body)+'</p>'+(s.classification?'<small class="status">'+esc(s.classification)+'</small>':'')+'<a class="action" href="'+esc(s.path)+'">'+esc(s.label)+'<span aria-hidden="true">›</span></a>';
 if(m){
  const order=stories.map((story,i)=>({...story,i})).filter(r=>r.i!==index);
  // Deliberately prioritize different topics; the next-story control reaches the entire list.
  const distinct=[];for(const r of order){if(!distinct.some(s=>s.kind===r.kind))distinct.push(r)}
  const other=[...distinct,...order.filter(r=>!distinct.includes(r))].slice(0,3);
  q('more').replaceChildren(...other.map(r=>{
   const a=document.createElement('button');a.type='button';a.innerHTML='<span class="copy"><strong>'+esc(r.headline)+'</strong><small>'+esc(r.eyebrow)+'</small></span><span class="value">'+esc(r.number)+'</span><span aria-hidden="true">›</span>';
   a.onclick=()=>{index=r.i;saveIndex();renderStory();q('next').focus({preventScroll:true});document.querySelector('.feature').scrollIntoView({block:'center',behavior:'instant'})};
   return a;
  }));
 }
}
// On phones the press belongs immediately after the primary personal entry. On desktop
// it remains a separate column. Reordering the DOM preserves both tab and reading order.
const mq=matchMedia('(min-width:760px)'),more=q('more-section'),quick=q('quick'),press=document.querySelector('.press'),editorial=document.querySelector('.editorial');
function arrange(){if(mq.matches){quick.after(more);editorial.prepend(press)}else{quick.after(press);press.after(more)}}
mq.addEventListener('change',arrange);arrange();
who.onchange=()=>{savePreference(storage,who.value);restore();identity();renderStory()};
q('next').onclick=()=>{index++;saveIndex();renderStory()};
restore();identity();renderStory();
}
mount().catch(()=>{
 document.querySelector('.personal').hidden=true;
 q('loading').hidden=false;
 q('loading').textContent='Franchise history is unavailable. Search and league archives are still open.';
});
