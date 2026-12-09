// Headless race integration audit; not a mesh collision or JRA calibration.
import {createNakayamaRace,TICK} from '../nakayama-race-engine.mjs';
export function auditNakayamaRace(options,createRace=createNakayamaRace,onContact){
 const race=createRace(options);let ticks=0,body=0,worldBody=0,railBad=0,low=0,stop=0,nonfinite=0,back=0,delay=0,sideBad=0,minInner=Infinity,minOuter=Infinity,minSpeed=Infinity,minWorld=Infinity;
 const contact=(kind,a,b,dx,dy,width,ratio)=>onContact?.({
  kind,tick:ticks,elapsed:race.elapsed,ratio,dx,dy,width,
  horses:[a,b].map(h=>({number:h.idx+1,distance:h.distance,lane:h.lane,speed:h.speed,sideSpeed:h.sideSpeed??0}))
 });
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 while(!race.finished&&ticks++<32000){
  const old=race.horses.map(h=>[h.distance,h.lane,race.position(h).width]);race.step();
  const live=race.horses.filter(h=>!h.finished),positions=race.horses.map(h=>race.position(h));
  for(const h of race.horses){
   const p=positions[h.idx],prev=old[h.idx];
   if(![h.distance,h.lane,h.speed,h.energy,p.x,p.y,p.z].every(Number.isFinite))nonfinite++;
   if(h.distance<prev[0]-1e-8)back++;
   if(race.elapsed<=h.startDelay+1e-8&&(Math.abs(h.distance)>1e-8||Math.abs(h.lane-h.startLane)>1e-8))delay++;
   if(h.finished)continue;
   const a=p.width/2-h.lane,b=p.width/2+h.lane;minInner=Math.min(minInner,a);minOuter=Math.min(minOuter,b);
   if(a<2.795||b<1.475)railBad++;
   if(h.distance>30){minSpeed=Math.min(minSpeed,h.speed);if(h.speed<8)low++;if(h.speed<.1)stop++;}
   if(Math.abs(h.lane-prev[1]-(p.width-prev[2])*.5)>(h.distance-prev[0])*.36+.002)sideBad++;
  }
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
   const a=live[i],b=live[j],dx=Math.abs(a.distance-b.distance),dy=Math.abs(a.lane-b.lane);
   if(Math.min(a.distance,b.distance)<30)continue;
   const yaw=h=>Math.sin(Math.atan(clamp((h.sideSpeed||0)/Math.max(.5,h.speed),-.3,.3)));
   const width=1.15+1.6*(Math.abs(yaw(a))+Math.abs(yaw(b)));
   if(dx<3.6){
    const ratio=Math.hypot(dx/3.2,dy/width);
    if(ratio<1){body++;contact('body',a,b,dx,dy,width,ratio);}
   }
   if(ticks%6===0){
    const p=positions[a.idx],q=positions[b.idx],x=q.x-p.x,z=q.z-p.z,world=Math.hypot(x,z);
    minWorld=Math.min(minWorld,world);
    const along=x*p.tx+z*p.tz,across=x*p.tz-z*p.tx,ratio=Math.hypot(along/3.2,across/width);
    if(ratio<1){worldBody++;contact('worldBody',a,b,along,across,width,ratio);}
   }
  }
 }
 return {rail:options.rail,distance:options.distance,seed:options.seed,count:race.count,done:race.horses.filter(h=>h.finished).length,finished:race.finished,body,worldBody,railBad,low,stop,nonfinite,back,delay,sideBad,minInner,minOuter,minSpeed,minWorld,elapsed:race.elapsed};
}
export function auditOptions(rail,distance,seed=47){
 return {rail,distance,seed,ratings:Array.from({length:18},(_,i)=>({preferredDistance:distance,startRisk:1+i%5,speed:3+i%5,stamina:3+i%5}))};
}
