import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

const html=readFileSync(new URL('../tokyo-turf-a-elevation-rebuild.html',import.meta.url),'utf8');
const controller=html.slice(html.indexOf('const BROADCAST_PAN_MS='),html.indexOf('const camera18Follow='));
class V {
 constructor(x,y,z){ this.x=x;this.y=y;this.z=z; }
 clone(){return new V(this.x,this.y,this.z);}
 copy(v){Object.assign(this,v);return this;}
 sub(v){return this.addScaledVector(v,-1);}
 addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}
 dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;}
 length(){return Math.hypot(this.x,this.y,this.z);}
 distanceTo(v){return this.clone().sub(v).length();}
}
const pose=(id,x,fov=44)=>({broadcastShotId:id,eye:new V(x,6,0),target:new V(x,2,20),fov,focusNumbers:[3]});
function harness(){
 let copied=0,read=0,allocated=0,projections=0;
 const canvas={hidden:true,style:{},setAttribute(){},getContext(){return {
  clearRect(){},drawImage(){copied++;},getImageData(){read++;return {data:[30,60,90,255]};}
 };}};
 const camera={position:new V(0,6,0),fov:40,updateProjectionMatrix(){projections++}};
 const ctx=createContext({camera,controls:{target:new V(0,2,20)},broadcastCameraLabel:{},
  broadcastTransition:null,broadcastTransitionCanvas:null,broadcastTracking:null,lastBroadcastShotId:'lead',
  stage:{appendChild(){}},document:{createElement(){allocated++;return canvas;}},
  renderer:{domElement:{width:800,height:600}}});
 runInContext(controller,ctx);
 return {ctx,camera,canvas,projectionCount:()=>projections,counts:()=>[allocated,copied,read],
  step(shot,time,mobile,force=false){
   ctx.applyBroadcastCameraShot(shot,time,.016,force,!mobile);
   ctx.captureBroadcastTransitionFrame();
  }};
}
test('mobile distant cuts switch in the current frame without copying or reading WebGL pixels',()=>{
 assert.match(html,/applyBroadcastCameraShot\(shot,time,dt,camera18CutPending,!mobileRaceDevice\)/);
 const h=harness();
 for(const [i,x] of [80,160,10].entries()){
  h.step(pose('shot'+i,x),1000+i*16,true);
  assert.equal(h.camera.position.x,x);
  assert.equal(h.camera.fov,44);
  assert.equal(h.ctx.lastBroadcastShotId,'shot'+i);
  assert.equal(h.ctx.broadcastTransition,null);
 }
 assert.deepEqual(h.counts(),[0,0,0]);
});
test('nearby mobile cameras still pan and finish entry stays immediate',()=>{
 const h=harness();
 h.step(pose('near',6),1000,true);
 assert.equal(h.camera.position.x,0);
 h.step(pose('near',6),1340,true);
 assert.equal(h.camera.position.x,3);
 assert.equal(h.camera.fov,42);
 h.step(pose('finish-line',100,36),1356,true);
 assert.equal(h.camera.position.x,100);
 assert.equal(h.camera.fov,36);
 assert.equal(h.ctx.broadcastTransition,null);
 assert.deepEqual(h.counts(),[0,0,0]);
});
test('desktop distant cuts retain the dissolve and seek clears the overlay',()=>{
 const h=harness();
 h.step(pose('wide',80),1000,false);
 assert.equal(h.camera.position.x,0);
 assert.deepEqual(h.counts(),[1,1,1]);
 h.step(pose('wide',80),1016,false);
 assert.equal(h.camera.position.x,80);
 assert.equal(h.canvas.hidden,false);
 h.step(pose('seek',125),1032,false,true);
 assert.equal(h.camera.position.x,125);
 assert.equal(h.canvas.hidden,true);
 assert.deepEqual(h.counts(),[1,1,1]);
});

test('unchanged field of view does not rebuild the projection matrix',()=>{
 const h=harness();
 h.step(pose('first',80,44),1000,true,true);
 assert.equal(h.projectionCount(),1);
 for(let i=1;i<=60;i++)h.step(pose('first',80+i*.1,44),1000+i*16,true);
 assert.equal(h.projectionCount(),1);
 h.step(pose('second',160,42),2000,true,true);
 assert.equal(h.projectionCount(),2);
 h.step(pose('finish-line',100,36),2016,true);
 assert.equal(h.projectionCount(),3);
});
