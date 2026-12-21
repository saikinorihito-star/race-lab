// One optional, shared drawing index for the approved multi-runner model.
// Original geometry remains available for inspection, high quality and recovery.
export function createPhoneHorseDetail(THREE,enabled){
 let worker=null,source=null,compact=null;
 function stop(){worker?.terminate();worker=null;}
 function prepare(model){
  if(!enabled)return;
  stop();compact?.dispose();compact=null;source=null;
  model.traverse(node=>{
   const geo=node.geometry;
   if(node.isSkinnedMesh&&geo?.attributes.position?.count===484459&&geo.index?.count===2733876)source=geo;
  });
  if(!source)return;
  try{
   const pos=source.attributes.position;
   if(pos.isInterleavedBufferAttribute||!(pos.array instanceof Float32Array)||!(source.index.array instanceof Uint32Array))return;
   const job=new Worker(new URL('./race-phone-index.mjs?v=1',import.meta.url),{type:'module'});
   worker=job;
   job.onerror=()=>{if(worker===job)stop();};
   job.onmessage=({data})=>{
    if(worker!==job)return;
    stop();
    if(!(data instanceof Uint32Array)||!data.length||data.length%3||data.length>=source.index.count)return;
    compact=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(source.attributes))compact.setAttribute(name,attribute);
    compact.setIndex(new THREE.BufferAttribute(data,1));
   };
   // Never detach the source attributes used by Three, labels and the gate.
   const positions=pos.array.slice(),indices=source.index.array.slice();
   job.postMessage({positions,indices},[positions.buffer,indices.buffer]);
  }catch{stop();}
 }
 function bind(model){
  if(!source)return null;
  let mesh=null;
  model.traverse(node=>{if(node.isSkinnedMesh&&node.geometry===source)mesh=node;});
  if(mesh){
   // Avoid skinning 484k vertices on the CPU per clone on its first render.
   // The existing runner frustum pass still handles main and monitor visibility.
   if(!source.boundingSphere)source.computeBoundingSphere();
   mesh.boundingSphere=source.boundingSphere.clone();
   mesh.boundingSphere.radius*=2;
  }
  return mesh;
 }
 function apply(runners,light){
  if(!source)return;
  const geometry=light&&compact?compact:source;
  for(const runner of runners){
   const mesh=runner.phoneMesh;
   if(mesh&&(mesh.geometry===source||mesh.geometry===compact))mesh.geometry=geometry;
  }
 }
 return {prepare,bind,apply};
}

// Continue sampling the clock on every RAF. Idle skips must not accumulate
// simulated race time or delay a tap, camera drag or visibility restoration.
export function phoneFrameSchedule(enabled,stage){
 if(!enabled)return {due:()=>true,visible:()=>true};
 let last=-Infinity,activeUntil=-Infinity,visible=true,wasPlaying=false;
 const wake=()=>{activeUntil=performance.now()+650;};
 for(const event of ['pointerdown','pointermove','pointerup','wheel','click','change','input','keydown','resize','visibilitychange'])
  window.addEventListener(event,wake,{capture:true,passive:true});
 if(typeof IntersectionObserver!=='undefined'){
  const observer=new IntersectionObserver(entries=>{
   visible=entries[entries.length-1].isIntersecting;
   if(visible)wake();
  });
  observer.observe(stage);
 }
 return {
  visible:()=>visible,
  due(time,playing){
   if(playing!==wasPlaying){wasPlaying=playing;wake();}
   if(!playing&&time>activeUntil&&time-last<250)return false;
   last=time;return true;
  }
 };
}
