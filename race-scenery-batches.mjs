// Stable spatial buckets for static scenery. Keep original index for appearance.
export function sceneryBuckets(items,size=180){
 if(!Number.isFinite(size)||size<=0)throw Error('invalid scenery bucket size');
 const groups=new Map();
 items.forEach((item,index)=>{
  if(!Number.isFinite(item.x)||!Number.isFinite(item.z))throw Error('invalid scenery coordinate');
  const key=Math.floor(item.x/size)+','+Math.floor(item.z/size);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({item,index});
 });
 return [...groups.entries()].map(([key,entries])=>({key,entries}));
}
// Bounds are computed from every ORIGINAL transform. Dynamic occlusion may
// hide a tree below the world, but never moves a visible tree outside these bounds.
export function finalizeSceneryBatch(mesh){
 mesh.instanceMatrix.needsUpdate=true;
 if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 mesh.computeBoundingBox();mesh.computeBoundingSphere();
 mesh.frustumCulled=true;
}
