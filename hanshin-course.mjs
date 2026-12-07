// Hanshin turf, clockwise. Official lengths, widths and relief; XY and intermediate elevations reconstructed from JRA diagrams, not surveyed.
// https://www.jra.go.jp/facilities/race/hanshin/course/
// https://www.jra.go.jp/keiba/baba/overview/2026_3_hanshin.html
export const SPEC=Object.freeze({offset:0,innerLap:1689,outerLap:2089,innerStraight:356.5,outerStraight:473.6,straight:356.5,innerWidth:[24,28],outerWidth:[24,29],innerRelief:1.9,outerRelief:2.4,steepStart:200,steepEnd:80,steepRise:1.8,maxGrade:1.5,turn:'right'});
export const RAILS=Object.freeze({A:SPEC,B:Object.freeze({...SPEC,offset:3,innerLap:1713.2,outerLap:2113.2,innerStraight:359.1,outerStraight:476.3,straight:359.1,innerWidth:[20,25],outerWidth:[20,25]})});
export const COURSE_KEYS=['1200','1400','1400-outer','1600','1800','2000','2200','2400','2600','3000','3200'];
export const ROUTE_LABELS=Object.freeze({1200:'内回り',1400:'内回り','1400-outer':'外回り',1600:'外回り',1800:'外回り',2000:'内回り',2200:'内回り',2400:'外回り',2600:'外回り',3000:'内回り',3200:'外→内'});
export const DISTANCES=COURSE_KEYS;
// Extra turf beyond the modeled running line, not an official JRA width change.
export const DISPLAY_OUTER_MARGIN=1.25;
export const displayTurfPoint=p=>({...p,width:p.width+DISPLAY_OUTER_MARGIN});
export const DIRT_SPEC=Object.freeze({lap:1517.6,straight:352.7,relief:1.6,widthMin:22,widthMax:25});
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mod=(x,m)=>(x%m+m)%m;
const straight=(a,b)=>[a,b];
function cubic(a,b,c,d,n=360){return Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return a.map((v,k)=>u*u*u*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);});}
const join=(...p)=>p.flatMap((a,i)=>i?a.slice(1):a);
function arc(points){let len=0;return {samples:points.map(([x,z],i)=>{if(i)len+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);return {x,z,s:len};}),get length(){return len;}};}
function bisect(build,target,lo,hi){if(arc(build(lo)).length>target||arc(build(hi)).length<target)throw Error('Hanshin calibration bracket');for(let i=0;i<46;i++){const m=(lo+hi)/2;if(arc(build(m)).length<target)lo=m;else hi=m;}return build((lo+hi)/2);}
function sample(loop,s){const a=loop.samples;let lo=0,hi=a.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(a[m].s<s)lo=m;else hi=m;}const p=a[lo],q=a[hi],ds=q.s-p.s,u=clamp((s-p.s)/ds,0,1);return {x:lerp(p.x,q.x,u),z:lerp(p.z,q.z,u),tx:(q.x-p.x)/ds,tz:(q.z-p.z)/ds};}
// Plan control points traced from the supplied JRA plan: bottom home straight,
// small west turn, oblique shared back stretch, then distinct east bends.
const G=[0,0],I=[356.5,0],O=[473.6,0],P=[-78,0],T=[-104,-207.79],S=[286,-336.49];
const rawPre=join(straight(G,P),cubic(P,[-171,0],[-191,-179.08],T),straight(T,S));
const rawInner=join(cubic(S,[397,-373.12],[472,-133],[473,-95]),cubic([473,-95],[475,-19],[432,0],I));
const rawPost=straight(I,G);
const scaled=(pts,k)=>pts.map(([x,z])=>[x,z*k]);
// Recover the common scale from the calibrated split, not the zero-height home straight.
const scale=bisect(k=>scaled(join(rawPre,rawInner,rawPost),k),SPEC.innerLap,.2,2).find(p=>p[0]===S[0])[1]/S[1];
const pre=scaled(rawPre,scale),inn=scaled(rawInner,scale),post=scaled(rawPost,scale);
function rawOuter(extra){
 const top=[445,-388.96],edge=[622+extra,-205],mid=[600+extra,-73];
 return join(straight(S,top),cubic(top,[555+extra*.25,-425.26-extra*.0825],[643+extra,-284],edge),
  cubic(edge,[603+extra,-133],[622+extra,-94],mid),
  cubic(mid,[561+extra,-35.77],[521.3,0],O),straight(O,I));
}
const common=arc(pre).length+arc(post).length;
const out=bisect(k=>scaled(rawOuter(k),scale),SPEC.outerLap-common,-100,320);
export const LOOPS={inner:arc(join(pre,inn,post)),outer:arc(join(pre,out,post))};
export const SECTIONS=Object.freeze({split:arc(pre).length,mergeInner:SPEC.innerLap-SPEC.innerStraight,mergeOuter:SPEC.outerLap-SPEC.innerStraight,homeInner:SPEC.innerLap-SPEC.innerStraight,homeOuter:SPEC.outerLap-SPEC.outerStraight,sharedFinish:SPEC.innerStraight,firstTurn:78});
export function railSpec(rail='A'){if(!Object.hasOwn(RAILS,rail))throw Error('unsupported Hanshin rail');return RAILS[rail];}
const commonProfile=[[0,0],[80,0],[200,-1.8],[220,-1.9],[356.5,-1.57]];
const innerProfile=[...commonProfile,[510,-1.22],[800,-.08],[1040,0],[1450,0],[1689,0]];
const splitOuter=SPEC.outerLap-SECTIONS.split;
function profile(table,r){for(let i=1;i<table.length;i++){const a=table[i-1],b=table[i];if(r<=b[0])return lerp(a[1],b[1],(r-a[0])/(b[0]-a[0]));}return table.at(-1)[1];}
const outerProfile=[...commonProfile,[470,-.95],[600,0],[910,.5],[Math.min(1200,splitOuter-1),.5],[splitOuter,profile(innerProfile,SPEC.innerLap-SECTIONS.split)]];
export function altitude(kind,r){
 r=mod(r,SPEC[kind+'Lap']);
 if(kind==='inner')return profile(innerProfile,r);
 return r>=splitOuter?profile(innerProfile,r-400):profile(outerProfile,r);
}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function widthBase(kind,s,rail){
 const r=SPEC[kind+'Lap']-s;
 const gateHome=.99*Math.exp(-Math.pow((r-386)/237,4));
 const exactPortal=Math.max(Math.exp(-Math.pow(Math.min(s,r)/250,2)),.92*Math.exp(-Math.pow((s-520)/310,2)),gateHome);
 const branchWeight=smooth(SECTIONS.split,SECTIONS.split+100,s)*smooth(SECTIONS.sharedFinish,SECTIONS.sharedFinish+110,r);
 const branchWidth=.62+.30*Math.cos((s-SECTIONS.split)/255)**2;
 const gateBack=.99*Math.exp(-Math.pow((s-710)/235,4));
 const width=24+lerp(4*Math.max(exactPortal,gateBack),(kind==='outer'?5:4)*Math.max(branchWidth,gateHome,gateBack),branchWeight);
 return rail==='B'?Math.min(25,width-3):width;
}
const byRail={A:{inner:null,outer:null},B:{}};
function buildB(kind){
 const base=LOOPS[kind],lap=SPEC[kind+'Lap'],end=lap-SECTIONS.sharedFinish;
 const knots=[0,SECTIONS.split,end,lap],actual=knots.slice(0,-1).map((start,j)=>{
  const stop=knots[j+1],n=Math.ceil((stop-start)/.45);
  const ps=Array.from({length:n+1},(_,i)=>{const s=lerp(start,stop,i/n),p=sample(base,s),a=sample(base,Math.max(0,s-.35)),b=sample(base,Math.min(lap,s+.35)),norm=Math.hypot(b.x-a.x,b.z-a.z)||1;
   const bend1=smooth(SECTIONS.firstTurn,SECTIONS.firstTurn+35,s)*smooth(SECTIONS.split-255,SECTIONS.split-290,s);
   const r=lap-s,home=SPEC[kind+'Straight'];
   const bend2=smooth(home,home+35,r)*smooth(kind==='inner'?890:1210,kind==='inner'?835:1155,r);
   const offset=3+Math.max(bend1,bend2);
   return [p.x+offset*(b.z-a.z)/norm,p.z-offset*(b.x-a.x)/norm];});
  return {...arc(ps),start,stop,n};
 });
 const target=RAILS.B[kind+'Lap'],split=actual[0].length;
 return actual.map((p,i)=>({...p,from:[0,split,target-SECTIONS.sharedFinish][i],lengthB:[split,target-split-SECTIONS.sharedFinish,SECTIONS.sharedFinish][i]}));
}
function bParts(kind){return byRail.B[kind]??=buildB(kind);}
export function railSections(rail='A'){const sp=railSpec(rail);return {...SECTIONS,split:rail==='A'?SECTIONS.split:bParts('inner')[0].lengthB,mergeInner:sp.innerLap-SECTIONS.sharedFinish,mergeOuter:sp.outerLap-SECTIONS.sharedFinish,homeInner:sp.innerLap-sp.innerStraight,homeOuter:sp.outerLap-sp.outerStraight};}
export function at(kind,station,rail='A'){
 const lap=railSpec(rail)[kind+'Lap'],s=mod(station,lap);let p,a=s;
 if(lap-s<=SECTIONS.sharedFinish+1e-8){p={x:lap-s,z:rail==='A'?0:3,tx:-1,tz:0};a=SPEC[kind+'Lap']-(lap-s);}
 else if(rail==='A')p=sample(LOOPS[kind],s);
 else {const seg=bParts(kind).find(q=>s<=q.from+q.lengthB+1e-8);const scaled=(s-seg.from)*seg.length/seg.lengthB;
  p=sample(seg,scaled);const arr=seg.samples;let lo=0,hi=arr.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(arr[m].s<scaled)lo=m;else hi=m;}
  a=lerp(seg.start,seg.stop,(lo+clamp((scaled-arr[lo].s)/(arr[hi].s-arr[lo].s),0,1))/seg.n);
 }
 return {...p,y:altitude(kind,SPEC[kind+'Lap']-a),kind,station:s,width:widthBase(kind,a,rail)};
}
export function widthAt(kind,s,rail='A'){return at(kind,s,rail).width;}
export function makeRoute(value,rail='A',variant){
 const key=Number(value)===1400&&variant==='outer'?'1400-outer':String(value);
 if(!COURSE_KEYS.includes(key))throw Error('unsupported Hanshin distance');
 const distance=Number.parseInt(key,10),spec=railSpec(rail),finalKind=['1400-outer','1600','1800','2400','2600'].includes(key)?'outer':'inner';
 const finalLap=spec[finalKind+'Lap'],firstKind=distance===3200?'outer':finalKind,firstLap=spec[firstKind+'Lap'];
 const laps=Math.floor(distance/finalLap),partial=distance-laps*finalLap,legs=[];
 // JRA plan: 1400m inner and 1800m outer use the back pocket; 2200m inner and
 // 2600m outer share the far end of the home straight, before the first lap.
 const backJoin=spec.innerLap-1200,homeJoin=firstLap-SECTIONS.sharedFinish;
 if(key==='1400'||distance===1800){
  const remain=firstLap-backJoin,extension=partial-remain;
  if(extension>0){legs.push({kind:'pocket',length:extension,joinKind:firstKind,joinStation:backJoin});legs.push({kind:firstKind,start:backJoin,length:remain});}
  else legs.push({kind:firstKind,start:firstLap-partial,length:partial});
 } else if([2200,2600].includes(distance)){
  legs.push({kind:'chute',length:partial-SECTIONS.sharedFinish,joinKind:firstKind,joinStation:homeJoin});
  legs.push({kind:firstKind,start:homeJoin,length:SECTIONS.sharedFinish});
 } else legs.push({kind:firstKind,start:firstLap-partial,length:partial});
 for(let i=0;i<laps;i++)legs.push({kind:finalKind,start:0,length:finalLap});
 return {key,distance,legs,label:ROUTE_LABELS[key],finalKind,rail,straight:spec[finalKind+'Straight']};
}
export function routeAt(route,d){
 d=clamp(d,0,route.distance);
 for(const leg of route.legs){if(d<=leg.length+1e-8){
  if(leg.kind==='pocket'||leg.kind==='chute'){
   const q=at(leg.joinKind,leg.joinStation,route.rail),left=Math.max(0,leg.length-d);
   const onHome=leg.kind==='chute',y=onHome?altitude('outer',SECTIONS.sharedFinish+left):q.y,tx=onHome?-1:q.tx,tz=onHome?0:q.tz;
   return {...q,x:q.x-tx*left,z:q.z-tz*left,tx,tz,y,kind:leg.kind};
  }
  return at(leg.kind,leg.start+Math.min(d,leg.length),route.rail);
 }d-=leg.length;}
 return at(route.finalKind,0,route.rail);
}
export function gradeAt(route,d){const a=Math.max(0,d-1),b=Math.min(route.distance,d+1);return (routeAt(route,b).y-routeAt(route,a).y)/Math.max(.001,b-a)*100;}
export function curvatureAt(route,d,span=4){const x=Math.max(0,d-span),y=Math.min(route.distance,d+span),a=routeAt(route,x),b=routeAt(route,y);return Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)/Math.max(.001,y-x);}
export function laneAt(route,d,outward=0){
 const p=routeAt(route,d),offset=clamp(outward==='center'?p.width/2-1:Number(outward)||0,0,p.width-2);
 return {...p,x:p.x+p.tz*offset,z:p.z-p.tx*offset,offset};
}
export function measureRoute(route,outward=0,step=.5){
 if(!(step>0&&Number.isFinite(step)))throw Error('invalid step');
 let a=laneAt(route,0,outward),horizontal=0,surface=0,ascent=0,descent=0;
 const n=Math.ceil(route.distance/step);
 for(let i=1;i<=n;i++){const b=laneAt(route,i*route.distance/n,outward),d=Math.hypot(a.x-b.x,a.z-b.z),dy=b.y-a.y;horizontal+=d;surface+=Math.hypot(d,dy);ascent+=Math.max(0,dy);descent+=Math.max(0,-dy);a=b;}
 return {horizontal,surface,ascent,descent,extra:horizontal-route.distance};
}
export function courseLandmarks(value,rail='A'){
 const route=makeRoute(value,rail),out=[];let start=0;
 for(const l of route.legs){if(l.kind==='pocket'||l.kind==='chute')out.push({name:'引込線から合流',distance:start+l.length,source:'JRA平面図を基にした近似'});start+=l.length;}
 for(const [name,rem] of [['最後の直線',route.straight],['ゴール前の急坂',200]])out.push({name,distance:route.distance-rem,source:'JRAコース資料'});
 return out;
}
// Visual-only dirt inside turf; metre station recalibrated to the official lap.
const inner=LOOPS.inner;
const dirt=arc(Array.from({length:1701},(_,i)=>{const p=sample(inner,inner.length*i/1700);return [p.x-p.tz*26,p.z+p.tx*26];}));
export function dirtAt(station){const s=mod(station,DIRT_SPEC.lap),p=sample(dirt,s/DIRT_SPEC.lap*dirt.length);return {...p,kind:'dirt',station:s,width:23,y:profile([[0,0],[70,0],[190,-1.6],[400,-1.1],[900,0],[1517.6,0]],DIRT_SPEC.lap-s)};}
export function courseStrips(rail='A',step=1,{display=false}={}){
 if(!(step>0&&step<=3))throw Error('invalid strip step');
 const sp=railSpec(rail),s=railSections(rail);
 const points=(length,fn)=>{const n=Math.ceil(length/step);return Array.from({length:n+1},(_,i)=>{const p=fn(length*i/n);return display?displayTurfPoint(p):p;});};
 const strips=[{id:'inner',points:points(sp.innerLap,d=>at('inner',d,rail)),closed:true},
  {id:'outer',points:points(s.mergeOuter-s.split,d=>at('outer',s.split+d,rail)),closed:false}];
 for(const [id,key] of [['pocket','1400'],['chute','2200']]){
  const r=makeRoute(key,rail);
  const end=id==='chute'?r.legs[0].length-(SPEC.outerStraight-SPEC.innerStraight):r.legs[0].length;
  strips.push({id,points:points(end,d=>routeAt(r,d)),closed:false});
 }
 return strips;
}
export function stripEdge(p,side){
 const o=side==='inner'?-1:p.width-1;
 return {x:p.x+p.tz*o,y:p.y,z:p.z-p.tx*o};
}
export function courseRailRuns(rail='A',options){
 const strips=courseStrips(rail,.75,options),cellSize=8,grid=new Map();
 const key=(x,z)=>x+','+z,index=x=>Math.floor(x/cellSize);
 for(const strip of strips)for(let i=1;i<strip.points.length;i++){
  const a=strip.points[i-1],b=strip.points[i];
  const quad=[stripEdge(a,'inner'),stripEdge(a,'outer'),stripEdge(b,'outer'),stripEdge(b,'inner')],cell={id:strip.id,quad};
  const xs=quad.map(p=>p.x),zs=quad.map(p=>p.z);
  for(let x=index(Math.min(...xs));x<=index(Math.max(...xs));x++)for(let z=index(Math.min(...zs));z<=index(Math.max(...zs));z++){
   const k=key(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(cell);
  }
 }
 const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
 function hidden(p,id){
  // A 0.65m overlap buffer at junction endpoints keeps posts out of
  // the adjacent usable strip even when its sampled edge is slightly curved.
  for(let x=index(p.x-.65);x<=index(p.x+.65);x++)for(let z=index(p.z-.65);z<=index(p.z+.65);z++)for(const c of grid.get(key(x,z))||[]){
   if(c.id===id)continue;
   const q=c.quad,v=q.map((a,i)=>cross(a,q[(i+1)%4],p));
   const inside=v.every(x=>x>=-1e-7)||v.every(x=>x<=1e-7);
   const distance=(a,b)=>Math.abs(cross(a,b,p))/Math.max(.001,Math.hypot(b.x-a.x,b.z-a.z));
   const near=Math.min(distance(q[0],q[3]),distance(q[1],q[2]));
   if(inside&&(near>.10||(id!=='inner'&&c.id==='inner')))return true;
   // Remove rails close to the centre of the adjoining strip at its end,
   // including the short C-course chute. Do not erase coincident side rails.
   if(near>.65){
    for(const [a,b] of [[q[0],q[1]],[q[2],q[3]]]){
     const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/Math.max(.0001,dx*dx+dz*dz)));
     if(Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t)<.65)return true;
    }
   }
  }
  return false;
 }
 const runs=[];
 for(const strip of strips)for(const side of ['inner','outer']){
  const pts=strip.points.map(p=>stripEdge(p,side));let run=[];
  const flush=()=>{if(run.length>=2)runs.push({id:strip.id,side,points:run});run=[]};
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
   if(hidden(a,strip.id)||hidden(b,strip.id)||hidden(mid,strip.id)){flush();continue}
   if(!run.length)run.push(a);run.push(b);
  }
  flush();
 }
 return runs;
}
