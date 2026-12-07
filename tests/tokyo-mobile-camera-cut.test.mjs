import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const tokyo=readFileSync(new URL('../tokyo-turf-a-elevation-rebuild.html',import.meta.url),'utf8'),right=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
test('both viewers use shared continuous camera and no screenshot cut',()=>{assert.match(tokyo,/applyBroadcastCameraShot\(shot,time,dt,camera18CutPending\)/);assert.match(tokyo,/broadcastFlow\.update/);assert.match(right,/applyFlowingBroadcast\(\{eye,target,fov:plan.fov,focusType:plan.focusType\},dt\)/);assert.match(right,/applyFlowingBroadcast\(pose,dt,remaining\)/);assert.doesNotMatch(tokyo,/function captureBroadcastTransitionFrame|function broadcastTransitionMode/);});
