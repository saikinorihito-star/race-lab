// Tokyo trees. positions are course metres. Existing occlusion flags always win.
// Infield grass extends to x ±345 and z ±86. Keep the two boards and their planters clear.
export function infieldSites(){
 const home=[-305,-277,-250,-215,-192,-164,-65,-37,-11,25,49,181,206,239,268,303];
 const back=[-306,-279,-244,-223,-191,-164,-133,-104,-79,-45,-19,14,38,70,103,126,163,190,221,245,276,298];
 const sites=[];
 for(const xs of [home,back])xs.forEach((x,i)=>{
  sites.push({x,z:(xs===home?1:-1)*[69,58,73,62,70][i%5]});
 });
 for(const side of [-1,1])for(const z of [-44,-17,9,36])
  sites.push({x:side*(Math.abs(z)>30?316:326),z});
 return sites.map(({x,z},i)=>({x,z,scale:[1.23,1.42,1.28,1.51,1.32][i%5]}));
}
export function pickTrees(candidates,mode){
 const next=new Map();
 if(mode==='base')return next;
 let high=0;
 const sorted=candidates.filter(t=>!t.hidden&&t.inFrame&&t.dist<(t.infield?(t.prev?222:202):(t.prev?157:142))).sort((a,b)=>a.dist-(a.prev?6:0)-b.dist+(b.prev?6:0));
 for(const t of sorted){
  if(next.size===8)break;
  if(next.size>=4&&!t.infield)continue;
  const hi=(mode==='auto'&&!high&&t.dist<(t.prev==='30'?52:43));
  next.set(t,hi?'30':'10');if(hi)high++;
 }
 return next;
}
export function makeTrees(T,scene,records,hiddenMatrix,assets){
 const sites=records.filter(r=>r.keyakiScale).map(r=>({...r,source:r,prev:null,sphere:new T.Sphere(r.center,r.radius)}));
 const frustum=new T.Frustum(),pv=new T.Matrix4(),pools={},dummy=new T.Object3D();
 for(const [id,o] of Object.entries(assets)){
  const geo=o.geometry;geo.computeBoundingBox();
  const b=geo.boundingBox,scale=14.1/(b.max.y-b.min.y);
  const mesh=new T.InstancedMesh(geo,o.material,id==='30'?1:8);mesh.name='Keyaki'+id;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
  scene.add(mesh);pools[id]={mesh,scale,base:-b.min.y*scale};
 }
 let last=-Infinity,prevMode=null,lastCount='',previous=new Map();
 function update(time,cam,mode,forced=false){
  if(!forced&&time-last<100&&prevMode===mode&&!Array.from(previous.keys()).some(t=>t.source.hidden))return lastCount;
  last=time;prevMode=mode;
  cam.updateMatrixWorld();frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const t of sites){
   t.hidden=t.source.hidden;t.inFrame=frustum.intersectsSphere(t.sphere);t.dist=cam.position.distanceTo(t.center);
  }
  const next=pickTrees(sites,mode);
  if(next.size===previous.size&&Array.from(next).every(([t,id])=>previous.get(t)===id))return lastCount;
  for(const t of sites){
   const id=next.get(t);
   if(!!id!==!!t.prev&&!t.source.hidden){
    t.meshes.forEach((m,i)=>{m.setMatrixAt(t.index,id?hiddenMatrix:t.originalMatrices[i]);m.instanceMatrix.needsUpdate=true});
   }
   t.prev=id;
  }
  for(const {mesh} of Object.values(pools))mesh.count=0;
  for(const [t,id] of next){
   const {mesh,scale,base}=pools[id];
   dummy.position.set(t.center.x,base*t.keyakiScale+(t.groundY??0)-.03,t.center.z);
   dummy.scale.setScalar(scale*t.keyakiScale);dummy.rotation.y=t.keyakiAngle;
   dummy.updateMatrix();mesh.setMatrixAt(mesh.count++,dummy.matrix);
  }
  for(const {mesh} of Object.values(pools)){mesh.instanceMatrix.needsUpdate=true;mesh.visible=!!mesh.count}
  previous=next;lastCount='10K × '+pools['10'].mesh.count+'　30K × '+pools['30'].mesh.count;return lastCount;
 }
 return {sites,update}
}

// Scene assets are optional and independent of the user's stored horse.
export async function installTokyoScenery(T,loader,scene,host,records,hiddenMatrix,radius){
 const load=async file=>(await loader.loadAsync(new URL('./assets/'+file,import.meta.url).href)).scene;
 const stand=load('Tokyo-v2.glb').then(model=>{
  if(!model.children.length)throw Error('Empty grandstand');
  model.scale.set(440/240,1,1);
  model.position.set(0,.22,11);
  const old=host.children.slice();
  host.add(model);
  for(const child of old)child.visible=false;
 }).catch(e=>console.warn('東京スタンドは従来表示を使用',e));
 const trees=Promise.all([load('Keyaki-10K.glb'),load('Keyaki-30K.glb')]).then(([mid,near])=>{
  const extra=[-165,-95,-44,42,127,195,221].map((x,i)=>({
   keyakiScale:.93,keyakiAngle:i*2.2,meshes:[],index:0,originalMatrices:[],
   hidden:false,holdUntil:0,center:new T.Vector3(x,8,radius+62),radius:10
  }));
  for(const [i,{x,z,scale}] of infieldSites().entries()){
   extra.push({infield:true,keyakiScale:scale,keyakiAngle:i*2.4,groundY:.445,
    meshes:[],index:0,originalMatrices:[],hidden:false,holdUntil:0,
    center:new T.Vector3(x,.445+7*scale,z),radius:10*scale});
  }
  const system=makeTrees(T,scene,records.concat(extra),hiddenMatrix,{'10':mid.children[0],'30':near.children[0]});
  records.push(...extra);
  return system;
 }).catch(e=>console.warn('東京の樹木は従来表示を使用',e));
 return (await Promise.all([stand,trees]))[1];
}
