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

test('role rates use horse-starts, and missing telemetry stays missing',()=>{
 const t=createBatchTotals({ratings:[{name:'A',role:'逃げ'},{name:'B',role:'差し'},{name:'C',role:'差し'},{name:'D',role:'先行'}]});
 addBatchResult(t,[{number:1,time:100,traffic:0,passes:0},{number:2,time:101,traffic:8,passes:2},{number:3,time:102,traffic:12,passes:4},{number:4,time:103}]);
 addBatchResult(t,[{number:3,time:100,traffic:4,passes:1},{number:2,time:101,traffic:6,passes:3},{number:4,time:102},{number:1,time:103,traffic:2,passes:1}]);
 const r=summarizeBatch(t),g=r.roles.find(x=>x.role==='差し'),a=r.rows.find(x=>x.number===1),d=r.rows.find(x=>x.number===4);
 assert.equal(g.horseStarts,4);assert.equal(g.wins,1);assert.equal(g.winRate,25);assert.equal(g.top3Rate,100);assert.equal(g.averageRank,2);assert.equal(g.averageTraffic,7.5);assert.equal(g.averagePassAttempts,2.5);
 assert.equal(a.averageTraffic,1);assert.equal(a.averagePassAttempts,.5);assert.equal(d.averageTraffic,null);assert.equal(d.averagePassAttempts,null);
 assert.equal(r.roles.reduce((s,x)=>s+x.horseStarts,0),8);assert.equal(r.roles.reduce((s,x)=>s+x.wins,0),2);
 assert.equal(summarizeBatch(createBatchTotals({ratings:[{name:'A'},{name:'B'}]})).roles.length,0);
});

test('passing diagnostics aggregate completed races only',()=>{
 const t=createBatchTotals({ratings:[{name:'A'},{name:'B'}]});const r=[{number:1,time:100},{number:2,time:101}];
 addBatchResult(t,r,{evaluations:5,chosen:2,noChoice:3,innerCorridor:6,trackLimit:3});addBatchResult(t,r,{evaluations:2,chosen:1,noChoice:1,innerCorridor:4,lowBenefit:2});
 const d=summarizeBatch(t).passDiagnostics;assert.equal(d.evaluations,7);assert.equal(d.chosen,3);assert.equal(d.noChoice,4);assert.equal(d.innerCorridor,10);assert.equal(d.trackLimit,3);assert.equal(d.lowBenefit,2);
});
