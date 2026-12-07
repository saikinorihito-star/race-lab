// Headless renderer/canvas test using lightweight Three.js doubles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const moduleSource=await readFile(new URL('../turf-vision-race.mjs',import.meta.url),'utf8');
function runMonitorMock(source,assert){
 let inView=new Set(),draws=0,paints=0,fail=false;
 const ctx={scale(){},createLinearGradient(){return {addColorStop(){}}},fillRect(){},beginPath(){},moveTo(){},bezierCurveTo(){},lineTo(){},fill(){},quadraticCurveTo(){},stroke(){},fillText(){}};
 const doc={createElement(){return {width:0,height:0,getContext(){return ctx}}}};
 class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}copy(v){return this.set(v.x,v.y,v.z)}}
 class Group{constructor(){this.position=new V();this.rotation={y:0};this.visible=true}add(){}}
 class Texture{set needsUpdate(v){if(v)paints++}}
 const THREE={Vector3:V,Group,CanvasTexture:Texture,Matrix4:class{multiplyMatrices(){return this}},Sphere:class{constructor(){this.center=new V()}},Frustum:class{setFromProjectionMatrix(){}intersectsSphere(s){return inView.has(s.center.x)}},PerspectiveCamera:class{constructor(fov,aspect){this.aspect=aspect}},WebGLRenderTarget:class{constructor(){this.texture={}}},PlaneGeometry:class{constructor(){this.attributes={uv:{count:4,getX(i){return i%2},setX(){}}}}},MeshBasicMaterial:class{},Mesh:class{constructor(g){this.geometry=g;this.position=new V();this.visible=true}},SRGBColorSpace:'srgb',FrontSide:0};
 let currentTarget=null,restored;
 const renderer={getRenderTarget(){return currentTarget},setRenderTarget(t){currentTarget=t},clear(){},render(){draws++;if(fail)throw Error('mock GPU failure')},domElement:{addEventListener(type,fn){restored=fn}}};
 const dims=()=>({venue:'東京',width:80,height:16,outerWidth:84,outerHeight:20,rearH:16,depth:3,screenBottom:2,screenY:10,screenZ:1.52});
 const create=()=>({root:new Group()});
 const load=new Function('createTurfVision','visionDimensions','document','console',source.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn createRaceVisionSystem');
 const sys=load(create,dims,doc,{warn(){}})(THREE,{scene:{add(){}},renderer,venue:'tokyo',mobile:true});
 const camera={position:new V(0,10,200),updateMatrixWorld(){},projectionMatrix:{},matrixWorldInverse:{}},aim=()=>{};
 const state={ready:true,phase:'race',playing:true,distance:2400,remaining:2000,elapsed:20,fps:60,horses:[{number:1,name:'A',distance:400}]};
 paints=0;draws=0;
 let stateReads=0;const lazy=()=>{stateReads++;return state};
 assert.equal(sys.update(100,camera,lazy,aim),false);assert.equal(stateReads,0);assert.equal(draws,0);assert.equal(paints,0);
 inView=new Set([115]);assert.equal(sys.update(200,camera,lazy,aim),true);assert.equal(stateReads,1);assert.equal(draws,1);assert.equal(paints,1);
 inView.add(-115);state.elapsed=20.1;assert.equal(sys.update(210,camera,state,aim),true);assert.equal(draws,1);assert.equal(paints,2);
 assert.equal(sys.update(220,camera,state,aim),false);assert.equal(draws,1);assert.equal(paints,2);
 inView=new Set([115]);assert.equal(sys.update(500,camera,state,aim),true);assert.equal(draws,2);assert.equal(paints,3);
 state.playing=false;assert.equal(sys.update(510,camera,state,aim),false);
 inView.add(-115);assert.equal(sys.update(520,camera,state,aim),true);assert.equal(draws,2);assert.equal(paints,4);
 inView.clear();assert.equal(sys.update(900,camera,state,aim),false);assert.equal(draws,2);
 inView.add(115);fail=true;assert.equal(sys.update(1000,camera,state,aim),true);assert.equal(currentTarget,null);assert.equal(sys.boards.every(b=>!b.mesh.visible),true);
 restored();fail=false;assert.equal(sys.update(1010,camera,state,aim),true);assert.equal(sys.boards[0].mesh.visible,true);assert.equal(currentTarget,null);
 // A phase change must not reuse a stale race image during the throttle interval.
 state.ready=false;state.phase='before';state.playing=true;
 assert.equal(sys.update(1011,camera,state,aim),true);assert.equal(sys.boards.every(b=>!b.mesh.visible),true);
}
test('visible boards, shared feed, throttle, phase change and recovery',()=>runMonitorMock(moduleSource,assert));
