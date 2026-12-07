import test from 'node:test';
import assert from 'node:assert/strict';
import {packMapCoordinates,clampTokyoVisualLane,packMapFrameKey} from '../race-watch-pack-map.mjs';
test('interpolated Tokyo model lane and progress yield the same marker at every fractional tick',()=>{
 for(const width of [24,28,31,36,41])for(const speed of [1,1.5,2,3])for(const alpha of [0,.1,.25,.5,.75,.99,1]){
  const horses=Array.from({length:18},(_,i)=>{
   const distance=200+i*.3+speed*alpha/60,postDistance=0,lane=clampTokyoVisualLane(width,width/2-i*.25+alpha*.2);
   return {number:i+1,idx:i,distance,postDistance,lane,mapWidth:width};
  });
  const {points,spread}=packMapCoordinates(horses,390,54,h=>h.mapWidth);
  assert.equal(points.length,18);assert.ok(Math.abs(spread-5.1)<1e-8);
  for(const p of points){assert.equal(p.horse,horses[p.horse.idx]);assert.ok(p.y>=10&&p.y<=44)}
  for(let i=1;i<points.length;i++){assert.ok(points[i].x>=points[i-1].x);assert.ok(points[i].y>=points[i-1].y)}
 }
});
test('frame cache invalidates on tick, post-finish, selection, resize, rewind and lane changes',()=>{
 const h={number:1,idx:0,distance:100,postDistance:0,lane:3,mapWidth:30},key=(horse=h,w=390,ht=54,dpr=2,sel=null)=>packMapFrameKey([horse],w,ht,dpr,sel),base=key();
 assert.equal(base,key({...h}));
 for(const altered of [{...h,distance:100.01},{...h,distance:90},{...h,postDistance:.1},{...h,lane:3.1},{...h,mapWidth:31},{...h,number:2}])assert.ok(base!==key(altered));
 for(const k of [key(h,400),key(h,390,44),key(h,390,54,1),key(h,390,54,2,0)])assert.ok(base!==k);
});

test('map cache includes running direction',()=>{
 const horses=[{number:1,idx:0,distance:100,lane:3,mapWidth:30}];
 assert.notEqual(packMapFrameKey(horses,390,54,2,null,'ltr'),packMapFrameKey(horses,390,54,2,null,'rtl'));
});
