import test from 'node:test';
import assert from 'node:assert/strict';
import {captureBrowserFrames} from '../scripts/browser-perf.mjs';

function fakePage(t){
 const values=new Map(),queue=new Map(),listeners=new Set();
 const page={visibilityState:'visible',addEventListener(_,f){listeners.add(f)},removeEventListener(_,f){listeners.delete(f)}};
 let id=0;
 const mocks={document:page,innerWidth:390,innerHeight:844,devicePixelRatio:3,
  requestAnimationFrame(f){queue.set(++id,f);return id},cancelAnimationFrame(n){queue.delete(n)}};
 for(const [key,value] of Object.entries(mocks)){
  values.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{value,configurable:true});
 }
 t.after(()=>{for(const [key,d] of values)d?Object.defineProperty(globalThis,key,d):delete globalThis[key]});
 return {step(ms){for(const [n,f] of [...queue]){queue.delete(n);f(ms)}},
  hide(){page.visibilityState='hidden';for(const f of [...listeners])f()},
  listeners,queue};
}
test('foreground capture excludes warmup and reports reusable intervals',async t=>{
 const page=fakePage(t);
 const result=captureBrowserFrames({revision:'abc',device:'test',scenario:'race',seconds:3,warmupSeconds:1});
 for(let ms=0;ms<=4000;ms+=20)page.step(ms);
 const report=await result;
 assert.equal(report.metrics.count,150);
 assert.equal(report.metrics.avgFps,50);
 assert.deepEqual(report.viewport,{width:390,height:844,dpr:3});
 assert.equal(page.queue.size+page.listeners.size,0);
});
test('backgrounding rejects measurement and removes callbacks',async t=>{
 const page=fakePage(t);
 const result=captureBrowserFrames({revision:'abc',device:'test',scenario:'race'});
 page.step(0);page.hide();
 await assert.rejects(result,/background/);
 assert.equal(page.queue.size+page.listeners.size,0);
});
