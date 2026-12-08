// Keep the return control in its own sticky navigation strip, outside main.
const control=document.querySelector('a.record-recovery');
if(control){
 const strip=document.createElement('div');
 strip.className='record-recovery-strip';
 const main=document.querySelector('main');
 if(main){
  main.before(strip);
  strip.append(control);
 }
 const refresh=()=>{
  const threshold=Math.max(500,Math.floor(window.innerHeight*0.75));
  const show=window.scrollY>=threshold;
  control.classList.toggle('is-visible',show);
  control.setAttribute('aria-hidden',String(!show));
  control.tabIndex=show?0:-1;
  strip.classList.toggle('is-visible',show);
 };
 refresh();
 window.addEventListener('scroll',refresh,{passive:true});
 window.addEventListener('resize',refresh,{passive:true});
 window.addEventListener('hashchange',()=>requestAnimationFrame(refresh));
}
