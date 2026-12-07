import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../kyoto-course.mjs';
for(const rail of Object.keys(g.RAILS))for(const key of g.COURSE_KEYS)test('Kyoto '+rail+' '+key,()=>{const r=g.makeRoute(key,rail);assert.equal(g.startCapacity(r),g.officialFieldCapacity(r));assert.ok(Math.abs(r.legs.reduce((a,b)=>a+b.length,0)-r.distance)<1e-6);const m=g.measureRoute(r,0,2);assert.ok(Math.abs(m.extra)<5);let a=g.routeAt(r,0);for(let d=1;d<=r.distance;d++){const b=g.routeAt(r,d);assert.ok(Math.hypot(a.x-b.x,a.z-b.z,b.y-a.y)<2);a=b;}const p=g.at(r.finalKind,0,rail);assert.ok(Math.hypot(a.x-p.x,a.z-p.z)<.01);});

test('Kyoto A first third corner approx 200m/400m from long race starts',()=>{for(const [d,expected] of [[3000,200],[3200,400]])assert.ok(Math.abs(g.SECTIONS.split-(2*g.RAILS.A.outerLap-d)-expected)<10);});
