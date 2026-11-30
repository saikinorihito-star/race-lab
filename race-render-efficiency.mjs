// No change to animation sampling: skip only an already-applied identical time.
// Weak keys allow unloaded GLB mixers to be collected.
const lastSample=new WeakMap();
export function setMixerTimeIfChanged(mixer,time){
 if(!mixer||!Number.isFinite(time))return false;
 if(lastSample.has(mixer)&&Object.is(lastSample.get(mixer),time)&&Object.is(mixer.time,time))return false;
 mixer.setTime(time);lastSample.set(mixer,time);return true;
}
export function frameDeltaAfterVisibility(previous,current,limit,reset=false){
 return reset?0:Math.min(limit,Math.max(0,(current-previous)/1000));
}
