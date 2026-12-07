// Kyoto turf (clockwise). Official JRA dimensions and 2026 field limits.
// Intermediate XY/elevation/width reconstructed from published diagrams; not surveyed.
// https://www.jra.go.jp/facilities/race/kyoto/course/
// https://www.jra.go.jp/keiba/program/2026/pdf/bangumi_ippan.pdf#page=13
const freeze=Object.freeze;
const spec=(offset,innerLap,outerLap,innerStraight,outerStraight,innerWidth,outerWidth)=>freeze({offset,innerLap,outerLap,innerStraight,outerStraight,straight:innerStraight,innerWidth:freeze(innerWidth),outerWidth:freeze(outerWidth),innerRelief:3.1,outerRelief:4.3,turn:'right'});
export const RAILS=freeze({A:spec(0,1782.8,1894.3,328.4,403.7,[27,38],[24,38]),B:spec(4,1802.2,1913.6,323.4,398.7,[24,35],[21,35]),C:spec(7,1821.1,1932.4,323.4,398.7,[21,32],[18,32]),D:spec(10,1839.9,1951.3,323.4,398.7,[18,29],[15,29])});
export const SPEC=RAILS.A;
export const COURSE_KEYS=freeze(['1100','1200','1400','1400-outer','1600','1600-outer','1800','2000','2000-outer','2200','2400','3000','3200']);
export const DISTANCES=COURSE_KEYS;
const outerKeys=new Set(['1400-outer','1600-outer','1800','2000-outer','2200','2400','3000','3200']);
export const ROUTE_LABELS=freeze(Object.fromEntries(COURSE_KEYS.map(k=>[k,outerKeys.has(k)?'外回り':'内回り'])));
const fieldRows={1100:[18,18,16,16],1200:[18,18,18,16],1400:[18,18,18,18],'1400-outer':[18,18,18,18],1600:[18,18,18,18],'1600-outer':[18,18,18,18],1800:[18,18,18,18],2000:[18,18,18,16],'2000-outer':[16,16,14,14],2200:[18,18,18,18],2400:[18,18,18,18],3000:[18,16,16,14],3200:[18,18,18,18]};
export const FIELD_LIMITS=freeze(Object.fromEntries(Object.entries(fieldRows).map(([k,v])=>[k,freeze(v)])));
export const DIRT_SPEC=freeze({lap:1607.6,straight:329.1,relief:3,widthMin:25,widthMax:25});
export const DISPLAY_OUTER_MARGIN=1.25;
export const displayTurfPoint=p=>({...p,width:p.width+DISPLAY_OUTER_MARGIN});
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mod=(x,m)=>(x%m+m)%m;
function smooth(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const straight=(a,b)=>[a,b];
function cubic(a,b,c,d,n=360){return Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return a.map((v,k)=>u*u*u*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);});}
const join=(...p)=>p.flatMap((a,i)=>i?a.slice(1):a);
function arc(points){let len=0;return {samples:points.map(([x,z],i)=>{if(i)len+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);return {x,z,s:len};}),length:len};}
function bisect(build,target,lo,hi){if(arc(build(lo)).length>target||arc(build(hi)).length<target)throw Error('Kyoto calibration bracket');for(let i=0;i<48;i++){const m=(lo+hi)/2;if(arc(build(m)).length<target)lo=m;else hi=m;}return (lo+hi)/2;}
function sample(loop,s){const a=loop.samples;let lo=0,hi=a.length-1;s=clamp(s,0,loop.length);while(hi-lo>1){const m=(lo+hi)>>1;if(a[m].s<s)lo=m;else hi=m;}const p=a[lo],q=a[hi],ds=q.s-p.s,u=clamp((s-p.s)/ds,0,1);return {x:lerp(p.x,q.x,u),z:lerp(p.z,q.z,u),tx:(q.x-p.x)/ds,tz:(q.z-p.z)/ds};}
// Finish at (0,0); home runs toward negative X. Common first/second turns and
// oblique back straight; the third turn forks and the fourth turn merges.
const G=[0,0],P=[-85,0],T=[-105,-263],S=[310,-338],I=[328.4,0],O=[403.7,0];
const rawWest=join(straight(G,P),cubic(P,[-245,0],[-260,-235],T));
const rawPre=join(rawWest,straight(T,S));
const rawInner=join(cubic(S,[475,-367.82],[538,-235],[527,-139]),cubic([527,-139],[516,-43],[432,0],I));
const rawPost=straight(I,G);
const scaled=(pts,k)=>pts.map(([x,z])=>[x,z*k]);
const scale=bisect(k=>scaled(join(rawPre,rawInner,rawPost),k),SPEC.innerLap,.2,3);
const west=scaled(rawWest,scale),pre=scaled(rawPre,scale),inn=scaled(rawInner,scale),post=scaled(rawPost,scale);
function rawOuter(extra){
 const top=[385,-370],edge=[550+extra,-205],mid=[550+extra,-105];
 return join(cubic(S,[340,-343.42],[350,-370],top),cubic(top,[510+extra*.2,-370],[550+extra,-310],edge),cubic(edge,[550+extra,-170],[550+extra,-140],mid),cubic(mid,[550+extra,-45],[485,0],O),straight(O,I));
}
const common=arc(pre).length+arc(post).length;
const extra=bisect(k=>scaled(rawOuter(k),scale),SPEC.outerLap-common,-80,400);
const out=scaled(rawOuter(extra),scale);
export const LOOPS=freeze({inner:arc(join(pre,inn,post)),outer:arc(join(pre,out,post))});
const aSplit=arc(pre).length,aBack=arc(west).length;
export const SECTIONS=freeze({split:aSplit,backJoin:aBack,mergeInner:SPEC.innerLap-SPEC.innerStraight,mergeOuter:SPEC.outerLap-SPEC.innerStraight,homeInner:SPEC.innerLap-SPEC.innerStraight,homeOuter:SPEC.outerLap-SPEC.outerStraight,sharedFinish:SPEC.innerStraight,firstTurn:85});
export function railSpec(rail='A'){if(!Object.hasOwn(RAILS,rail))throw Error('unsupported Kyoto rail');return RAILS[rail];}
const cache=new Map();
function baseAt(kind,s){return sample(LOOPS[kind],s)}
function shifted(kind,s,rail){
 const lap=SPEC[kind+'Lap'],p=baseAt(kind,s),d=railSpec(rail).offset;
 if(!d)return p;
 const a=baseAt(kind,Math.max(0,s-.4)),b=baseAt(kind,Math.min(lap,s+.4)),norm=Math.hypot(b.x-a.x,b.z-a.z)||1;
 // Official straight offsets 4/7/10; curve offsets 3/6/9.
 const westCurve=smooth(75,110,s)*smooth(aBack+20,aBack-20,s);
 const r=lap-s,home=SPEC[kind+'Straight'];
 const eastCurve=smooth(home-10,home+30,r)*smooth(lap-aSplit+20,lap-aSplit-20,r);
 const shift=d-Math.max(westCurve,eastCurve);
 return {...p,x:p.x+shift*(b.z-a.z)/norm,z:p.z-shift*(b.x-a.x)/norm};
}
function parts(kind,rail){
 const key=kind+rail;if(cache.has(key))return cache.get(key);
 const baseLap=SPEC[kind+'Lap'],sp=railSpec(rail),lap=sp[kind+'Lap'];
 const knots=[0,aBack,aSplit,baseLap-SPEC[kind+'Straight'],baseLap-SPEC.innerStraight,baseLap].filter((x,i,a)=>i===0||x>a[i-1]+1e-8);
 const segs=knots.slice(0,-1).map((start,j)=>{
  const stop=knots[j+1],n=Math.ceil((stop-start)/.5);
  const ps=Array.from({length:n+1},(_,i)=>{const p=shifted(kind,lerp(start,stop,i/n),rail);return [p.x,p.z]});
  return {...arc(ps),start,stop,n};
 });
 const preLen=segs[0].length+segs[1].length;
 const straightLen=sp[kind+'Straight'],merge=lap-sp.innerStraight;
 const stations=[0,segs[0].length,preLen,lap-straightLen,...(kind==='outer'?[merge]:[]),lap];
 const result=segs.map((p,i)=>({...p,from:stations[i],to:stations[i+1]}));
 if(result.some(p=>!(p.to>p.from)))throw Error('Kyoto station ordering '+key);
 cache.set(key,result);return result;
}
export function railSections(rail='A'){
 const sp=railSpec(rail),p=parts('inner',rail);
 return {...SECTIONS,split:p[1].to,backJoin:p[0].to,mergeInner:sp.innerLap-sp.innerStraight,mergeOuter:sp.outerLap-sp.innerStraight,homeInner:sp.innerLap-sp.innerStraight,homeOuter:sp.outerLap-sp.outerStraight,sharedFinish:sp.innerStraight};
}
function profile(table,r){for(let i=1;i<table.length;i++){const a=table[i-1],b=table[i];if(r<=b[0])return lerp(a[1],b[1],(r-a[0])/(b[0]-a[0]));}return table.at(-1)[1];}
const commonProfile=[[0,0],[250,-.3],[400,0]];
const innerR=SPEC.innerLap-aSplit,outerR=SPEC.outerLap-aSplit;
// Common elevation at the fork; independent crests on both branches. The
// chart is distance-to-finish (read right to left in running direction).
const splitY=1.5;
const innerPeakR=Math.min(850,innerR-12),outerPeakR=Math.min(830,outerR-12);
const innerProfile=[...commonProfile,[600,.2],[innerPeakR,2.8],[Math.min(innerPeakR+50,innerR-1),2.8],[innerR,splitY],[Math.max(innerR+30,1090),.1],[1200,0],[SPEC.innerLap,0]].sort((a,b)=>a[0]-b[0]);
const outerProfile=[...commonProfile,[680,.5],[outerPeakR,4],[outerR,splitY]].sort((a,b)=>a[0]-b[0]);
export function altitude(kind,r){
 r=mod(r,SPEC[kind+'Lap']);
 return kind==='inner'?profile(innerProfile,r):r>=outerR?profile(innerProfile,r-(SPEC.outerLap-SPEC.innerLap)):profile(outerProfile,r);
}
function widthBase(kind,s,rail){
 const [min,max]=railSpec(rail)[kind+'Width'],lap=SPEC[kind+'Lap'],r=lap-s;
 // Wide shared straights and starting pockets, tighter around the curves.
 const west=smooth(85,155,s)*smooth(aBack-15,aBack-100,s);
 const east=smooth(aSplit+25,aSplit+135,s)*smooth(SPEC[kind+'Straight']+5,SPEC[kind+'Straight']+100,r);
 return max-(max-min)*Math.max(west,east);
}
export function at(kind,station,rail='A'){
 if(!['inner','outer'].includes(kind))throw Error('unsupported Kyoto loop');
 const lap=railSpec(rail)[kind+'Lap'],s=mod(station,lap),ps=parts(kind,rail),seg=ps.find(q=>s<=q.to+1e-8)??ps.at(-1),t=clamp((s-seg.from)/(seg.to-seg.from),0,1);
 const distance=t*seg.length,p=sample(seg,distance),arr=seg.samples;let lo=0,hi=arr.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(arr[m].s<distance)lo=m;else hi=m;}
 const a=lerp(seg.start,seg.stop,(lo+clamp((distance-arr[lo].s)/(arr[hi].s-arr[lo].s),0,1))/seg.n);
 return {...p,y:altitude(kind,SPEC[kind+'Lap']-a),kind,station:s,width:widthBase(kind,a,rail)};
}
export function widthAt(kind,s,rail='A'){return at(kind,s,rail).width;}
export function makeRoute(value,rail='A',variant){
 const key=variant==='outer'&&[1400,1600,2000].includes(Number(value))?String(value)+'-outer':String(value);
 if(!COURSE_KEYS.includes(key))throw Error('unsupported Kyoto distance '+key);
 const distance=Number.parseInt(key,10),sp=railSpec(rail),finalKind=outerKeys.has(key)?'outer':'inner',lap=sp[finalKind+'Lap'],sections=railSections(rail),laps=Math.floor(distance/lap),partial=distance-laps*lap,legs=[];
 const start=lap-partial;
 if(laps===0&&start<sections.backJoin){
  const remain=lap-sections.backJoin;
  legs.push({kind:'pocket',length:partial-remain,joinKind:finalKind,joinStation:sections.backJoin});
  legs.push({kind:finalKind,start:sections.backJoin,length:remain});
 }else if(distance===2400&&partial>sp.outerStraight){
  const joinStation=lap-sp.outerStraight;
  legs.push({kind:'chute',length:partial-sp.outerStraight,joinKind:finalKind,joinStation});
  legs.push({kind:finalKind,start:joinStation,length:sp.outerStraight});
 }else legs.push({kind:finalKind,start,length:partial});
 for(let i=0;i<laps;i++)legs.push({kind:finalKind,start:0,length:lap});
 return {key,distance,legs,label:ROUTE_LABELS[key],finalKind,rail,straight:sp[finalKind+'Straight']};
}
export function routeAt(route,d){
 d=clamp(d,0,route.distance);
 for(const leg of route.legs){if(d<=leg.length+1e-8){
  if(leg.kind==='pocket'||leg.kind==='chute'){
   const q=at(leg.joinKind,leg.joinStation,route.rail),left=Math.max(0,leg.length-d),tx=leg.kind==='chute'?-1:q.tx,tz=leg.kind==='chute'?0:q.tz;
   return {...q,x:q.x-tx*left,z:q.z-tz*left,tx,tz,kind:leg.kind};
  }
  return at(leg.kind,leg.start+Math.min(d,leg.length),route.rail);
 }d-=leg.length;}
 return at(route.finalKind,0,route.rail);
}
export function gradeAt(route,d){const a=Math.max(0,d-1),b=Math.min(route.distance,d+1);return (routeAt(route,b).y-routeAt(route,a).y)/Math.max(.001,b-a)*100;}
export function curvatureAt(route,d,span=4){const x=Math.max(0,d-span),y=Math.min(route.distance,d+span),a=routeAt(route,x),b=routeAt(route,y);return Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)/Math.max(.001,y-x);}
export function laneAt(route,d,outward=0){const p=routeAt(route,d),offset=clamp(outward==='center'?p.width/2-1:Number(outward)||0,0,p.width-2);return {...p,x:p.x+p.tz*offset,z:p.z-p.tx*offset,offset};}
export function measureRoute(route,outward=0,step=.5){
 if(!(step>0&&Number.isFinite(step)))throw Error('invalid step');
 let a=laneAt(route,0,outward),horizontal=0,surface=0,ascent=0,descent=0;
 const n=Math.ceil(route.distance/step);
 for(let i=1;i<=n;i++){const b=laneAt(route,i*route.distance/n,outward),d=Math.hypot(a.x-b.x,a.z-b.z),dy=b.y-a.y;horizontal+=d;surface+=Math.hypot(d,dy);ascent+=Math.max(0,dy);descent+=Math.max(0,-dy);a=b;}
 return {horizontal,surface,ascent,descent,extra:horizontal-route.distance};
}
export function officialFieldCapacity(route){return FIELD_LIMITS[route.key]?.['ABCD'.indexOf(route.rail)]??null;}
export function startCapacity(route){return Math.min(officialFieldCapacity(route),1+Math.floor((routeAt(route,0).width-4.45)/1.12+1e-8));}
export function trialFieldCounts(route){const cap=startCapacity(route);return [...new Set([1,8,12,cap])].filter(n=>n<=cap).sort((a,b)=>a-b);}
export function courseLandmarks(value,rail='A'){
 const route=makeRoute(value,rail),out=[];let start=0;
 for(const l of route.legs){if(l.kind==='pocket'||l.kind==='chute')out.push({name:'引込線から合流',distance:start+l.length,source:'JRA平面図を基にした近似'});start+=l.length;}
 for(const [name,rem] of [['最後の直線',route.straight],['3コーナー付近の坂',800]])if(route.distance>=rem)out.push({name,distance:route.distance-rem,source:'JRAコース資料'});
 return out;
}
// Visual-only dirt inside turf; calibrated station, approximate XY.
const dirt=arc(Array.from({length:1801},(_,i)=>{const p=baseAt('inner',SPEC.innerLap*i/1800);return [p.x-p.tz*30,p.z+p.tx*30];}));
export function dirtAt(station){const s=mod(station,DIRT_SPEC.lap),p=sample(dirt,s/DIRT_SPEC.lap*dirt.length);return {...p,kind:'dirt',station:s,width:25,y:profile([[0,0],[300,0],[540,0],[740,2.6],[840,3],[1030,.3],[1250,0],[1607.6,0]],DIRT_SPEC.lap-s)};}
export function courseStrips(rail='A',step=1,{display=false}={}){
 if(!(step>0&&step<=3))throw Error('invalid strip step');
 const sp=railSpec(rail),s=railSections(rail);
 const points=(length,fn)=>{const n=Math.ceil(length/step);return Array.from({length:n+1},(_,i)=>{const p=fn(length*i/n);return display?displayTurfPoint(p):p;});};
 const strips=[{id:'inner',points:points(sp.innerLap,d=>at('inner',d,rail)),closed:true},{id:'outer',points:points(s.mergeOuter-s.split,d=>at('outer',s.split+d,rail)),closed:false}];
 const pocket=COURSE_KEYS.map(k=>makeRoute(k,rail)).filter(r=>r.legs[0].kind==='pocket').sort((a,b)=>b.legs[0].length-a.legs[0].length)[0];
 if(pocket)strips.push({id:'pocket',points:points(pocket.legs[0].length,d=>routeAt(pocket,d)),closed:false});
 const chute=makeRoute('2400',rail);
 if(chute.legs[0].kind==='chute')strips.push({id:'chute',points:points(chute.legs[0].length,d=>routeAt(chute,d)),closed:false});
 return strips;
}
export function stripEdge(p,side){const o=side==='inner'?-1:p.width-1;return {x:p.x+p.tz*o,y:p.y,z:p.z-p.tx*o};}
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
