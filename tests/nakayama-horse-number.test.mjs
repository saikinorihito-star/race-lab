import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHorseNumber} from '../nakayama-horse-number.mjs';

class Texture{constructor(canvas){this.canvas=canvas;this.disposals=0}dispose(){this.disposals++}}
const THREE={CanvasTexture:Texture,SRGBColorSpace:'srgb'};
function canvasFactory(){
 const canvas={drawn:[],getContext(){return {fillRect(){},strokeRect(){},fillText(n){canvas.drawn.push(n)}}}};
 return canvas;
}
function baseMaterial(){return {disposals:0,clone(){return baseMaterial()},dispose(){this.disposals++}}}
function mockHorse(material){
 const node={isSkinnedMesh:true,geometry:{getAttribute(){return {count:484459}},getIndex(){return {count:2733876}}},material};
 return {node,traverse(fn){fn(node)}};
}
for(const count of [1,8,10,12,13,14,15,16,18])test('independent saddle numbers for '+count+' runners',()=>{
 const original=baseMaterial(),models=Array.from({length:count},()=>mockHorse(original));
 const appearances=models.map((m,i)=>applyHorseNumber(THREE,m,i+1,count,canvasFactory));
 assert.equal(new Set(models.map(m=>m.node.material)).size,count);
 assert.equal(new Set(appearances.map(a=>a.texture)).size,count);
 for(let i=0;i<count;i++){
  const a=appearances[i],m=models[i],shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
  assert.equal(a.number,i+1);assert.deepEqual(a.texture.canvas.drawn,[String(i+1)]);
  m.node.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.nakayamaNumberMap.value,a.texture);
  assert.match(shader.vertexShader,/vNakayamaBindPos=position/);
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
