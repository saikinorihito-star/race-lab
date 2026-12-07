import * as geometry from './kyoto-course.mjs?v=2';
import {createNakayamaRace,TICK} from './nakayama-race-engine.mjs?v=24';
export {TICK};
export const {officialFieldCapacity,startCapacity,trialFieldCounts}=geometry;
export function createKyotoRace(config={}){return createNakayamaRace({distance:2400,...config},{geometry,startCapacity,trialFieldCounts});}
