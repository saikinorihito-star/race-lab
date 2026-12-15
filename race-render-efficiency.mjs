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

// Stable drawing-buffer budget; never resize it dynamically during playback.
export function raceDefaultDpr(venue,mobile){return venue==='tokyo'?(mobile?1.65:2.0):(mobile?1.4:1.7);}
export function raceOverlayInterval(mobile){return mobile?33:16;}

// Root-centered conservative sphere: generous allowance for animated legs,
// rider, body scale and screen-edge entry. Missing bounds fail open.
export function runnerCullRadius(bounds){
 if(!bounds||bounds.min?.length!==3||bounds.max?.length!==3||![...bounds.min,...bounds.max].every(Number.isFinite))return Infinity;
 return Math.max(6,2*Math.hypot(...bounds.min.map((v,i)=>Math.max(Math.abs(v),Math.abs(bounds.max[i])))));
}
export function runnerIntersectsPlanes(planes,center,radius){
 if(!Number.isFinite(radius)||![center.x,center.y,center.z].every(Number.isFinite))return true;
 for(const p of planes){
  const n=p.normal,d=n.x*center.x+n.y*center.y+n.z*center.z+p.constant;
  if(Number.isFinite(d)&&d < -radius)return false;
 }
 return true;
}
export function createRunnerRenderCull(THREE,{enabled=true}={}){
 const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4();
 const stats={main:{total:0,visible:0,sampled:0},feed:{total:0,visible:0,sampled:0}};
 let start=null,frames=0,sumVisible=0,sumTotal=0,sumSamples=0,sumFeed=0,sumTriangles=0,sumCalls=0,slow=0,previous=null,report=null;
 function apply(camera,runners,pass){
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  let total=0,visible=0,sampled=0;
  for(const item of runners){
   const root=item.group||item.root;if(!root)continue;
   // Both viewers attach roots directly to identity-transform race groups.
   const scale=Math.max(Math.abs(root.scale.x),Math.abs(root.scale.y),Math.abs(root.scale.z));
   const radius=(item.cullRadius??Infinity)*Math.max(1,scale);
   const show=!enabled||runnerIntersectsPlanes(frustum.planes,root.position,radius);
   total++;root.visible=show;
   if(show){visible++;if(setMixerTimeIfChanged(item.mixer,item.gaitTime))sampled++;}
  }
  stats[pass]={total,visible,sampled};return stats[pass];
 }
 function begin(camera,runners){stats.feed={total:0,visible:0,sampled:0};return apply(camera,runners,'main');}
 function feed(camera,runners){
  const saved=runners.map(item=>{const root=item.group||item.root;return [root,root?.visible]});
  const restore=()=>{for(const [root,visible] of saved)if(root)root.visible=visible;};
  try{apply(camera,runners,'feed')}catch(e){restore();throw e}
  return restore;
 }
 function record(time,render){
  if(start===null)start=time;
  if(previous!==null&&time-previous>50)slow++;
  previous=time;frames++;sumVisible+=stats.main.visible;sumTotal+=stats.main.total;sumSamples+=stats.main.sampled+stats.feed.sampled;sumFeed+=stats.feed.visible;
  sumTriangles+=render?.triangles||0;sumCalls+=render?.calls||0;
  if(time-start>=1200){
   report={enabled,fps:Math.round((frames-1)*1000/Math.max(1,time-start)*10)/10,frames,averageVisible:sumVisible/frames,averageTotal:sumTotal/frames,averageMixerSamples:sumSamples/frames,averageFeedVisible:sumFeed/frames,averageMainTriangles:sumTriangles/frames,averageMainDrawCalls:sumCalls/frames,framesOver50ms:slow};
   start=null;frames=0;sumVisible=sumTotal=sumSamples=sumFeed=sumTriangles=sumCalls=slow=0;
  }
 }
 function reset(){start=previous=null;frames=sumVisible=sumTotal=sumSamples=sumFeed=sumTriangles=sumCalls=slow=0;report=null;}
 return {begin,feed,record,reset,snapshot:()=>({enabled,main:{...stats.main},feed:{...stats.feed},window:report&&{...report}})};
}

// Presentation interpolation only; never write into authoritative race state.
const visualKeys=['distance','postDistance','lane','pathDistance','speed','sideSpeed'];
export function captureRunnerVisualState(horses,reuse=null){
 const out=reuse??[];out.length=horses.length;
 for(let i=0;i<horses.length;i++){const h=horses[i],v=out[i]??(out[i]={});for(const k of visualKeys)v[k]=h[k]??0;}
 return out;
}
export function interpolateRunnerVisualState(horses,previous,alpha){
 const u=Math.max(0,Math.min(1,alpha));
 return horses.map((h,i)=>{const p=previous?.[i];if(!p||u===1)return h;const v={...h};for(const k of visualKeys){const end=h[k]??0;v[k]=p[k]+(end-p[k])*u;}return v;});
}

// Immutable local transforms only. Visibility and instanced matrices may still change.
// Keep world-matrix propagation enabled; never call on animated horse/gate hierarchies.
export function freezeStaticLocalTransforms(root){
 if(!root)return 0;
 let count=0;
 root.traverse(node=>{if(node.matrixAutoUpdate!==false){node.updateMatrix();node.matrixAutoUpdate=false;count++;}});
 return count;
}

// Opt in only for fixed scenery. The renderer still walks this subtree for
// visibility and draw submission, but skips rebuilding unchanged world matrices.
// Call again after rebuilding geometry. For deliberate edits to frozen local
// transforms, also commit the affected local matrix with node.updateMatrix().
const fixedWorldRoots=new WeakMap();
export function cacheStaticWorldTransforms(root){
 if(!root)return 0;
 const count=freezeStaticLocalTransforms(root);
 let state=fixedWorldRoots.get(root);
 if(!state){
  const original=root.updateMatrixWorld;
  state={parent:null,matrix:null,dirty:true};
  fixedWorldRoots.set(root,state);
  root.updateMatrixWorld=function(){
   const parent=this.parent;
   if(!state.dirty&&!this.matrixWorldNeedsUpdate&&parent===state.parent&&
     (!parent||state.matrix.equals(parent.matrixWorld)))return;
   original.call(this,true);
   state.parent=parent;
   if(parent){
    if(state.matrix)state.matrix.copy(parent.matrixWorld);
    else state.matrix=parent.matrixWorld.clone();
   }
   state.dirty=false;
  };
 }
 // Prime from the current parent (not a stale matrix from the previous route).
 root.parent?.updateWorldMatrix(true,false);
 state.dirty=true;
 root.updateMatrixWorld();
 return count;
}

// Cache pure visual samples only within a single synchronous render frame.
// Outside a frame (seek/reset/UI input) always compute fresh. Never cache physics.
export function createVisualFrameCache(sample){
 let values=null;
 return {begin(){values=new Map();},end(){values=null;},get(key){if(!values)return sample(key);if(!values.has(key))values.set(key,sample(key));return values.get(key);}};
}
