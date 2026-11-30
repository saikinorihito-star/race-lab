import test from 'node:test';import assert from 'node:assert/strict';
import {batchSeed,createBatchTotals,addBatchResult,summarizeBatch,runBatchRace} from '../race-batch-core.mjs';
test('aggregates wins and top-three rates over completed runs',()=>{
 const t=createBatchTotals({ratings:[{name:'A'},{name:'B'},{name:'C'},{name:'D'}]});
 addBatchResult(t,[1,2,3,4].map((number,i)=>({number,time:100+i})));
 addBatchResult(t,[2,4,1,3].map((number,i)=>({number,time:102+i})));
 const r=summarizeBatch(t);assert.equal(r.completed,2);assert.equal(r.averageWinningTime,101);
 assert.equal(r.rows.reduce((s,h)=>s+h.wins,0),2);assert.equal(r.rows.reduce((s,h)=>s+h.top3,0),6);
 assert.equal(r.rows.find(h=>h.number===1).averageRank,2);
 assert.throws(()=>addBatchResult(t,[1,1,2,3].map(number=>({number,time:100}))));
});
test('seed sequence is reproducible and wraps without duplicate seeds',()=>{assert.equal(batchSeed(999999,1,'real'),1);assert.equal(batchSeed(7,10,'standard'),7);assert.equal(new Set(Array.from({length:1000},(_,i)=>batchSeed(999500,i,'real'))).size,1000)});
