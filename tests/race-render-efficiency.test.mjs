import test from 'node:test';
import assert from 'node:assert/strict';
import {setMixerTimeIfChanged,frameDeltaAfterVisibility,raceDefaultDpr,freezeStaticLocalTransforms,cacheStaticWorldTransforms,createVisualFrameCache,captureRunnerVisualState,interpolateRunnerVisualState} from '../race-render-efficiency.mjs';
const makeMixer=()=>({time:0,calls:0,setTime(t){this.time=t;this.calls++}});
test('identical stationary pose is sampled only once per mixer',()=>{
 const mixers=Array.from({length:18},makeMixer);
 for(let frame=0;frame<600;frame++)for(const m of mixers)setMixerTimeIfChanged(m,0);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),18);
 for(const m of mixers)setMixerTimeIfChanged(m,1.5);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),36);
 for(const m of mixers)setMixerTimeIfChanged(m,0);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),54);
 assert.equal(setMixerTimeIfChanged(makeMixer(),0),true);
});
test('external mixer time changes and distinct frames invalidate the sample',()=>{
 const m=makeMixer();assert.equal(setMixerTimeIfChanged(m,1),true);assert.equal(setMixerTimeIfChanged(m,1),false);
 m.time=2;assert.equal(setMixerTimeIfChanged(m,1),true);
 assert.equal(setMixerTimeIfChanged(m,1.000001),true);assert.equal(m.calls,3);
 assert.equal(setMixerTimeIfChanged(m,NaN),false);
});
test('hidden interval never becomes a resumed physics delta',()=>{
 assert.equal(frameDeltaAfterVisibility(100,999999,.1,true),0);
 assert.equal(frameDeltaAfterVisibility(100,999999,.1),.1);
 assert.equal(frameDeltaAfterVisibility(100,90,.1),0);
 assert.equal(frameDeltaAfterVisibility(100,116,.1),.016);
});

test('restore original fixed auto quality without visual resolution loss',()=>{for(const [venue,mobile,original] of [['tokyo',true,1.65],['tokyo',false,2],['nakayama',true,1.4],['nakayama',false,1.7]])assert.equal(raceDefaultDpr(venue,mobile),original);});
test('static local transforms are committed once without blocking world matrix propagation',()=>{const nodes=Array.from({length:100},()=>({matrixAutoUpdate:true,matrixWorldAutoUpdate:true,calls:0,updateMatrix(){this.calls++}}));const root={traverse(fn){nodes.forEach(fn)}};assert.equal(freezeStaticLocalTransforms(root),100);assert.equal(freezeStaticLocalTransforms(root),0);assert.ok(nodes.every(n=>n.calls===1&&!n.matrixAutoUpdate&&n.matrixWorldAutoUpdate));});

test('frame cache samples each horse once and never retains values across frames or seeks',()=>{let calls=0,phase=0;const cache=createVisualFrameCache(i=>({i,x:phase+i}));const original=createVisualFrameCache(i=>{calls++;return {i,x:phase+i}});for(let frame=0;frame<120;frame++){phase=frame;original.begin();for(let pass=0;pass<4;pass++)for(let i=0;i<18;i++)assert.deepEqual(original.get(i),cache.get(i));original.end();}assert.equal(calls,2160);phase=500;assert.equal(original.get(0).x,500);phase=3;assert.equal(original.get(0).x,3);assert.equal(calls,2162);});
test('reuse capture slots without changing values or mutating authoritative runners',()=>{const horses=Array.from({length:18},(_,i)=>({distance:i,lane:2,sideSpeed:0,speed:10,pathDistance:i}));let reuse=null;for(let frame=0;frame<60;frame++){const old=captureRunnerVisualState(horses);reuse=captureRunnerVisualState(horses,reuse);assert.deepEqual(reuse,old);horses.forEach(h=>h.distance+=.25);for(const alpha of [0,.25,.5,.99,1])assert.deepEqual(interpolateRunnerVisualState(horses,reuse,alpha),interpolateRunnerVisualState(horses,old,alpha));}});

// The translation-only graph follows Three r173's forced child propagation.
function graphNode(position=0,parent=null){
 const matrix=x=>({x,clone(){return matrix(this.x)},copy(o){this.x=o.x;return this},equals(o){return this.x===o.x}});
 const n={parent,position,matrix:matrix(0),matrixWorld:matrix(0),matrixAutoUpdate:true,matrixWorldNeedsUpdate:false,children:[],visits:0,visible:true,
  traverse(fn){fn(this);for(const c of this.children)c.traverse(fn)},
  updateMatrix(){this.matrix.x=this.position;this.matrixWorldNeedsUpdate=true},
  updateWorldMatrix(parents){if(parents)this.parent?.updateWorldMatrix(true,false);if(this.matrixAutoUpdate)this.updateMatrix();this.matrixWorld.x=(this.parent?.matrixWorld.x??0)+this.matrix.x;},
  updateMatrixWorld(force){this.visits++;if(this.matrixAutoUpdate)this.updateMatrix();if(force||this.matrixWorldNeedsUpdate){this.updateWorldMatrix(false);this.matrixWorldNeedsUpdate=false;force=true}for(const c of this.children)c.updateMatrixWorld(force);}
 };
 parent?.children.push(n);
 return n;
}
test('unchanged static scenery skips descendants across passes without changing visibility',()=>{
 const scene=graphNode(),scenery=graphNode(2,scene),tree=graphNode(3,scenery),dynamic=graphNode(1,scene);
 cacheStaticWorldTransforms(scenery);assert.equal(tree.matrixWorld.x,5);
 const visits=tree.visits;
 for(let i=0;i<60;i++){tree.visible=i%2===0;dynamic.position=i;scene.updateMatrixWorld(true);scene.updateMatrixWorld(true);}
 assert.equal(tree.visits,visits);
 assert.equal(dynamic.matrixWorld.x,59);
 assert.equal(tree.matrixWorld.x,5);assert.equal(tree.visible,false);
});
test('parent changes, reparenting and course rebuild refresh cached world matrices',()=>{
 const scene=graphNode(10),scenery=graphNode(2,scene),old=graphNode(3,scenery);
 cacheStaticWorldTransforms(scenery);assert.equal(old.matrixWorld.x,15);
 scene.position=12;scene.updateMatrixWorld(true);assert.equal(old.matrixWorld.x,17);
 const newParent=graphNode(-10);scene.children=[];scenery.parent=newParent;newParent.children.push(scenery);
 newParent.updateMatrixWorld(true);assert.equal(old.matrixWorld.x,-5);
 scenery.children=[];const rebuilt=graphNode(50,scenery);
 cacheStaticWorldTransforms(scenery);assert.equal(rebuilt.matrixWorld.x,42);
 scenery.position=3;scenery.updateMatrix();
 cacheStaticWorldTransforms(scenery);assert.equal(rebuilt.matrixWorld.x,43);
});
