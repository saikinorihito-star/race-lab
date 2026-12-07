// Stylized plan based on the grandstand positions and photos in the JRA facility map.
import {courseStrips,DIRT_SPEC,dirtAt} from './kyoto-course.mjs?v=1';
export const STAND=Object.freeze({x:100,z:94,width:356,depth:52});
export function createKyotoScenery(THREE,{scene,groundAt,relief=1}){
 const root=new THREE.Group();root.name='Kyoto scenery (approximate)';scene.add(root);
 const geo=new THREE.BoxGeometry(1,1,1), groups=new Map(),dummy=new THREE.Object3D();
 const concrete=0xe5dfd5,glass=0x668e97,roof=0xdce3e3,seat=0x889eaa;
 const base=groundAt(STAND.x,STAND.z)*relief;
 function box(color,x,y,z,w,h,d){
  if(!groups.has(color))groups.set(color,[]);groups.get(color).push([x,y,z,w,h,d]);
 }
 for(const [x,w] of [[-30,98],[100,166],[230,90]]){
  box(concrete,x,base+7,100,w,14,38);
  for(let i=0;i<5;i++){const z=60+i*3,y=base+1+i*.63;box(concrete,x,(y+base)/2,z,w,(y-base)+.3,3);box(seat,x,y+.13,z,w-4,.23,1.4);}
  for(let level=0;level<3;level++){const y=base+7.7+level*2.55;box(glass,x,y,80.7,w-3,1.85,.44);box(roof,x,y-1.1,80,w,.25,2.5);}
  box(roof,x,base+14.4,88,w+3,1.1,56);
 }
 const paths=[...courseStrips('A',3).flatMap(x=>x.points),...Array.from({length:260},(_,i)=>dirtAt(i*DIRT_SPEC.lap/260))];
 function treeOK(x,z){return !paths.some(p=>Math.hypot(p.x-x,p.z-z)<p.width+38);}
 let seed=4603;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const trees=[];
 for(let gridX=-340;gridX<950;gridX+=18)for(const rowZ of [-660,-615,187,235]){
  const x=gridX+rand()*11,z=rowZ+rand()*14;
  if(treeOK(x,z))trees.push({x,z,h:7+rand()*7,type:Math.floor(rand()*3)});
 }
 for(let z=-580;z<166;z+=17)for(const x of [-321,720,798])if(treeOK(x,z))trees.push({x:x+rand()*12,z,h:8+rand()*7,type:Math.floor(rand()*3)});
 const trunk=new THREE.CylinderGeometry(.23,.36,1,5),crowns=[new THREE.ConeGeometry(3.9,1,7),new THREE.IcosahedronGeometry(3.7,0),new THREE.SphereGeometry(3.2,7,5)];
 const mats=[];
 function instances(geometry,color,values){
  const m=new THREE.MeshStandardMaterial({color,roughness:.86});mats.push(m);
  const mesh=new THREE.InstancedMesh(geometry,m,values.length);values.forEach(([x,y,z,w,h,d],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.computeBoundingSphere();root.add(mesh);
 }
 for(const [color,values] of groups)instances(geo,color,values);
 instances(trunk,0x665236,trees.map(t=>[t.x,groundAt(t.x,t.z)*relief+t.h*.26,t.z,1,t.h*.52,1]));
 for(let i=0;i<3;i++){const ts=trees.filter(t=>t.type===i);if(!ts.length)continue;instances(crowns[i],[0x416a38,0x557b43,0x63874e][i],ts.map(t=>[t.x,groundAt(t.x,t.z)*relief+t.h*.67,t.z,1,i===0?t.h*.88:t.h*.48,1]));}
 return {root,dispose(){scene.remove(root);[geo,trunk,...crowns].forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}};
}
