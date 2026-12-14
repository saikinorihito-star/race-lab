import assert from 'node:assert/strict'
import {installTokyoScenery,makeTrees,pickTrees} from '../tokyo-scenery.mjs'
const items=[30,20,35,120,61,180].map(dist=>({dist,inFrame:true}));
assert.deepEqual([...pickTrees(items,'auto').values()],['30','10','10','10'])
assert.equal(pickTrees(items,'base').size,0)
assert.equal(pickTrees([{dist:148,inFrame:true,prev:'10'}],'auto').size,1)
assert.equal(pickTrees([{dist:148,inFrame:true}],'auto').size,0)
assert.equal(pickTrees([{dist:22,inFrame:false},{dist:20,inFrame:true,hidden:true}],'auto').size,0)
class Batch{instanceMatrix={};setMatrixAt(i,m){this[i]=m}}
class Object3D{position={set(){}};rotation={};scale={setScalar(){}};updateMatrix(){}}
class Frustum{setFromProjectionMatrix(){} intersectsSphere(){return true}}
const THREE={Object3D,Frustum,InstancedMesh:Batch,Sphere:class{},Matrix4:class{multiplyMatrices(){}}};
const o={geometry:{computeBoundingBox(){},boundingBox:{min:{y:-1},max:{y:1}}}},meshes=[new Batch(),new Batch(),new Batch()]
const src={keyakiScale:1,index:0,originalMatrices:['a','b','c'],meshes,center:{x:12,z:10}},pools=[];
const system=makeTrees(THREE,{add(m){pools.push(m)}},[src],'off',{10:o,30:o});
let d=30;const cam={updateMatrixWorld(){},position:{distanceTo(){return d}}}
system.update(0,cam,'auto');assert.deepEqual(pools.map(p=>p.count),[0,1]);assert.equal(meshes[0][0],'off')
d=90;system.update(150,cam,'auto');assert.deepEqual(pools.map(p=>p.count),[1,0])
src.hidden=true;system.update(151,cam,'auto');assert.deepEqual(pools.map(p=>p.count),[0,0]);assert.equal(meshes[0][0],'off')
src.hidden=false;system.update(300,cam,'auto');assert.equal(pools[0].count,1)
d=180;system.update(500,cam,'auto');assert.deepEqual(meshes.map(m=>m[0]),['a','b','c'])
console.log('all LOD, visibility and restoration checks passed')
THREE.Vector3=class{constructor(x,y,z){Object.assign(this,{x,y,z})}};
for(const fail of ['none','Tokyo','Keyaki','all']){
 const old={visible:true},stand={children:[{}],scale:{set(){}},position:{set(){}}};
 const host={children:[old],add(c){this.children.push(c)}},records=[];
 const loader={async loadAsync(url){
  if(fail==='all'||url.includes(fail))throw Error('expected offline test');
  return {scene:url.includes('Tokyo')?stand:{children:[o]}};
 }};
 const warn=console.warn;console.warn=()=>{};
 const system=await installTokyoScenery(THREE,loader,{add(){}},host,records,'off',143);
 console.warn=warn;
 assert.equal(old.visible,fail==='all'||fail==='Tokyo');
 assert.equal(!!system,fail==='none'||fail==='Tokyo');
 assert.equal(records.length,system?7:0);
}
console.log('independent scenery fallbacks passed');
