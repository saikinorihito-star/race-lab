import {readFileSync} from 'node:fs';
import {checkFeed} from '../race-turf-cards.mjs';
const cards=checkFeed(JSON.parse(readFileSync(process.argv[2],'utf8')));
console.log('Validated',cards.length,'JRA turf cards');
