// Shared presentation-only camera flow. No physics, WebGL readback or snapshots.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,w)=>a+(b-a)*w;
const smooth=u=>u*u*u*(u*(u*6-15)+10);
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const point=v=>({x:v.x,y:v.y,z:v.z});
const delta=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
function polar(p){const v=delta(p.eye,p.target),horizontal=Math.hypot(v.x,v.z);return {yaw:Math.atan2(v.x,v.z),pitch:Math.atan2(v.y,horizontal),radius:Math.hypot(horizontal,v.y)};}
function fromPolar(target,p,fov){const h=p.radius*Math.cos(p.pitch);return {target,eye:{x:target.x+h*Math.sin(p.yaw),y:target.y+p.radius*Math.sin(p.pitch),z:target.z+h*Math.cos(p.yaw)},fov};}
const copy=p=>({eye:point(p.eye),target:point(p.target),fov:p.fov});
function approach(a,b,dt,response,maxRate){return a+clamp((b-a)*(1-Math.exp(-response*dt)),-maxRate*dt,maxRate*dt);}
export function createBroadcastFlow(){
 let finish=null,focus=null,sweep=null,returnWide=null;
 function reset(){finish=null;focus=null;sweep=null;returnWide=null;}
 function update(current,desired,{dt=0,force=false,remaining=null,focusKey=null}={}){
  if(force){reset();focus=focusKey;return copy(desired);}
  const a=polar(current),b=polar(desired);
  if(Number.isFinite(remaining)){
   if(remaining<=8){finish=null;return copy(desired);}
   if(!finish){finish={start:remaining,offset:delta(current.target,desired.target),yaw:angleDiff(a.yaw,b.yaw),pitch:a.pitch-b.pitch,radius:a.radius-b.radius,fov:current.fov-desired.fov};return copy(current);}
   const w=1-smooth(clamp((finish.start-remaining)/Math.max(.001,finish.start-8),0,1));
   const target={x:desired.target.x+finish.offset.x*w,y:desired.target.y+finish.offset.y*w,z:desired.target.z+finish.offset.z*w};
   return fromPolar(target,{yaw:b.yaw+finish.yaw*w,pitch:b.pitch+finish.pitch*w,radius:Math.max(1,b.radius+finish.radius*w)},desired.fov+finish.fov*w);
  }
  finish=null;
  const step=clamp(Number.isFinite(dt)?dt:0,0,.05);
  if(!step)return copy(current);
  // Pan around the moving subject in angle/radius space, not through it.
  // Limit angular and zoom speed even when the editorial target jumps.
  // Ease editorial focus changes without slowing ordinary forward tracking.
  if(focusKey!==null&&focusKey!==focus){
   if(focus!==null)sweep={elapsed:0,offset:delta(current.target,desired.target)};
   // Keep the wider rear shot's camera distance while moving past the pack.
   // Never jump the radius if a prior shot happened to be closer.
   returnWide=focus==='tailPack'&&focusKey==='lead'?{elapsed:0,radius:Math.max(30,a.radius)}:null;
   focus=focusKey;
  }
  let aim=desired.target;
  if(sweep){
   const w=1-smooth(clamp(sweep.elapsed/3.2,0,1));
   aim={x:aim.x+sweep.offset.x*w,y:aim.y+sweep.offset.y*w,z:aim.z+sweep.offset.z*w};
   sweep.elapsed+=step;if(sweep.elapsed>=3.2)sweep=null;
  }
  const d=delta(aim,current.target),len=Math.hypot(d.x,d.y,d.z),fraction=Math.min(1-Math.exp(-9*step),len>0?65*step/len:1);
  const target={x:current.target.x+d.x*fraction,y:current.target.y+d.y*fraction,z:current.target.z+d.z*fraction};
  let radius=b.radius;
  if(returnWide){
   const w=1-smooth(clamp((returnWide.elapsed-3.2)/2.4,0,1));
   radius=Math.max(radius,mix(b.radius,returnWide.radius,w));
   returnWide.elapsed+=step;if(returnWide.elapsed>=5.6)returnWide=null;
  }
  return fromPolar(target,{yaw:approach(a.yaw,a.yaw+angleDiff(b.yaw,a.yaw),step,2.8,Math.PI/6),pitch:approach(a.pitch,b.pitch,step,2.8,.35),radius:approach(a.radius,radius,step,2.8,16)},approach(current.fov,desired.fov,step,3,12));
 }
 return {update,reset};
}
