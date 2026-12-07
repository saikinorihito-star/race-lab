/* Keep venue changes on the installed document: iOS can open its browser
 * bars when a legacy Home Screen shortcut navigates to a different HTML file. */
(()=>{
 'use strict';
 const urls=Object.freeze({
  tokyo:'./tokyo-turf-a-elevation-rebuild.html?relief=3&model=design01&group=18&v=cameraFlow3',
  nakayama:'./nakayama-course-preview.html?group=full&v=cameraFlow3',
  hanshin:'./nakayama-course-preview.html?venue=hanshin&group=full&v=cameraFlow3',
  kyoto:'./nakayama-course-preview.html?venue=kyoto&group=full&v=cameraFlow3'
 });
 const names={tokyo:'東京',nakayama:'中山',hanshin:'阪神',kyoto:'京都'};
 const valid=key=>Object.hasOwn(urls,key);
 const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
 const root=window===window.top;
 const requested=()=>location.hash.match(/^#race-venue=(tokyo|nakayama|hanshin|kyoto)$/)?.[1];
 const routeHash=key=>'#race-venue='+key;
 const shell=root&&standalone&&!!requested();
 const embedded=!root&&new URLSearchParams(location.search).get('raceFrame')==='1';
 let parentShell=false;
 if(embedded){try{parentShell=parent.raceVenueNavigation?.shell===true;}catch{}}
 let frame=null;
 function render(key){
  if(!valid(key))return false;
  const next=document.createElement('iframe');
  next.id='raceVenueFrame';
  next.title=names[key]+'競馬場の観戦画面';
  next.allow='autoplay';
  const url=new URL(urls[key],location.href);
  url.searchParams.set('raceFrame','1');
  next.src=url.href;
  if(frame)frame.replaceWith(next);else document.body.append(next);
  frame=next;
  return true;
 }
 function select(key){
  if(!valid(key))return false;
  if(parentShell)return parent.raceVenueNavigation.select(key);
  if(shell&&requested()===key)return true;
  if(root&&standalone){
   history.replaceState(history.state,'',routeHash(key));
   if(shell)return render(key);
   // Reload the *same* installed entry, rather than opening a second page.
   location.reload();
  }else location.assign(urls[key]);
  return true;
 }
 function bindPicker(picker,venue,switchTo){
  picker.value=venue;
  picker.addEventListener('change',()=>{
   const target=picker.value;
   picker.value=venue;
   if(target!==venue&&valid(target))switchTo(target);
  });
 }
 window.raceVenueNavigation=Object.freeze({shell,select,bindPicker});
 if(navigator.standalone===true||parentShell)document.documentElement.classList.add('ios-standalone');
 if(shell){
  document.documentElement.classList.add('race-venue-shell');
  document.addEventListener('DOMContentLoaded',()=>render(requested()),{once:true});
 }
})();
