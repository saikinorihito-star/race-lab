import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {frameDeltaAfterVisibility} from '../race-render-efficiency.mjs';

const source=readFileSync(new URL('../nakayama-course-preview.html',import.meta.url),'utf8');
const section=(a,b)=>{
 const start=source.indexOf(a),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start);
 return source.slice(start,end);
};
function makeLabels(){
 const node={style:{},dataset:{}};
 const ctx={elapsed:0,playing:true,multiRace:{horses:[1,2,3].map(n=>({idx:n-1,number:n,name:'馬'+n}))},
  watchSelected:null,$:()=>node,document:{body:{classList:{contains:()=>false}}},
  camera:{updateMatrixWorld(){}},THREE:{Vector3:class{}},stage:{clientWidth:390,clientHeight:180},
  watchRank:horses=>horses,multiModels:[1,2,3].map(()=>({root:{visible:true,position:{
   clone(){return this},add(){return this},project(){return {x:0,y:0,z:0}}
  }}}))};
 const update=runInNewContext(section('const WATCH_NAME_MS','function toggleWatchSettings')+';updateWatchBubble',ctx);
 const show=(time)=>{update(time);return node.hidden?null:node.textContent};
 return {ctx,show,node};
}
for(const speed of [1,1.5,2,3])test('right-hand viewer: seven real seconds even at '+speed+'x',()=>{
 const {ctx,show,node}=makeLabels();
 ctx.elapsed=4.99;assert.equal(show(0),null);
 for(let t=0;t<=7000;t+=50){
  ctx.elapsed=5+t/1000*speed;
  if(t===500)ctx.multiRace.horses.reverse();
  if(t===1500)ctx.multiModels[1].root.visible=false;
  assert.equal(show(t+100),t<7000?'馬1':'馬3');
 }
 assert.equal(node.dataset.bib,'3');
});
test('off-screen names hide without substitution, and need stable re-entry',()=>{
 const {ctx,show}=makeLabels();ctx.elapsed=6;
 assert.equal(show(0),'馬1');
 for(let t=100;t<=2400;t+=100){
  ctx.multiModels[0].root.visible=t%200===0;
  assert.equal(show(t),null);
 }
 assert.equal(show(2750),'馬1');
 ctx.watchSelected=3;assert.equal(show(2800),'馬3');
 for(let t=2900;t<15000;t+=100)assert.equal(show(t),'馬3');
 ctx.multiModels[2].root.visible=false;assert.equal(show(15000),null);
 ctx.watchSelected=null;assert.equal(show(15100),'馬1');
});
test('pausing freezes the reading timer, restarting clears the old target',()=>{
 const {ctx,show}=makeLabels();ctx.elapsed=10;
 for(let t=0;t<=6000;t+=100)assert.equal(show(t),'馬1');
 ctx.playing=false;
 for(let t=6100;t<20000;t+=100)assert.equal(show(t),'馬1');
 ctx.playing=true;
 for(let t=20000;t<21000;t+=100)assert.equal(show(t),'馬1');
 assert.equal(show(21000),'馬2');
 ctx.elapsed=0;assert.equal(show(21100),null);
 ctx.elapsed=5;assert.equal(show(22000),'馬1');
});
test('ten-second seeks preserve playback, including pause and finish boundaries',()=>{
 const play={};
 const ctx={elapsed:12,playing:true,modelReady:true,run:{duration:80},multiRace:null,update(){},$:()=>play};
 const seek=runInNewContext(section('function seek(t)',"$('progress').oninput")+';seek',ctx);
 seek(22);assert.equal(ctx.playing,true);assert.equal(ctx.elapsed,22);
 ctx.playing=false;seek(12);assert.equal(ctx.playing,false);
 const race=ctx.multiRace={elapsed:12,finished:false,restoreForSeek(t){this.elapsed=Math.min(80,t);this.finished=t>=80;return true}};
 ctx.RACE_TICK=1/60;ctx.playing=true;
 seek(22);assert.equal(ctx.playing,true);assert.equal(play.textContent,'一時停止');
 seek(12);assert.equal(ctx.playing,true);assert.equal(race.elapsed,12);
 ctx.playing=false;seek(22);assert.equal(ctx.playing,false);
 ctx.playing=true;seek(81);assert.equal(ctx.playing,false);assert.equal(play.textContent,'再スタート');
});
test('one failed draw does not break RAF or advance time twice, repeated errors pause safely',()=>{
 const jobs=[],nodes={play:{},watchPlay:{},watchRosterStatus:{},speed:{value:'1'}};
 let draws=0,fail=true;
 const ctx={document:{hidden:false},playing:true,modelReady:true,run:{duration:50},elapsed:12,
  route:{distance:2500},venueName:'中山',multiRace:null,last:0,resumeFrameClock:false,
  runnerRenderCull:{reset(){}},frameDeltaAfterVisibility,phoneFrames:{due:()=>true},
  requestAnimationFrame(fn){jobs.push(fn)},console:{warn(){}},$:id=>nodes[id],
  drawWatchFrame(){draws++;if(fail)throw Error('simulated drawing failure')}};
 const animate=runInNewContext(section('let displayFailures=','function drawWatchFrame(')+';animate',ctx);
 const frame=t=>{assert.equal(jobs.length,1);jobs.shift()(t)};
 animate(16);assert.equal(ctx.playing,true);
 const elapsed=ctx.elapsed;fail=false;frame(32);assert.equal(ctx.elapsed,elapsed);
 frame(48);assert.ok(ctx.elapsed>elapsed);
 fail=true;frame(64);frame(80);frame(96);
 assert.equal(ctx.playing,false);assert.equal(nodes.watchPlay.textContent,'▶ 再開');
 const paused=draws;frame(120);assert.equal(draws,paused);
 fail=false;ctx.playing=true;frame(136);assert.equal(draws,paused+1);assert.equal(jobs.length,1);
});
