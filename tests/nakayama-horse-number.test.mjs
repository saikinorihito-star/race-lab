import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHorseNumber,frameIndex,FRAME_COLORS} from '../nakayama-horse-number.mjs';
class Texture{constructor(canvas){this.canvas=canvas;this.disposals=0}dispose(){this.disposals++}}
class Color{constructor(hex){this.hex=hex}}
class Attribute{constructor(data,size,normalized){this.array=data;this.itemSize=size;this.normalized=normalized}}
const THREE={CanvasTexture:Texture,Color,Uint8BufferAttribute:Attribute,SRGBColorSpace:'srgb'};
function canvasFactory(){
 const canvas={drawn:[],fills:[],strokes:[],text:[],getContext(){return {fillRect(){canvas.fills.push(this.fillStyle)},strokeRect(){},strokeText(n,x,y,w){canvas.strokes.push({n,x,y,w,ink:this.strokeStyle,lineWidth:this.lineWidth})},fillText(n,x,y,w){canvas.drawn.push(n);canvas.text.push({n,x,y,w,ink:this.fillStyle,font:this.font})}}}};
 return canvas;
}
function baseMaterial(){return {disposals:0,clone(){return baseMaterial()},dispose(){this.disposals++}}}
function geometry(){
 const attributes={position:{count:484459,getX(i){return i===1?.2:0},getY(i){return i===0?.6:0},getZ(){return 0}}};
 return {getAttribute(k){return attributes[k]},setAttribute(k,v){attributes[k]=v},getIndex(){return {count:2733876}}};
}
function mockHorse(material,geo=geometry()){
 const node={isSkinnedMesh:true,geometry:geo,material};
 return {node,traverse(fn){fn(node)}};
}
const groups={1:[1],8:[1,1,1,1,1,1,1,1],10:[1,1,1,1,1,1,2,2],12:[1,1,1,1,2,2,2,2],13:[1,1,1,2,2,2,2,2],14:[1,1,2,2,2,2,2,2],15:[1,2,2,2,2,2,2,2],16:[2,2,2,2,2,2,2,2],18:[2,2,2,2,2,2,3,3]};
for(const count of [1,8,10,12,13,14,15,16,18])test('independent saddle numbers and correct helmet frames for '+count+' runners',()=>{
 const original=baseMaterial(),geo=geometry(),models=Array.from({length:count},()=>mockHorse(original,geo));
 const expected=groups[count].flatMap((n,i)=>Array(n).fill(i));
 const appearances=models.map((m,i)=>applyHorseNumber(THREE,m,i+1,count,canvasFactory));
 assert.equal(new Set(models.map(m=>m.node.material)).size,count);
 assert.equal(new Set(appearances.map(a=>a.texture)).size,count);
 assert.equal(new Set(models.map(m=>m.node.material.customProgramCacheKey())).size,count);
 const zone=geo.getAttribute('nakayamaFrameZone');
 assert.deepEqual(Array.from(zone.array.slice(0,3)),[255,128,0]);
 assert.equal(zone.normalized,true);
 for(let i=0;i<count;i++){
  const a=appearances[i],m=models[i],shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
  assert.equal(a.number,i+1);assert.equal(frameIndex(i+1,count),expected[i]);assert.equal(a.frame,expected[i]+1);
  assert.deepEqual(a.texture.canvas.drawn,[String(i+1)]);assert.deepEqual(a.texture.canvas.fills,[FRAME_COLORS[expected[i]].hex]);
  const ink=FRAME_COLORS[expected[i]].ink==='#ffffff'?'#fff':'#000';
  assert.equal(a.texture.canvas.width,256);assert.equal(a.texture.canvas.height,168);
  assert.equal(a.texture.anisotropy,4);
  assert.deepEqual(a.texture.canvas.strokes,[{n:String(i+1),x:128,y:156,w:240,ink,lineWidth:4}]);
  assert.deepEqual(a.texture.canvas.text,[{n:String(i+1),x:128,y:156,w:240,ink,font:'900 204px Arial,sans-serif'}]);
  m.node.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.nakayamaNumberMap.value,a.texture);
  assert.equal(shader.uniforms.nakayamaFrameTint.value.hex,FRAME_COLORS[expected[i]].hex);
  assert.equal(shader.uniforms.nakayamaNumberInk.value.hex,ink);
  assert.equal((shader.fragmentShader.match(/texture2D\(nakayamaNumberMap/g)||[]).length,1);
  assert.match(shader.fragmentShader,/smoothstep\(\.18,\.72,coverage\)/);
  assert.match(shader.vertexShader,/vNakayamaBindPos=position/);
  assert.match(shader.vertexShader,/vNakayamaFrameZone=nakayamaFrameZone/);
  assert.match(shader.fragmentShader,/capMask/);
  assert.match(shader.fragmentShader,/if\(vNakayamaBindPos.x>0.0\)u=1.0-u/);
  const mat=m.node.material;a.dispose();a.dispose();
  assert.equal(m.node.material,original);assert.equal(mat.disposals,1);assert.equal(a.texture.disposals,1);
 }
 assert.equal(original.disposals,0);
});
test('reject invalid number and unmatched geometry',()=>{
 assert.throws(()=>applyHorseNumber(THREE,mockHorse(baseMaterial()),19,18,canvasFactory),/invalid horse number/);
 assert.throws(()=>applyHorseNumber(THREE,{traverse(){}},1,1,canvasFactory),/approved number surface/);
});
test('a tall fallback font is fitted into the number texture before the stroke',()=>{
 const canvas=canvasFactory(),ctx=canvas.getContext();
 canvas.getContext=()=>ctx;
 ctx.measureText=function(){const px=Number(this.font.match(/(\d+)px/)[1]);return {actualBoundingBoxAscent:px*.9,actualBoundingBoxDescent:px*.02}};
 const a=applyHorseNumber(THREE,mockHorse(baseMaterial()),18,18,()=>canvas);
 const fontSize=Number(canvas.text[0].font.match(/(\d+)px/)[1]);
 assert.ok(fontSize<204&&fontSize*.92<=156);
 assert.ok(canvas.strokes[0].y-fontSize*.9-2>0);
 assert.ok(canvas.strokes[0].y+fontSize*.02+2<168);
 a.dispose();
});
