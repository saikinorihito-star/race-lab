// Opt-in real-device measurement. No upload and no timers when idle.
import {summarizeFrames} from './perf-metrics.mjs';

export function captureBrowserFrames({revision,device,scenario,seconds=12,warmupSeconds=2}={}){
 for(const [key,value] of Object.entries({revision,device,scenario}))
  if(typeof value!=='string'||!value.trim())throw new TypeError(key+' is required');
 if(!Number.isFinite(seconds)||seconds<3||seconds>60||!Number.isFinite(warmupSeconds)||warmupSeconds<0||warmupSeconds>10)
  throw new RangeError('Capture 3–60s; warmup 0–10s');
 if(document.visibilityState!=='visible')throw Error('Keep the measured page visible');
 return new Promise((resolve,reject)=>{
  let id,first=null,previous=null,endAt=null;
  const durations=[];
  const onHidden=()=>{if(document.visibilityState!=='visible')fail(Error('Page went into background; measure again'));};
  function cleanup(){
   cancelAnimationFrame(id);
   document.removeEventListener('visibilitychange',onHidden);
  }
  function fail(e){cleanup();reject(e)}
  function sample(time){
   if(document.visibilityState!=='visible'){fail(Error('Keep the measured page visible'));return}
   first??=time;
   if(time-first>=warmupSeconds*1000){
    if(previous===null)endAt=time+seconds*1000;
    if(previous!==null&&time>previous)durations.push(time-previous);
    previous=time;
    if(time>=endAt){
     cleanup();
     if(durations.length<10){reject(Error('Not enough foreground frames'));return}
     resolve({schemaVersion:1,kind:'browser-raf',revision,device,scenario,createdAt:new Date().toISOString(),
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},warmupSeconds,seconds,
      metrics:summarizeFrames(durations),frameIntervalsMs:durations});
     return;
    }
   }
   id=requestAnimationFrame(sample);
  }
  document.addEventListener('visibilitychange',onHidden);
  id=requestAnimationFrame(sample);
 });
}
export function saveBrowserCapture(report){
 const link=document.createElement('a');
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
 link.href=url;link.download='race-lab-device-perf.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
