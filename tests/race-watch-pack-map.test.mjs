import test from 'node:test';
import assert from 'node:assert/strict';
import {packMapCoordinates} from '../race-watch-pack-map.mjs';
const horse=(number,distance,lateral,width=36,postDistance=0)=>({number,distance,lane:width/2-lateral,width,postDistance});
const map=(horses,w=390,h=54)=>packMapCoordinates(horses,w,h,x=>x.width);
test('occupied inner band uses both upper and lower map, preserving lane order',()=>{
 for(const width of [24,28,31,36,41])for(const h of [44,54,70])for(const w of [320,390,430]){
  const horses=Array.from({length:18},(_,i)=>horse(i+1,100+i,1+i*.32,width));
  const {points,spread}=map(horses,w,h);assert.equal(spread,17);
  assert.equal(points.length,18);assert.ok(Math.abs(points[0].y-10)<1e-8);
  assert.ok(Math.abs(points.at(-1).y-(h-10))<1e-8);
  for(let i=1;i<points.length;i++){assert.ok(points[i].x>points[i-1].x);assert.ok(points[i].y>points[i-1].y)}
 }
});
test('overlapping runners remain overlapping; small lateral changes are not exaggerated',()=>{
 const {points}=map([horse(1,100,2),horse(2,100,2),horse(3,100,2.1)]);
 assert.equal(points.find(p=>p.horse.number===1).x,points.find(p=>p.horse.number===2).x);
 assert.equal(points.find(p=>p.horse.number===1).y,points.find(p=>p.horse.number===2).y);
 assert.ok(Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y))<1);
});
test('actual relative rail positions and post-finish progress survive width changes',()=>{
 const {points,spread}=map([horse(1,2400,2,24,10),horse(2,2400,2,41,5)]);
 assert.equal(spread,5);assert.equal(points[0].y,points[1].y);
 assert.ok(points[0].x<points[1].x);
 assert.equal(map([]).points.length,0);
});

test('right-handed venue map mirrors only x and keeps leader left, including post-finish',()=>{
 for(const w of [320,390,430,874,1280])for(const h of [44,54,62])for(const spread of [0,5,40,120,400]){
  const horses=Array.from({length:18},(_,i)=>horse(i+1,100+spread*i/17,2+i*.3,30,i===17?2:0));
  const a=packMapCoordinates(horses,w,h,x=>x.width,'ltr'),b=packMapCoordinates(horses,w,h,x=>x.width,'rtl');
  assert.equal(a.spread,b.spread);
  for(let i=0;i<a.points.length;i++){assert.equal(a.points[i].horse,b.points[i].horse);assert.equal(a.points[i].y,b.points[i].y);assert.ok(Math.abs(a.points[i].x+b.points[i].x-w)<1e-8);assert.ok(b.points[i].x>=12&&b.points[i].x<=w-12);}
  assert.ok(b.points.at(-1).x<b.points[0].x);
 }
});
