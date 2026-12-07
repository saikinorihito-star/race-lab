import test from 'node:test';
import assert from 'node:assert/strict';
import {createKyotoRace,officialFieldCapacity} from '../kyoto-race-engine.mjs';
import {makeRoute} from '../kyoto-course.mjs';
for(const [rail,key] of [["A","1100"],["A","1200"],["A","1400"],["A","1400-outer"],["A","1600"],["A","1600-outer"],["A","1800"],["A","2000"],["A","2000-outer"],["A","2200"],["A","2400"],["A","3000"],["A","3200"],["D","3000"],["D","1100"],["C","2000-outer"],["B","1600"],["D","2400"]])test('Kyoto full field '+rail+' '+key,()=>{const r=createKyotoRace({rail,courseKey:key,count:officialFieldCapacity(makeRoute(key,rail)),seed:47,mode:'real',pace:'auto',going:'good'});let ticks=0;while(!r.finished&&ticks<24000){r.step();ticks++;if(ticks%30===0)for(const h of r.horses){const p=r.position(h);assert.ok([p.x,p.y,p.z,h.speed].every(Number.isFinite));assert.ok(p.outward>=0&&p.outward<=p.width);}}assert.ok(r.finished);assert.equal(r.result().length,r.count);});

import {COURSE_KEYS,RAILS} from '../kyoto-course.mjs';
import {auditNakayamaRace,auditOptions} from './nakayama-race-audit.mjs';
for(const rail of Object.keys(RAILS))for(const courseKey of COURSE_KEYS)test('Kyoto strict full-field audit '+rail+' '+courseKey,()=>{const distance=parseInt(courseKey,10),count=officialFieldCapacity(makeRoute(courseKey,rail)),x=auditNakayamaRace({...auditOptions(rail,distance,47),courseKey,count},createKyotoRace);assert.equal(x.done,count);assert.ok(x.finished);for(const k of ['body','worldBody','railBad','low','stop','nonfinite','back','delay','sideBad'])assert.equal(x[k],0,JSON.stringify({courseKey,k,...x}));});
