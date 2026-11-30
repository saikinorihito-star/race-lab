import test from 'node:test';
import assert from 'node:assert/strict';
import {setMixerTimeIfChanged,frameDeltaAfterVisibility} from '../race-render-efficiency.mjs';
const makeMixer=()=>({time:0,calls:0,setTime(t){this.time=t;this.calls++}});
test('identical stationary pose is sampled only once per mixer',()=>{
 const mixers=Array.from({length:18},makeMixer);
 for(let frame=0;frame<600;frame++)for(const m of mixers)setMixerTimeIfChanged(m,0);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),18);
 for(const m of mixers)setMixerTimeIfChanged(m,1.5);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),36);
 for(const m of mixers)setMixerTimeIfChanged(m,0);
 assert.equal(mixers.reduce((s,m)=>s+m.calls,0),54);
 assert.equal(setMixerTimeIfChanged(makeMixer(),0),true);
});
test('external mixer time changes and distinct frames invalidate the sample',()=>{
 const m=makeMixer();assert.equal(setMixerTimeIfChanged(m,1),true);assert.equal(setMixerTimeIfChanged(m,1),false);
 m.time=2;assert.equal(setMixerTimeIfChanged(m,1),true);
 assert.equal(setMixerTimeIfChanged(m,1.000001),true);assert.equal(m.calls,3);
 assert.equal(setMixerTimeIfChanged(m,NaN),false);
});
test('hidden interval never becomes a resumed physics delta',()=>{
 assert.equal(frameDeltaAfterVisibility(100,999999,.1,true),0);
 assert.equal(frameDeltaAfterVisibility(100,999999,.1),.1);
 assert.equal(frameDeltaAfterVisibility(100,90,.1),0);
 assert.equal(frameDeltaAfterVisibility(100,116,.1),.016);
});
