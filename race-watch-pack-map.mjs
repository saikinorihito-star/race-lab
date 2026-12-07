// Shared live pack map. Expand the occupied lateral band, not the empty
// outer half of the course. This is display-only; no physics or rank changes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function packMapCoordinates(horses,width,height,courseWidth,direction='ltr'){
 if(!horses.length)return {points:[],spread:0};
 const progress=h=>h.distance+(h.postDistance||0);
 const positions=horses.map(horse=>{
  const w=Math.max(1,courseWidth(horse));
  return {horse,d:progress(horse),lateral:clamp(w/2-horse.lane,0,w)};
 });
 const lead=Math.max(...positions.map(p=>p.d)),tail=Math.min(...positions.map(p=>p.d));
 const min=Math.min(...positions.map(p=>p.lateral)),max=Math.max(...positions.map(p=>p.lateral));
 const span=Math.max(40,lead-tail+16),mid=(lead+tail)/2;
 // A minimum 4m display band avoids exaggerating tiny lane movements.
 // Equal actual offsets keep equal y; markers may overlap deliberately.
 const lateralSpan=Math.max(4,max-min),center=(min+max)/2;
 const xPad=Math.min(12,width/2),yPad=Math.min(10,height/2);
 // Right-handed venues run toward screen-left; keep lane height and marker text unchanged.
 const sign=direction==='rtl'?-1:1;
 const points=positions.map(p=>({horse:p.horse,
  x:clamp(width/2+sign*(p.d-mid)/span*Math.max(0,width-34),xPad,width-xPad),
  y:clamp(height/2+(p.lateral-center)/lateralSpan*Math.max(0,height-2*yPad),yPad,height-yPad)
 })).sort((a,b)=>progress(a.horse)-progress(b.horse)||b.horse.number-a.horse.number);
 return {points,spread:lead-tail};
}

// Render pose is clamped exactly like Tokyo's model, not raw physics lane.
export function clampTokyoVisualLane(width,lane){
 return Math.max(-width/2+.62,Math.min(width/2-.62,lane));
}
// Cache only identical displayed state. A resize, selection, gate reset,
// seek, or changed position invalidates immediately, even while paused.
export function packMapFrameKey(horses,width,height,dpr,selected,direction='ltr'){
 return JSON.stringify([width,height,dpr,selected,direction,...horses.map(h=>[h.number,h.idx,h.distance,h.postDistance||0,h.lane,h.mapWidth])]);
}
