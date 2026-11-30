import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCameraActive,finishCameraPose,finishCameraWinner,finishCameraText} from '../race-broadcast-plan.mjs';
test('finish shot activates 45m before the line and stays active after crossing',()=>{
 assert.equal(finishCameraActive(2400,2354.99),false);assert.equal(finishCameraActive(2400,2355),true);assert.equal(finishCameraActive(2400,2410),true);
});
test('fixed goal-plane eye and exact lateral alignment at crossing in both directions',()=>{
 for(const angle of [0,.4,Math.PI/2,Math.PI,5.6])for(const outerSign of [1,-1])for(const aspect of [.35,.5,1,1.7,2.4])for(const width of [20,31,41]){
  const g={x:121,y:3,z:84},t={x:Math.cos(angle),z:Math.sin(angle)};
  const pose=remaining=>finishCameraPose({goal:g,tangent:t,width,aspect,remaining,outerSign});
  const first=pose(45);
  for(const remaining of [45,35,20,10,6,3,0,-4,-90]){
   const q=pose(remaining);
   assert.deepEqual(q.eye,first.eye);
   const d=(q.eye.x-g.x)*t.x+(q.eye.z-g.z)*t.z;
   assert.ok(Math.abs(d)<1e-9);
   assert.ok(((q.eye.x-g.x)*(-t.z)+(q.eye.z-g.z)*t.x)*outerSign>width/2);
   assert.ok(q.fov>=42&&q.fov<=100);
   assert.ok(Math.abs((q.target.x-g.x)*t.x+(q.target.z-g.z)*t.z-q.pan)<1e-9);
   if(remaining<=6){assert.equal(q.pan,0);assert.equal(q.target.x,g.x);assert.equal(q.target.z,g.z)}
  }
 }
});
test('winner is earliest completed finish time, not current run-out position',()=>{
 const h=[{number:2,name:'B',finished:true,finishTime:100.05,distance:2400,postDistance:12},{number:1,name:'A',finished:true,finishTime:100.01,distance:2400,postDistance:6},{number:3,name:'C',finished:false,finishTime:null,distance:2399}];
 assert.equal(finishCameraText(h),'1着 1番 A');assert.equal(finishCameraWinner(h)[0].number,1);
 h[0].finishTime=100.01;assert.equal(finishCameraText(h),'同着 1番 A / 2番 B');
 assert.equal(finishCameraText([h[2]]),'決勝線・真横カメラ');
});

test('finish camera preserves preceding eye height without altering position along goal plane or lens',()=>{
 const goal={x:121,y:3,z:84},tangent={x:1,z:0};
 for(const outerSign of [1,-1])for(const aspect of [.35,.5,1,1.7,2.4])for(const eyeY of [3.15,5.4,7.75,9.2]){
  let inherited=eyeY;
  for(const remaining of [45,35,20,6,3,0,-4,-90]){
   const input={goal,tangent,width:31,aspect,remaining,outerSign};
   const before=finishCameraPose(input),after=finishCameraPose({...input,eyeY:inherited});
   assert.equal(after.eye.y,eyeY);assert.equal(after.eye.x,before.eye.x);assert.equal(after.eye.z,before.eye.z);assert.equal(after.fov,before.fov);assert.deepEqual(after.target,before.target);assert.equal(after.pan,before.pan);
   inherited=after.eye.y;
  }
 }
 const input={goal,tangent,width:31,remaining:0};
 assert.equal(finishCameraPose({...input,eyeY:null}).eye.y,goal.y+5.5);
 assert.equal(finishCameraPose({...input,eyeY:NaN}).eye.y,goal.y+5.5);
});
