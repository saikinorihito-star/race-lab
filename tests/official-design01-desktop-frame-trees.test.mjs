import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../tokyo-turf-a-elevation-rebuild.html',import.meta.url),'utf8');
function extract(name){
 const start=html.indexOf('function '+name+'('),end=html.indexOf('\n}\n',start);
 assert.ok(start>=0&&end>start,'Function not found '+name);
 return html.slice(start,end+2);
}
const frameIndex=runInNewContext('('+extract('officialFrameIndex')+')',{turfCard:null});
const paletteCode=html.match(/const RACE_FRAME_COLORS=\[[\s\S]*?\];/)?.[0];
const palette=runInNewContext('(()=>{'+paletteCode+'return RACE_FRAME_COLORS})()',{});

test('JRA 18-runner allocation and white-black-red-blue-yellow-green-orange-pink colours',()=>{
 assert.equal(palette.length,8);
 assert.deepEqual(Array.from(palette,x=>x.name),['白','黒','赤','青','黄','緑','橙','桃']);
 const actual=Array.from({length:18},(_,i)=>frameIndex(i+1)+1);
 assert.deepEqual(actual,[1,1,2,2,3,3,4,4,5,5,6,6,7,7,7,8,8,8]);
});

test('approved 36-bone GLB remains intact, unique numbers are rendered on the original skinned mesh',()=>{
 const loader=extract('initializeOfficialPair');
 const shader=extract('tintOriginalHelmetAndCloth');
 const number=extract('makeOfficialSaddleNumberTexture');
 assert.match(loader,/const model=cloneSkeleton\(source\)/);
 assert.match(loader,/makeOfficialSaddleNumberTexture\(drawBib\(i\)\)/);
 assert.match(loader,/tintOriginalHelmetAndCloth\(model,drawBib\(i\),numberTexture\)/);
 assert.match(loader,/officialPair\.push\(\{group,mixer,jockeyMesh,/);
 assert.match(extract('runnerJockeyLabelAnchor'),/mesh\.getVertexPosition\(232885,new THREE\.Vector3\(\)\)/);
 assert.doesNotMatch(loader,/addOfficialFrameCloth/);
 assert.doesNotMatch(html,/function addOfficialFrameCloth\(/);
 assert.match(shader,/mat=old\.clone\(\)/);
 assert.match(shader,/raceNumberMap/);
 assert.match(shader,/vRaceBindPos=position/);
 assert.match(shader,/texture2D\(raceNumberMap/);
 assert.match(shader,/diffuseColor\.rgb=numColor/);
 assert.doesNotMatch(shader,/model\.material\s*=/);
 assert.match(number,/ctx\.fillText\(String\(horseNumber\)/);
 assert.match(html,/official-meshy-blue-ribbon-original-geometry-gallop-v2-20261119/);
});
test('all 18 unique saddle numbers use a small frame-coloured texture per horse',()=>{
 const shown=[],textures=[];
 class CanvasTexture {
  constructor(canvas){this.canvas=canvas;textures.push(this)}
 }
 const THREE={CanvasTexture,SRGBColorSpace:'srgb'};
 const document={createElement:()=>({
  width:0,height:0,
  getContext:()=>({
   fillRect(){},strokeRect(){},fillText(number){shown.push(number)}
  })
 })};
 const make=runInNewContext('('+extract('makeOfficialSaddleNumberTexture')+')',{
  THREE,document,RACE_FRAME_COLORS:palette,officialFrameIndex:frameIndex
 });
 for(let i=1;i<=18;i++){
  const texture=make(i);
  assert.equal(texture.colorSpace,'srgb');
  assert.equal(texture.canvas.width,256);
  assert.equal(texture.canvas.height,168);
 }
 assert.deepEqual(shown,Array.from({length:18},(_,i)=>String(i+1)));
 assert.equal(new Set(textures).size,18);
});

test('race scene includes three tree silhouettes with 36 instanced trees of each type',()=>{
 assert.match(html,/const RACE_TREE_TYPES=\[/);
 const src=html.match(/const RACE_TREE_TYPES=\[[\s\S]*?\];/)?.[0];
 const items=runInNewContext('(()=>{'+src+'return RACE_TREE_TYPES})()',{});
 assert.deepEqual(Array.from(items,x=>x.name),['広葉樹','針葉樹','高木']);
 assert.deepEqual(Array.from(items,x=>x.shape),['round','pine','tall']);
 assert.match(html,/const perType=36/);
 assert.match(html,/const segment=i%RACE_TREE_SITES.length/);
 assert.match(html,/const outside=90\+\(\(i\+type\*3\)%5\)\*8/);
 assert.match(html,/MEASURE_OFFSET-renderedTurfWidthAt\(station\)-outside/);
 assert.match(html,/raceForest\.name='Design01_18_ThreeTreeSpecies'/);
 assert.match(html,/trunks\.visible=false;crowns\.visible=false;caps\.visible=false/);
 assert.match(html,/scene\.add\(raceForest\)/);
 assert.match(html,/const lower=new THREE\.InstancedMesh\(lowerGeo,leafMat,perType\)/);
 assert.match(html,/const upper=new THREE\.InstancedMesh\(upperGeo,leafMat,perType\)/);
});

test('tree placements favor turns and back straight, not home straight or the start rail',()=>{
 const code=html.match(/const RACE_TREE_SITES=\[[\s\S]*?\];/)?.[0];
 const siteList=runInNewContext('(()=>{'+code+'return RACE_TREE_SITES})()',{
  STRAIGHT:560,BACK_START:1009,BACK_END:1551,LAP:2083.1
 });
 assert.equal(siteList.length,3);
 assert.ok(siteList.every(([start,end])=>start>=675&&end<2050&&end>start));
 assert.ok(siteList[0][1]<1009);
 assert.ok(siteList[1][0]>1009&&siteList[1][1]<1551);
 assert.ok(siteList[2][0]>1551);
});

test('watch playback starts at 1.5x and cycles 2x, 3x, 1x, 1.5x',()=>{
 const selector={value:'1.5'},button={textContent:'',attrs:{},setAttribute(k,v){this.attrs[k]=v}};
 const ctx={rate:selector,watchPlaybackSpeed:button};
 ctx.setRacePlaybackSpeed=runInNewContext('('+extract('setRacePlaybackSpeed')+')',ctx);
 const cycle=runInNewContext('('+extract('cycleRacePlaybackSpeed')+')',ctx);
 ctx.setRacePlaybackSpeed(1.5);
 assert.equal(button.textContent,'1.5倍');
 assert.match(button.attrs['aria-label'],/押すと2倍/);
 for(const v of [2,3,1,1.5,2,3]){
  cycle();assert.equal(selector.value,String(v));assert.equal(button.textContent,v+'倍');
  assert.equal(button.attrs['aria-label'],'再生速度'+v+'倍。押すと'+({1:1.5,1.5:2,2:3,3:1}[v])+'倍');
 }
 ctx.setRacePlaybackSpeed(8);assert.equal(selector.value,'3');
 assert.match(html,/rate\.replaceChildren\(\.\.\.\[1,1\.5,2,3\]/);
 assert.match(html,/setRacePlaybackSpeed\(1\.5\)/);
 assert.match(html,/id="watchPlaybackSpeed"[^>]*>[^<]*<\/button>\s*<button id="watchSeekBack"/);
 assert.match(html,/watchPlaybackSpeed\.addEventListener\('click',cycleRacePlaybackSpeed\)/);
});
test('seeking preserves chosen playback speed; fixed simulation time follows the selected multiplier',()=>{
 const seek=extract('seekRaceSeconds');
 assert.doesNotMatch(seek,/rate\.value\s*=/);
 assert.match(seek,/raceElapsed\+delta/);
 assert.match(seek,/playing=resumeAfterSeek&&!completed/);
 assert.match(seek,/seekRaceBgm\(true\)/);
 const ctx={raceAccumulator:0,rate:{value:'1.5'},RACE_TICK:1/60,
  isOfficialPairTest:true,isOfficialEighteenTest:true,OFFICIAL_TEST_COUNT:18,
  raceHorses:[{distance:0}],raceFinished:[],travel:0,
  stepOfficialPair(dt){ctx.raceHorses[0].distance+=dt},saveRaceSeekState(){}};
 const update=runInNewContext('('+extract('updateRace')+')',ctx);
 for(const rate of [1,1.5,2,3]){
  ctx.rate.value=String(rate);ctx.raceAccumulator=0;ctx.raceHorses[0].distance=0;
  for(let i=0;i<60;i++)update(1/60);
  assert.ok(Math.abs(ctx.raceHorses[0].distance-rate)<1e-8);
 }
});
test('Mac mouse gestures and shortcuts are separate from the approved iPhone controls',()=>{
 assert.match(html,/event\.pointerType==='mouse'&&event\.button!==0&&/);
 assert.match(html,/event\.button===2\|\|event\.shiftKey/);
 assert.match(html,/event\.pointerType==='mouse'&&\(previous\.pan\|\|event\.shiftKey\)/);
 assert.match(html,/addEventListener\('wheel',event=>/);
 assert.match(html,/camera18\.zoom\*Math\.exp\(event\.deltaY\*\.0013\)/);
 assert.match(html,/addEventListener\('contextmenu',event=>event\.preventDefault\(\)\)/);
 assert.match(html,/window\.addEventListener\('keydown',event=>/);
 assert.match(html,/key===' '/);
 assert.match(html,/key==='1'/);
 assert.match(html,/key==='4'/);
 assert.match(html,/key==='r'/);
 assert.match(html,/key==='arrowleft'/);
 assert.match(html,/event\.metaKey\|\|event\.ctrlKey/);
});

test('race desktop toolbar and speed controls preserve the construction UI and past camera controls',()=>{
 assert.match(html,/#raceSpeedButtons\[hidden\],#legacyRateLabel\[hidden\]\{display:none!important\}/);
 assert.match(html,/@media\(min-width:820px\)/);
 assert.match(html,/if\(isOfficialEighteenTest\)\{\s*raceSpeedButtons\.hidden=true/);
 assert.match(html,/document\.querySelector\('#legacyRateLabel'\)\.hidden=true/);
 assert.match(html,/const racingCameraViews=new Set\(\['broadcast','side','front3q','chase','field'\]\)/);
 assert.match(html,/id="cam18Extras"/);
 assert.match(html,/id="stageStartBtn"/);
});
