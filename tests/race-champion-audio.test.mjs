import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fetchChampionRun,CHAMPION_NAME,CHAMPION_BYTES,CHAMPION_SHA256} from '../race-champion-audio.mjs';
test('original source metadata and missing audio retry',async()=>{const old=globalThis.fetch;let calls=0;try{globalThis.fetch=async(url,opts)=>{assert.equal(url,'./'+CHAMPION_NAME);assert.equal(opts.cache,'no-cache');calls++;return {ok:false}};assert.equal(await fetchChampionRun(),null);assert.equal(await fetchChampionRun(),null);assert.equal(calls,2);assert.equal(CHAMPION_BYTES,197612);assert.match(CHAMPION_SHA256,/^[0-9a-f]{64}$/);}finally{globalThis.fetch=old}});
test('if original MP3 is present its bytes must match the approved recording',()=>{let bytes;try{bytes=readFileSync(new URL('../'+CHAMPION_NAME,import.meta.url))}catch(e){if(e.code==='ENOENT')return;throw e}assert.equal(bytes.length,CHAMPION_BYTES);assert.equal(createHash('sha256').update(bytes).digest('hex'),CHAMPION_SHA256)});
test('both viewers use the shared original track and 10 percent initial volume',()=>{for(const [file,id] of [['tokyo-turf-a-elevation-rebuild.html','raceBgmVolume'],['nakayama-course-preview.html','watchBgmVolume']]){const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');assert.match(html,/race-champion-audio\.mjs\?v=2/);assert.match(html,new RegExp('id="'+id+'"[^>]*value="10"'));assert.match(html,/fetchChampionRun\(\)/);}});
