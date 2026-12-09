import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sceneryPlan,createNakayamaScenery} from '../nakayama-scenery.mjs';
test('scenery placement is repeatable and stays outside permanent turf and dirt',()=>{
 const a=sceneryPlan(),b=sceneryPlan();
 assert.deepEqual(a.trees,b.trees);assert.ok(a.trees.length>=600);
 assert.deepEqual([...new Set(a.trees.map(t=>t.type))].sort(),[0,1,2]);
 for(const t of a.trees)assert.ok(a.clearance(t.x,t.z)-t.radius>=34);
 for(const p of [...a.buildings,...a.paths,...a.hedges,...a.lawns]){
  const w=p.w+(p.id==='stand'?12:p.id?1:0),d=p.d+(p.id&&p.id!=='stand'?1:0);
  const nx=Math.ceil(w/2),nz=Math.ceil(d/2);
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   assert.ok(a.clearance(p.x-w/2+i*w/nx,p.z-d/2+j*d/nz)>8);
  }
 }
 for(const f of a.flowers)assert.ok(a.clearance(f.x,f.z)-1.5>8);
});
test('scenery instancing is finite, disposable and independent of course selection',()=>{
 class V{constructor(){this.set(0,0,0)}set(x,y,z){Object.assign(this,{x,y,z});return this}}
 class O{constructor(){this.position=new V();this.scale=new V();this.rotation=new V();this.children=[];this.scale.set(1,1,1)}add(x){this.children.push(x)}remove(x){this.children=this.children.filter(y=>x!==y)}updateMatrix(){this.matrix=[this.position.x,this.position.y,this.position.z,this.scale.x,this.scale.y,this.scale.z,this.rotation.y]}}
 class G{dispose(){this.disposed=true}}
 class I extends O{constructor(g,m,n){super();this.geometry=g;this.material=m;this.count=n;this.instanceMatrix={};this.matrices=[]}setMatrixAt(i,m){this.matrices[i]=m.slice()}computeBoundingBox(){assert.equal(this.matrices.length,this.count);this.boxComputed=true}computeBoundingSphere(){assert.equal(this.matrices.length,this.count);this.sphereComputed=true}dispose(){this.disposed=true}}
 const THREE={Group:O,Object3D:O,MeshStandardMaterial:G,BoxGeometry:G,CylinderGeometry:G,IcosahedronGeometry:G,ConeGeometry:G,InstancedMesh:I};
 for(const relief of [1,3]){
  const scene=new O(),model=createNakayamaScenery(THREE,{scene,groundAt:(x,z)=>-2+Math.sin(x/90)*.3+Math.cos(z/110)*.2,relief});
  const meshes=model.root.children;
  // Tree batches are now spatially partitioned for frustum culling.
  // Keep the original limit for non-tree scenery, and verify each tree
  // batch independently rather than relaxing the overall mesh limit.
  const treeBatches=meshes.filter(m=>m.frustumCulled===true);
  const otherMeshes=meshes.filter(m=>m.frustumCulled!==true);
  const buckets=items=>{
   const counts=new Map();
   for(const t of items){const key=Math.floor(t.x/180)+','+Math.floor(t.z/180);counts.set(key,(counts.get(key)||0)+1)}
   return [...counts.values()].sort((a,b)=>a-b);
  };
  const expected=[...buckets(model.plan.trees),...([0,1,2].flatMap(type=>buckets(model.plan.trees.filter(t=>t.type===type))))].sort((a,b)=>a-b);
  assert.ok(otherMeshes.length<=20);
  assert.deepEqual(treeBatches.map(m=>m.count).sort((a,b)=>a-b),expected);
  assert.equal(treeBatches.reduce((n,m)=>n+m.count,0),2*model.plan.trees.length);
  assert.ok(treeBatches.every(m=>m.boxComputed&&m.sphereComputed&&m.instanceMatrix.needsUpdate));

  assert.ok(meshes.reduce((n,m)=>n+m.count,0)>=2000);
  assert.ok(meshes.every(m=>m.matrices.length===m.count&&m.matrices.every(a=>a.every(Number.isFinite)&&a.slice(3,6).every(x=>x>0))));
  model.dispose();assert.equal(scene.children.length,0);assert.ok(meshes.every(m=>m.disposed&&m.geometry.disposed&&m.material.disposed));
 }
 const html=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
 assert.match(html,/sceneryRelief===relief/);assert.match(html,/ensureScenery\(\)/);assert.match(html,/id="stand"/);
});
