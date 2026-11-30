import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCameraActive,finishCameraPose,finishCameraEntry,blendFinishCameraPose,frameFinishLeader,finishLeaderEnvelope,finishProjection,finishCameraWinner,finishCameraText} from '../race-broadcast-plan.mjs';
test('finish activation and winner',()=>{
 assert.equal(finishCameraActive(2400,2354.99),false);assert.equal(finishCameraActive(2400,2355),true);assert.equal(finishCameraActive(2400,2410),true);
 const h=[{number:2,name:'B',finished:true,finishTime:100.05},{number:1,name:'A',finished:true,finishTime:100.01}];
 assert.equal(finishCameraText(h),'1着 1番 A');assert.equal(finishCameraWinner(h)[0].number,1);
 h[0].finishTime=100.01;assert.equal(finishCameraText(h),'同着 1番 A / 2番 B');
});
test('approach stays continuous, preserves height, fixes the lateral camera by 8m',()=>{
 for(const angle of [0,.4,Math.PI/2,Math.PI,5.6])for(const sign of [1,-1])for(const aspect of [.35,.5,1,1.7,2.4])for(const width of [20,31,41])for(const eyeY of [3.15,5.4,7.75]){
  const g={x:121,y:3,z:84},t={x:Math.cos(angle),z:Math.sin(angle)},o={x:-t.z*sign,z:t.x*sign};
  const tracking=r=>({eye:{x:g.x+t.x*(15.5-r)+o.x*8.5,y:eyeY,z:g.z+t.z*(15.5-r)+o.z*8.5},target:{x:g.x-t.x*r,y:g.y+1.55,z:g.z-t.z*r},fov:40});
  const fixed=r=>finishCameraPose({goal:g,tangent:t,width,aspect,remaining:r,outerSign:sign,eyeY});
  const first=tracking(45),previous={eye:{...first.eye,x:first.eye.x-.8},target:{...first.target,x:first.target.x-.5},fov:39};
  const entry=finishCameraEntry(first,previous,45);
  assert.ok(entry);
  const get=r=>blendFinishCameraPose({tracking:tracking(r),fixed:fixed(r),remaining:r,entry});
  const initial=get(45);assert.deepEqual(initial.eye,previous.eye);assert.deepEqual(initial.target,previous.target);assert.equal(initial.fov,39);
  let last=initial;
  for(let i=1;i<=450;i++){
   const r=45-i/10,p=get(r);
   assert.equal(p.eye.y,eyeY);assert.ok(Number.isFinite(p.fov)&&p.fov>=18&&p.fov<=85);
   assert.ok(Math.hypot(p.eye.x-last.eye.x,p.eye.z-last.eye.z)<.4);
   assert.ok(Math.abs(p.fov-last.fov)<1);
   if(r<=8){assert.deepEqual(p.eye,fixed(0).eye);assert.equal(p.blend,1);}
   last=p;
  }
  for(const r of [0,-5,-90]){
   const p=get(r);assert.deepEqual(p.eye,fixed(0).eye);assert.equal(p.target.x,g.x);assert.equal(p.target.z,g.z);
   assert.ok(Math.abs((p.eye.x-g.x)*t.x+(p.eye.z-g.z)*t.z)<1e-9);
   assert.ok(Math.abs(Math.hypot(p.eye.x-g.x,p.eye.z-g.z)-width/2-8.5)<1e-9);
  }
 }
});
test('seek and direct camera entry stay finite without inheriting an unrelated camera',()=>{
 const tracking={eye:{x:10,y:3,z:8},target:{x:0,y:1.55,z:0},fov:40};
 assert.equal(finishCameraEntry(tracking,{eye:{x:500,y:50,z:500},target:tracking.target,fov:40},40),null);
 assert.equal(finishCameraEntry(tracking,tracking,8),null);
 for(const remaining of [45,20,8,0,-30]){
  const fixed=finishCameraPose({goal:{x:0,y:0,z:0},tangent:{x:1,z:0},width:31,aspect:.35,remaining});
  const p=blendFinishCameraPose({tracking,fixed,remaining});
  assert.ok([p.eye.x,p.eye.y,p.eye.z,p.target.x,p.target.y,p.target.z,p.fov].every(Number.isFinite));
 }
});
test('full leader envelope stays inside safe frame across finish approach',()=>{
 for(const sign of [1,-1])for(const aspect of [.35,.5,.65,1,1.7,2.4])for(const width of [20,31,41])for(const eyeY of [3.15,5.4,7.75])for(const laneFraction of [-.45,-.22,0,.22,.45])for(const angle of [0,.7,Math.PI,4.7]){
  const goal={x:121,y:0,z:84},tangent={x:Math.cos(angle),z:Math.sin(angle)},o={x:-tangent.z*sign,z:tangent.x*sign};
  const lane=width*laneFraction;
  for(let r=45;r>=0;r-=.5){
   const center={x:goal.x-tangent.x*r+o.x*lane,y:0,z:goal.z-tangent.z*r+o.z*lane};
   const tracking={eye:{x:center.x+tangent.x*15.5+o.x*8.5,y:eyeY,z:center.z+tangent.z*15.5+o.z*8.5},target:{x:center.x,y:1.55,z:center.z},fov:40};
   const fixed=finishCameraPose({goal,tangent,width,aspect,remaining:r,outerSign:sign,eyeY});
   const pose=frameFinishLeader({pose:blendFinishCameraPose({tracking,fixed,remaining:r}),center,tangent,aspect,remaining:r});
   const marks=finishLeaderEnvelope(center,tangent),tan=Math.tan(pose.fov*Math.PI/360);
   for(const p of finishProjection(pose,marks,aspect)){
    assert.ok(p.depth>0);
    assert.ok(Math.abs(p.x/tan)<=.760000001);
    assert.ok(Math.abs(p.y/tan)<=.760000001);
   }
   assert.equal(pose.eye.y,eyeY);
   assert.ok(pose.fov<135,JSON.stringify({aspect,width,eyeY,laneFraction,angle,r,fov:pose.fov}));
   if(r===0){assert.equal(pose.target.x,goal.x);assert.equal(pose.target.z,goal.z);}
  }
 }
});
