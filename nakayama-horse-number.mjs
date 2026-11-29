// Runtime saddle-number overlay for the approved Design01 skinned mesh.
// Same bind-space saddle projection as the Tokyo preview. Never edit the
// original atlas, mesh, coat, animation or shared material.
export function applyHorseNumber(THREE,model,number,count,makeCanvas=()=>document.createElement('canvas')){
 if(!Number.isInteger(count)||count<1||count>18||!Number.isInteger(number)||number<1||number>count)throw Error('invalid horse number');
 const nodes=[];
 model.traverse(node=>{
  if(node.isSkinnedMesh&&node.geometry?.getAttribute('position')?.count===484459&&node.geometry?.getIndex()?.count===2733876&&node.material&&!Array.isArray(node.material))nodes.push(node);
 });
 if(!nodes.length)throw Error('approved number surface not found');
 const canvas=makeCanvas();canvas.width=256;canvas.height=168;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#276bb9';ctx.fillRect(0,0,256,168);
 ctx.strokeStyle='#10202a';ctx.lineWidth=7;ctx.strokeRect(4,4,248,160);
 ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 134px Arial,sans-serif';
 ctx.fillText(String(number),128,85,218);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const materials=[];
 for(const node of nodes){
  const original=node.material,mat=original.clone();
  mat.onBeforeCompile=shader=>{
   shader.uniforms.nakayamaNumberMap={value:texture};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vNakayamaBindPos;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNakayamaBindPos=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D nakayamaNumberMap;\nvarying vec3 vNakayamaBindPos;').replace('#include <color_fragment>',`#include <color_fragment>
    // Original saddlecloth number region on both sides of the animated mesh.
    float onSide=step(.145,abs(vNakayamaBindPos.x));
    float inHeight=step(-.145,vNakayamaBindPos.y)*step(vNakayamaBindPos.y,.13);
    float inLength=step(-.275,vNakayamaBindPos.z)*step(vNakayamaBindPos.z,.135);
    if(onSide*inHeight*inLength>.5){
     float u=(vNakayamaBindPos.z+.275)/.410;
     if(vNakayamaBindPos.x>0.0)u=1.0-u;
     float v=(vNakayamaBindPos.y+.145)/.275;
     diffuseColor.rgb=texture2D(nakayamaNumberMap,clamp(vec2(u,v),0.0,1.0)).rgb;
    }`);
  };
  mat.customProgramCacheKey=()=> 'nakayama-skinned-number-v1';
  mat.needsUpdate=true;node.material=mat;materials.push({node,original,mat});
 }
 let disposed=false;
 return {number,count,texture,dispose(){if(disposed)return;disposed=true;for(const {node,original,mat} of materials){if(node.material===mat)node.material=original;mat.dispose();}texture.dispose();}};
}
