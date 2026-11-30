import test from 'node:test';
import assert from 'node:assert/strict';
import {runnerCullRadius,runnerIntersectsPlanes,createRunnerRenderCull} from '../race-render-efficiency.mjs';
const plane=(x,y,z,c)=>{const l=Math.hypot(x,y,z);return {normal:{x:x/l,y:y/l,z:z/l},constant:c/l}};
const frustum=(aspect,fov)=>{const q=Math.tan(fov*Math.PI/360);return [plane(1,0,-q*aspect,0),plane(-1,0,-q*aspect,0),plane(0,1,-q,0),plane(0,-1,-q,0),plane(0,0,-1,-.15),plane(0,0,1,1000)]};
const fake={Frustum:class{setFromProjectionMatrix(m){this.planes=m.planes}},Matrix4:class{multiplyMatrices(p){this.planes=p.planes;return this}}};
const camera=planes=>({projectionMatrix:{planes},matrixWorldInverse:{},updateMatrixWorld(){}});
const runners=()=>Array.from({length:18},(_,i)=>({root:{position:{x:(i-8.5)*5,y:0,z:-20},scale:{x:1,y:1,z:1},visible:true},cullRadius:7,gaitTime:1,mixer:{time:0,setTime(x){this.time=x}}}));
test('missing bounds fail open; normalized bounds are conservatively padded',()=>{
 assert.equal(runnerCullRadius(null),Infinity);
 assert.equal(runnerCullRadius({min:[],max:[]}),Infinity);
 assert.ok(runnerCullRadius({min:[-1,0,-2],max:[1,2.45,2]})>=6);
 assert.equal(runnerIntersectsPlanes(frustum(.5,40),{x:200,y:0,z:20},Infinity),true);
});
test('screen edge: sampled points inside the padded sphere are never falsely culled',()=>{
 for(const aspect of [.35,.5,1,1.7,2.4])for(const fov of [25,40,55,85,113])for(let x=-100;x<=100;x+=4)for(let z=-100;z<=20;z+=5){
  const planes=frustum(aspect,fov),center={x,y:0,z};
  if(!runnerIntersectsPlanes(planes,center,7))for(let j=0;j<16;j++){
   const ang=j*Math.PI/8,p={x:x+Math.cos(ang)*5,y:1,z:z+Math.sin(ang)*5};
   assert.ok(!planes.every(q=>q.normal.x*p.x+q.normal.y*p.y+q.normal.z*p.z+q.constant>=0));
  }
 }
});
test('main and feed passes, camera cut, absolute animation time and disabled baseline',()=>{
 const list=runners(),c=createRunnerRenderCull(fake),main=camera(frustum(.6,40));
 assert.deepEqual(c.begin(main,list),{total:18,visible:4,sampled:4});
 const prior=list.map(x=>x.root.visible);
 const restore=c.feed(camera(frustum(3,65)),list);
 assert.ok(c.snapshot().feed.visible>=4);restore();
 assert.deepEqual(list.map(x=>x.root.visible),prior);
 list.forEach(x=>x.gaitTime=2);
 assert.equal(c.begin(camera(frustum(5,90)),list).sampled,18);
 assert.ok(list.every(x=>x.root.visible&&x.mixer.time===2));
 const baseline=createRunnerRenderCull(fake,{enabled:false});list.forEach(x=>x.gaitTime=3);
 assert.equal(baseline.begin(main,list).sampled,18);
});
test('telemetry uses a measured time window and resets on visibility changes',()=>{
 const c=createRunnerRenderCull(fake);
 for(let i=0;i<74;i++)c.record(i*17,{calls:100,triangles:500});
 assert.ok(c.snapshot().window.fps>58);
 assert.equal(c.snapshot().window.averageMainTriangles,500);
 c.reset();assert.equal(c.snapshot().window,null);
});
