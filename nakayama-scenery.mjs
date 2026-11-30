// Nakayama visual scenery. Approximate model dimensions, not a surveyed site.
// Plan geometry is pure JS so placement can be audited without WebGL.
import {courseStrips,stripEdge,DIRT_SPEC,dirtAt} from './nakayama-course.mjs?v=6';
import {sceneryBuckets,finalizeSceneryBatch} from './race-scenery-batches.mjs?v=1';
export const STAND=Object.freeze({x:82,z:89,width:354,depth:66});
export function sceneryPlan(){
 const samples=courseStrips('A',2).flatMap(s=>s.points);
 const dirt=Array.from({length:499},(_,i)=>dirtAt(DIRT_SPEC.lap*i/499));
 const track=[...samples,...dirt].map(p=>{const o=p.width/2-1;return {x:p.x+p.tz*o,z:p.z-p.tx*o,r:p.width/2}});
 const clearance=(x,z)=>track.reduce((v,p)=>Math.min(v,Math.hypot(x-p.x,z-p.z)-p.r),Infinity);
 let seed=20261129;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const buildings=[{id:'stand',x:STAND.x,z:STAND.z,w:STAND.width,d:STAND.depth,h:27},
 {id:'service-west',x:-151,z:112,w:46,d:32,h:11},
 {id:'service-east',x:310,z:118,w:48,d:36,h:13},
 {id:'rear-west',x:-175,z:172,w:60,d:24,h:8},
 {id:'rear-east',x:259,z:178,w:52,d:28,h:9}];
 const trees=[];
 function tryTree(x,z){
  const type=Math.floor(random()*3),height=7+random()*7,radius=(type===1?.24:.31)*height;
  // Keep foliage outside the course AND all ordinary outside camera positions.
  if(clearance(x,z)<34+radius)return;
  if(buildings.some(b=>Math.abs(x-b.x)<b.w/2+radius+7&&Math.abs(z-b.z)<b.d/2+radius+7))return;
  if(x>-105&&x<270&&z>35&&z<145)return; // unobstructed grandstand frontage
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<(t.radius+radius)*.8))return;
  trees.push({x,z,type,height,radius});
 }
 // Irregular shelterbelts with alternating species; leave the infield open.
 for(let x=-365;x<=570;x+=11)for(const z of [-565,-585,-610])tryTree(x+(random()-.5)*9,z+(random()-.5)*11);
 for(let z=-535;z<=220;z+=13)for(const x of [-365,-392,535,565])tryTree(x+(random()-.5)*12,z+(random()-.5)*10);
 for(let x=-345;x<=530;x+=14)for(const z of [211,238])tryTree(x+(random()-.5)*10,z+(random()-.5)*13);
 // A second, more distant band breaks up the skyline.
 for(let x=-500;x<=680;x+=24)tryTree(x,-670+random()*24);
 const hedges=[];
 for(let x=-88;x<=252;x+=12){if(Math.abs(x)<13)continue;hedges.push({x,z:45,w:8,d:1.7,h:.7});}
 const paths=[{x:82,z:46,w:352,d:5},{x:82,z:133,w:380,d:12},{x:-125,z:88,w:6,d:89},{x:286,z:91,w:7,d:90},
  {x:118,z:-170,w:238,d:3.6},{x:118,z:-215,w:238,d:3.6},{x:0,z:-192.5,w:3.6,d:45},{x:236,z:-192.5,w:3.6,d:45}];
 // A modest, low infield garden, not a claim about surveyed placement.
 // Leave the two live monitors and their grandstand-facing sightlines open.
 const lawns=[{x:55,z:-192.5,w:99,d:34},{x:181,z:-192.5,w:99,d:34}];
 const flowers=[];
 for(const l of lawns)for(let x=l.x-l.w/2+4;x<=l.x+l.w/2-4;x+=4){
  for(const z of [l.z-l.d/2+2,l.z+l.d/2-2])flowers.push({x,z,type:Math.floor(random()*3)});
 }
 return {buildings,trees,hedges,paths,lawns,flowers,clearance};
}
export function createNakayamaScenery(THREE,{scene,groundAt,relief=1}){
 const plan=sceneryPlan(),root=new THREE.Group();root.name='Nakayama scenery';scene.add(root);
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.84,...extra});
 const concrete=mat(0xe2e4de),dark=mat(0x59686b),roof=mat(0xcbd2cf),glass=mat(0x4c8698,{roughness:.24,metalness:.28}),shadow=mat(0x26393e),walk=mat(0xc6c5b8),seat=mat(0x79a5b6),trim=mat(0xf2f2e9),green=mat(0x427744);
 const materials=[concrete,dark,roof,glass,shadow,walk,seat,trim,green];
 const boxGeo=new THREE.BoxGeometry(1,1,1),groups=new Map();
 function box(material,x,y,z,w,h,d){
  if(!groups.has(material))groups.set(material,[]);
  groups.get(material).push([x,y,z,w,h,d]);
 }
 const base=groundAt(STAND.x,STAND.z)*relief,top=base+1.4;
 const x=STAND.x,z=STAND.z,w=STAND.width;
 // Front terraces, full-width glazed concourse, stacked horizontal bands.
 box(concrete,x,base-.4,z,w,3,STAND.depth);
 for(let row=0;row<14;row++){
  const zz=57+row*1.55,yy=top+row*.45;
  const riser=yy-base+.45;
  box(concrete,x,base-.45+riser/2,zz,w-8,riser,1.55);
  for(let block=0;block<12;block++){
   const xx=x-w/2+16+block*29;
   box(row<4?trim:seat,xx,yy+.17,zz,24,.26,.75);
  }
 }
 box(concrete,x,top+8,102,w,5.6,34);
 box(glass,x,top+10.4,83.8,w-8,5.1,.45);
 for(let i=0;i<=44;i++){const xx=x-w/2+4+i*(w-8)/44;box(trim,xx,top+10.4,83.45,.20,5.3,.65);}
 for(let level=0;level<3;level++){
  const yy=top+14+level*3.65;
  box(concrete,x,yy,103,w,3.35,32);
  box(glass,x,yy,86.7,w-9,2.55,.45);
  box(trim,x,yy-1.45,85.8,w+1,.5,2.0);
  for(let i=0;i<=35;i++)box(trim,x-w/2+5+i*(w-10)/35,yy,86.35,.23,2.7,.6);
 }
 // Broad overhanging roof with a dark soffit and repeated supports.
 box(roof,x,top+25.1,91,w+12,1.25,54);
 box(dark,x,top+24.32,91,w+8,.36,52);
 for(let i=0;i<30;i++)box(trim,x-w/2+7+i*(w-14)/29,top+23.8,83,.42,.75,36);
 for(const b of plan.buildings.filter(b=>b.id!=='stand')){
  const y=groundAt(b.x,b.z)*relief;
  box(concrete,b.x,y+b.h/2,b.z,b.w,b.h,b.d);
  box(roof,b.x,y+b.h+.4,b.z,b.w+1,.8,b.d+1);
  box(glass,b.x,y+b.h*.65,b.z-b.d/2-.04,b.w-4,b.h*.35,.25);
  for(let i=0;i<6;i++)box(trim,b.x-b.w/2+2+i*(b.w-4)/5,y+b.h*.65,b.z-b.d/2-.2,.24,b.h*.36,.4);
 }
 for(const p of plan.paths){
  const nx=Math.ceil(p.w/8),nz=Math.ceil(p.d/8),dx=p.w/nx,dz=p.d/nz;
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
   const x=p.x-p.w/2+(ix+.5)*dx,z=p.z-p.d/2+(iz+.5)*dz;
   box(walk,x,groundAt(x,z)*relief+.10,z,dx,.30,dz);
  }
 }
 for(const p of plan.hedges)box(green,p.x,groundAt(p.x,p.z)*relief+p.h/2,p.z,p.w,p.h,p.d);
 const lawn=mat(0x75974c),flowerMats=[mat(0xe4b94d),mat(0xe4d8b2),mat(0xc27083)];
 materials.push(lawn,...flowerMats);
 for(const l of plan.lawns){
  const nx=Math.ceil(l.w/6),nz=Math.ceil(l.d/6),dx=l.w/nx,dz=l.d/nz;
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
   const x=l.x-l.w/2+(ix+.5)*dx,z=l.z-l.d/2+(iz+.5)*dz;
   box(lawn,x,groundAt(x,z)*relief+.08,z,dx,.20,dz);
  }
 }
 for(const f of plan.flowers){
  const y=groundAt(f.x,f.z)*relief;
  box(green,f.x,y+.22,f.z,2.8,.42,.8);box(flowerMats[f.type],f.x,y+.45,f.z,2.55,.16,.64);
 }
 const dummy=new THREE.Object3D();
 for(const [material,items] of groups){
  const mesh=new THREE.InstancedMesh(boxGeo,material,items.length);
  items.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});
  mesh.instanceMatrix.needsUpdate=true;root.add(mesh);
 }
 const trunk=mat(0x665440),foliage=[mat(0x416e3c),mat(0x305e40),mat(0x78934c)];
 materials.push(trunk,...foliage);
 const geometries=[boxGeo,new THREE.CylinderGeometry(.13,.23,1,6),new THREE.IcosahedronGeometry(1,1),new THREE.ConeGeometry(1,1,7),new THREE.IcosahedronGeometry(1,0)];
 for(const bucket of sceneryBuckets(plan.trees)){
  const trunks=new THREE.InstancedMesh(geometries[1],trunk,bucket.entries.length);
  bucket.entries.forEach(({item:t},slot)=>{
   const y=groundAt(t.x,t.z)*relief;
   dummy.position.set(t.x,y+t.height*.24,t.z);dummy.scale.set(1,t.height*.48,1);dummy.updateMatrix();trunks.setMatrixAt(slot,dummy.matrix);
  });
  finalizeSceneryBatch(trunks);root.add(trunks);
 }
 for(let type=0;type<3;type++){
  const items=plan.trees.filter(t=>t.type===type);
  for(const bucket of sceneryBuckets(items)){
   const mesh=new THREE.InstancedMesh(geometries[2+type],foliage[type],bucket.entries.length);
   bucket.entries.forEach(({item:t,index:i},slot)=>{const y=groundAt(t.x,t.z)*relief;dummy.position.set(t.x,y+t.height*.68,t.z);dummy.scale.set(t.radius,type===1?t.height*.78:t.height*.35,t.radius);dummy.rotation.y=(i*.71)%6.28;dummy.updateMatrix();mesh.setMatrixAt(slot,dummy.matrix)});
   finalizeSceneryBatch(mesh);root.add(mesh);
  }
 }
 return {root,plan,dispose(){scene.remove(root);for(const o of root.children)o.dispose?.();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
