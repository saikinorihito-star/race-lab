import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeFrames,summarizeMs,percentChange} from '../scripts/perf-metrics.mjs';
test('timing report gives a true median and a nearest-rank p95',()=>{
 const input=[40,17,16,15];
 assert.deepEqual(summarizeMs(input),{count:4,meanMs:22,medianMs:16.5,p95Ms:40,maxMs:40});
 assert.deepEqual(input,[40,17,16,15]);
 assert.equal(summarizeMs([7]).medianMs,7);
 assert.equal(summarizeMs(Array.from({length:20},(_,i)=>i+1)).p95Ms,19);
});
test('browser frame report uses total elapsed time, not average per-frame FPS',()=>{
 const s=summarizeFrames([20,20,20,40]);
 assert.equal(s.avgFps,40);
 assert.equal(s.over33msPct,25);
});
test('reject invalid samples and distinguish a slowdown from a speedup',()=>{
 assert.throws(()=>summarizeMs([]));
 assert.throws(()=>summarizeMs([Infinity]));
 assert.throws(()=>summarizeMs([-1]));
 assert.throws(()=>summarizeFrames([0]));
 assert.throws(()=>percentChange(0,50));
 assert.equal(percentChange(100,110),10);
 assert.equal(percentChange(100,90),-10);
});
