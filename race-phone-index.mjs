// Worker only. meshoptimizer v0.24 (MIT), vendored for offline use.
// Split along the horse's length to bound the simplifier's temporary heap.
// Lock each slice's border. Preserve original vertex IDs, UV seams and skinning.
import {MeshoptSimplifier} from './vendor/meshopt_simplifier.module.mjs';

export async function phoneHorseIndex(positions,indices){
 await MeshoptSimplifier.ready;
 const count=positions.length/3, slices=12;
 const ends=new Uint32Array(slices), bins=new Uint8Array(indices.length/3);
 // Approved OriginalLook bind-space length is contained in [-0.96,0.96].
 for(let i=0;i<indices.length;i+=3){
  const z=(positions[indices[i]*3+2]+positions[indices[i+1]*3+2]+positions[indices[i+2]*3+2])/3;
  const bin=Math.max(0,Math.min(slices-1,Math.floor((z+.96)*slices/1.92)));
  bins[i/3]=bin;ends[bin]+=3;
 }
 let offset=0;
 for(let i=0;i<slices;i++){const n=ends[i];ends[i]=offset;offset+=n;}
 const sorted=new Uint32Array(indices.length);
 for(let i=0;i<indices.length;i+=3){
  const bin=bins[i/3],j=ends[bin];ends[bin]+=3;
  sorted[j]=indices[i];sorted[j+1]=indices[i+1];sorted[j+2]=indices[i+2];
 }
 // Reuse the transferred copy of the source indices as the output buffer.
 const local=new Uint32Array(count),original=new Uint32Array(count),xyz=new Float32Array(positions.length);
 let written=0,start=0;
 for(const end of ends){
  if(start===end)continue;
  const part=sorted.subarray(start,end);
  let used=0;
  for(let i=0;i<part.length;i++){
   const id=part[i];
   if(!local[id]){
    original[used]=id;
    for(let k=0;k<3;k++)xyz[used*3+k]=positions[id*3+k];
    local[id]=++used;
   }
   part[i]=local[id]-1;
  }
  const [reduced]=MeshoptSimplifier.simplify(part,xyz.subarray(0,used*3),3,3*Math.floor(part.length/24),.001,['LockBorder']);
  for(const i of reduced)indices[written++]=original[i];
  for(let i=0;i<used;i++)local[original[i]]=0;
  start=end;
 }
 return indices.slice(0,written);
}

if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=async({data})=>{
  try{
   const index=await phoneHorseIndex(data.positions,data.indices);
   self.postMessage(index,[index.buffer]);
  }catch{self.postMessage(null);}
 };
}
