import test from 'node:test';
import assert from 'node:assert/strict';
import {leaderCameraAnchor,planRaceBroadcast} from '../race-broadcast-plan.mjs';
test('a clear leader is not pulled backwards by distant runners',()=>{
 for(const gap of [3,5,15,40,100]){
  const horses=[{number:1,distance:500,lane:3},{number:2,distance:500-gap,lane:12},{number:3,distance:500-gap*2,lane:20}];
  const a=leaderCameraAnchor(horses);
  assert.equal(a.distance,500);assert.equal(a.lane,3);assert.equal(a.entries.length,1);
 }
});
test('leader changes are continuous even when leading runners occupy different lanes',()=>{
 let prior=null;
 for(let i=-400;i<=400;i++){
  const d=i/100;
  const horses=[{number:1,distance:500+d/2,lane:1},{number:2,distance:500-d/2,lane:11},{number:3,distance:480,lane:20}];
  const a=leaderCameraAnchor(horses),b=leaderCameraAnchor([...horses].reverse());
  assert.ok(Math.abs(a.lane-b.lane)<1e-10);assert.ok(Math.abs(a.distance-b.distance)<1e-10);
  assert.ok(a.distance<=Math.max(horses[0].distance,horses[1].distance)+1e-10);
  assert.ok(Math.max(horses[0].distance,horses[1].distance)-a.distance<3);
  if(prior){assert.ok(Math.abs(a.lane-prior.lane)<.1);assert.ok(Math.abs(a.distance-prior.distance)<.02)}
  prior=a;
 }
});
test('single runner and post-finish progress retain valid camera anchor',()=>{
 const h={number:1,distance:2400,postDistance:7,lane:4};const a=leaderCameraAnchor([h]);
 assert.equal(a.distance,2407);assert.equal(a.lane,4);assert.equal(a.entries[0].weight,1);
 assert.equal(leaderCameraAnchor([]),null);
});
