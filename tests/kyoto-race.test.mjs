import test from 'node:test';
import assert from 'node:assert/strict';
import {createKyotoRace,officialFieldCapacity} from '../kyoto-race-engine.mjs';
import {makeRoute} from '../kyoto-course.mjs';
for(const [rail,key] of [['A','2400'],['D','3000'],['A','1600-outer'],['D','1100'],['A','3200'],['C','2000-outer']])test('Kyoto full field '+rail+' '+key,()=>{const r=createKyotoRace({rail,courseKey:key,count:officialFieldCapacity(makeRoute(key,rail)),seed:47,mode:'real',pace:'auto',going:'good'});let ticks=0;while(!r.finished&&ticks<24000){r.step();ticks++;if(ticks%30===0)for(const h of r.horses){const p=r.position(h);assert.ok([p.x,p.y,p.z,h.speed].every(Number.isFinite));assert.ok(p.outward>=0&&p.outward<=p.width);}}assert.ok(r.finished);assert.equal(r.result().length,r.count);});
