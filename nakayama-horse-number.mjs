// Runtime appearance of the approved Design01 skinned mesh.
// The original atlas, mesh topology, bones, coat and gallop are never replaced.
// JRA racing regulations, Annex (4), p.80: fill extra horses from the outer frames.
// https://www.jra.go.jp/company/about/law/pdf/07.pdf
import {blackTackFragment} from './race-black-tack.mjs';

export const FRAME_COLORS=Object.freeze([
 {name:'白',hex:'#f9f9f5',ink:'#19232b'},{name:'黒',hex:'#171b21',ink:'#ffffff'},
 {name:'赤',hex:'#d63a34',ink:'#ffffff'},{name:'青',hex:'#276bb9',ink:'#ffffff'},
 {name:'黄',hex:'#f1cc39',ink:'#1b2730'},{name:'緑',hex:'#27834a',ink:'#ffffff'},
 {name:'橙',hex:'#ed852c',ink:'#19232b'},{name:'桃',hex:'#ef9ab7',ink:'#19232b'}
].map(Object.freeze));
export function frameIndex(number,count){
 if(!Number.isInteger(count)||count<1||count>18||!Number.isInteger(number)||number<1||number>count)throw Error('invalid horse number');
 if(count<=8)return number-1;
 const base=Math.floor(count/8),extra=count%8;
 let end=0;
 for(let i=0;i<8;i++){end+=base+(i>=8-extra?1:0);if(number<=end)return i;}
 throw Error('invalid frame allocation');
}
// Use the same measured bind-space crown/cloth masks as the Tokyo Design01.
// Cache the one shared geometry attribute; avoid scanning 484k vertices per horse.
function prepareFrameZone(THREE,geometry){
 if(geometry.getAttribute('nakayamaFrameZone'))return;
 const p=geometry.getAttribute('position'),data=new Uint8Array(p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const hat=y>.42&&y<.91&&z>-.20&&z<.48&&Math.abs(x)<.26;
  const cloth=y>-.23&&y<.18&&z>-.53&&z<.065&&Math.abs(x)>.145;
  data[i]=hat?255:cloth?128:0;
 }
 geometry.setAttribute('nakayamaFrameZone',new THREE.Uint8BufferAttribute(data,1,true));
}
export function applyHorseNumber(THREE,model,number,count,makeCanvas=()=>document.createElement('canvas')){
 const frame=frameIndex(number,count),color=FRAME_COLORS[frame],tint=new THREE.Color(color.hex);
 const inkHex=color.ink==='#ffffff'?'#fff':'#000',ink=new THREE.Color(inkHex);
 const nodes=[];
 model.traverse(node=>{
  if(node.isSkinnedMesh&&node.geometry?.getAttribute('position')?.count===484459&&node.geometry?.getIndex()?.count===2733876&&node.material&&!Array.isArray(node.material))nodes.push(node);
 });
 if(!nodes.length)throw Error('approved number surface not found');
 const canvas=makeCanvas();canvas.width=256;canvas.height=168;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=color.hex;ctx.fillRect(0,0,256,168);
 ctx.fillStyle=inkHex;
 // Enlarge the actual ink area rather than the texture or the saddle patch.
 // The small same-colour stroke makes fine edges survive minification.
 ctx.font='900 204px Arial,sans-serif';
 ctx.textAlign='center';ctx.textBaseline='alphabetic';
 const digits=String(number);
 let metrics=ctx.measureText?.(digits);
 const inkHeight=(metrics?.actualBoundingBoxAscent??146)+(metrics?.actualBoundingBoxDescent??2);
 if(inkHeight>156){
  ctx.font=`900 ${Math.floor(204*156/inkHeight)}px Arial,sans-serif`;
  metrics=ctx.measureText(digits);
 }
 const baseline=84+((metrics?.actualBoundingBoxAscent??146)-(metrics?.actualBoundingBoxDescent??2))/2;
 ctx.strokeStyle=inkHex;ctx.lineWidth=4;ctx.lineJoin='round';
 ctx.strokeText(digits,128,baseline,240);
 ctx.fillText(digits,128,baseline,240);
  const texture=new THREE.CanvasTexture(canvas);texture.anisotropy=4;texture.colorSpace=THREE.SRGBColorSpace;
 const materials=[];
 for(const node of nodes){
  prepareFrameZone(THREE,node.geometry);
  const original=node.material,mat=original.clone();
  mat.onBeforeCompile=shader=>{
   shader.uniforms.nakayamaNumberMap={value:texture};
   shader.uniforms.nakayamaFrameTint={value:tint};
   shader.uniforms.nakayamaNumberInk={value:ink};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float nakayamaFrameZone;\nvarying float vNakayamaFrameZone;\nvarying vec3 vNakayamaBindPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNakayamaFrameZone=nakayamaFrameZone;\nvNakayamaBindPos=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D nakayamaNumberMap;\nuniform vec3 nakayamaFrameTint;\nuniform vec3 nakayamaNumberInk;\nvarying float vNakayamaFrameZone;\nvarying vec3 vNakayamaBindPos;').replace('#include <color_fragment>',`#include <color_fragment>
    ${blackTackFragment('vNakayamaBindPos')}
    // Recolour the helmet crown and original blue cloth, preserving skin and coat.
    if(vNakayamaFrameZone>.30){
     float originalBlue=diffuseColor.b-max(diffuseColor.r,diffuseColor.g);
     float blueMask=smoothstep(.012,.065,originalBlue);
     float capRegion=smoothstep(.76,.98,vNakayamaFrameZone);
     float skinRed=diffuseColor.r-max(diffuseColor.g,diffuseColor.b);
     float skinGuard=smoothstep(.055,.15,skinRed);
     float capMask=capRegion*(1.0-skinGuard);
     float clothMask=smoothstep(.33,.51,vNakayamaFrameZone)*(1.0-capRegion)*blueMask;
     float mask=clamp(max(capMask,clothMask),0.0,1.0);
     float lightness=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
     vec3 shaded=nakayamaFrameTint*(.65+min(.43,lightness*.78));
     diffuseColor.rgb=mix(diffuseColor.rgb,shaded,mask);
    }
    // Replace baked #4 with the number of this particular horse, on both sides.
    float onSide=step(.145,abs(vNakayamaBindPos.x));
    float inHeight=step(-.145,vNakayamaBindPos.y)*step(vNakayamaBindPos.y,.13);
    float inLength=step(-.275,vNakayamaBindPos.z)*step(vNakayamaBindPos.z,.135);
    if(onSide*inHeight*inLength>.5){
     float u=(vNakayamaBindPos.z+.275)/.410;
     if(vNakayamaBindPos.x>0.0)u=1.0-u;
     float v=(vNakayamaBindPos.y+.145)/.275;
     // Recover digit coverage from the filtered two-colour texture, then
     // strengthen its edge without another texture sample or render pass.
     vec3 numberSample=texture2D(nakayamaNumberMap,clamp(vec2(u,v),0.0,1.0)).rgb;
     vec3 numberDelta=nakayamaNumberInk-nakayamaFrameTint;
     float coverage=clamp(dot(numberSample-nakayamaFrameTint,numberDelta)/max(dot(numberDelta,numberDelta),.001),0.0,1.0);
     diffuseColor.rgb=mix(nakayamaFrameTint,nakayamaNumberInk,smoothstep(.18,.72,coverage));
    }`);
  };
  // Separate shader cache entries per field/horse so a different horse's
  // texture or tint cannot be reused by the previous material's program.
  mat.customProgramCacheKey=()=> 'nakayama-frame-number-v4:'+count+':'+number;
  mat.needsUpdate=true;node.material=mat;materials.push({node,original,mat});
 }
 let disposed=false;
 return {number,count,frame:frame+1,color:color.hex,texture,dispose(){if(disposed)return;disposed=true;for(const {node,original,mat} of materials){if(node.material===mat)node.material=original;mat.dispose();}texture.dispose();}};
}
