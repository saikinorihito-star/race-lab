import test from 'node:test';
import assert from 'node:assert/strict';
import {createBroadcastFlow} from '../race-camera-flow.mjs';
const pose=(angle,x=0,r=20,fov=40)=>({eye:{x:x+r*Math.sin(angle),y:4,z:r*Math.cos(angle)},target:{x,y:1.5,z:0},fov});
const yaw=p=>Math.atan2(p.eye.x-p.target.x,p.eye.z-p.target.z);
const diff=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
test('front to side, rear to front and wraparound use an orbit, not a camera jump',()=>{
 for(const fps of [24,30,60,120])for(const [start,end] of [[0,Math.PI/2],[Math.PI/2,0],[3.1,-3.1],[0,Math.PI]]){
  const flow=createBroadcastFlow(),dt=1/fps;let p=pose(start);
  for(let i=0;i<fps*10;i++){const next=flow.update(p,pose(end,0,32,52),{dt});assert.ok(diff(yaw(next),yaw(p))<=Math.PI/6*dt+1e-9);assert.ok(Math.abs(next.fov-p.fov)<=12*dt+1e-9);assert.ok(Math.hypot(next.eye.x-next.target.x,next.eye.z-next.target.z)>18);p=next;}
  assert.ok(diff(yaw(p),end)<.002);assert.ok(Math.abs(p.fov-52)<.002);
 }
});
test('moving target and distant focus changes remain continuous; seek snaps deliberately',()=>{
 for(const fps of [24,30,60,120])for(const speed of [16,24,48]){
  const flow=createBroadcastFlow(),dt=1/fps;let p=pose(0);
  for(let i=0;i<fps*8;i++){const time=i*dt,d=pose(time<2?0:Math.PI/2,speed*time-(time>=2&&time<4?60:0),time<2?20:34,46),q=flow.update(p,d,{dt});assert.ok(Math.hypot(q.target.x-p.target.x,q.target.y-p.target.y,q.target.z-p.target.z)<=65*dt+1e-8);assert.ok(diff(yaw(q),yaw(p))<=Math.PI/6*dt+1e-8);p=q;}
  const seek=pose(1.4,800);assert.deepEqual(flow.update(p,seek,{dt,force:true}),seek);
 }
});
test('finish entry starts from actual displayed pose and reaches fixed camera at 8m',()=>{
 for(const sign of [-1,1])for(const speed of [16,24,48])for(const fps of [24,30,60,120]){
  const flow=createBroadcastFlow(),dt=1/fps,old=pose(sign*.4,-45),first=pose(sign*.7,-44),fixed=pose(sign*Math.PI/2,0,28,35);
  let p=flow.update(old,first,{dt,remaining:45});assert.deepEqual(p,old);
  for(let remaining=45-speed*dt;remaining>8;remaining-=speed*dt){const u=(45-remaining)/37,d=pose(sign*(.7+u*(Math.PI/2-.7)),-44*(1-u),20+8*u,40-5*u);const q=flow.update(p,d,{dt,remaining});assert.ok([q.eye.x,q.eye.y,q.eye.z,q.target.x,q.fov].every(Number.isFinite));assert.ok(diff(yaw(q),yaw(p))<.15);p=q;}
  assert.deepEqual(flow.update(p,fixed,{dt,remaining:8}),fixed);assert.deepEqual(flow.update(fixed,fixed,{dt,remaining:0}),fixed);
 }
});
test('zero elapsed frame does not move camera',()=>{const flow=createBroadcastFlow(),p=pose(0);assert.deepEqual(flow.update(p,pose(2,90),{dt:0}),p);});

test('focus sweep starts without a jump and moves with the new pack over 3.2 seconds',()=>{for(const fps of [24,30,60,120]){const dt=1/fps,flow=createBroadcastFlow();let p=flow.update(pose(0),pose(0),{force:true,focusKey:'lead'});const before=p;let atHalf;for(let i=0;i<=fps*5;i++){const t=i*dt,q=flow.update(p,pose(0,16*t-40),{dt,focusKey:'midPack'});if(i===0){assert.ok(Math.hypot(q.eye.x-before.eye.x,q.eye.y-before.eye.y,q.eye.z-before.eye.z)<1e-9);assert.deepEqual(q.target,before.target);}if(i===Math.round(1.6*fps))atHalf=q.target.x-16*t;assert.ok(Math.abs(q.target.x-p.target.x)<=65*dt+1e-8);p=q;}assert.ok(atHalf<-12&&atHalf>-32);assert.ok(Math.abs(p.target.x-(80-40))<3);}});

test('return from rear keeps camera radius at least 30m during focus sweep, then eases toward closeup',()=>{const radius=p=>Math.hypot(p.eye.x-p.target.x,p.eye.y-p.target.y,p.eye.z-p.target.z);for(const fps of [24,30,60,120])for(const speed of [16,24,48]){const flow=createBroadcastFlow(),dt=1/fps;let p=flow.update(pose(0,0,33,47),pose(0,0,33,47),{force:true,focusKey:'tailPack'});let previous=radius(p);for(let i=0;i<=fps*8;i++){const t=i*dt;const q=flow.update(p,pose(Math.PI/3,40+speed*t,18,40),{dt,focusKey:'lead'}),r=radius(q);if(t<=3.2)assert.ok(r>=30);assert.ok(Math.abs(r-previous)<=16*dt+1e-8);assert.ok(diff(yaw(q),yaw(p))<=Math.PI/6*dt+1e-8);previous=r;p=q;}assert.ok(Math.abs(radius(p)-Math.hypot(18,2.5))<.1);}});
