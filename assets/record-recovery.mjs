// Only reveal the fixed back-to-top affordance after the visitor has
// actually scrolled past the first-screen editorial content.
const control=document.querySelector('a.record-recovery');
if(control){
 // A non-modal top-layer popover avoids document stacking and hit-testing conflicts.
 // Keep the native anchor and its keyboard semantics; fall back to fixed CSS.
 const topLayer=typeof control.showPopover==='function';
 if(topLayer){control.setAttribute('popover','manual');control.style.margin='0';control.style.inset='auto 16px 17px auto';}
 const refresh=()=>{
  const threshold=Math.max(500,Math.floor(window.innerHeight*0.75));
  const show=window.scrollY>=threshold;
  control.classList.toggle('is-visible',show);
  control.setAttribute('aria-hidden',String(!show));
  control.tabIndex=show?0:-1;
  if(topLayer){
   const open=control.matches(':popover-open');
   if(show&&!open)control.showPopover();
   else if(!show&&open)control.hidePopover();
  }
 };
 refresh();
 window.addEventListener('scroll',refresh,{passive:true});
 window.addEventListener('resize',refresh,{passive:true});
 window.addEventListener('hashchange',()=>requestAnimationFrame(refresh));
}
