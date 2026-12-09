// Shared timing summaries for the browser probe and the repeatable Node benchmark.
export function summarizeMs(values){
 if(!Array.isArray(values)||!values.length||values.some(x=>!Number.isFinite(x)||x<0))
  throw new TypeError('Expected non-negative timing samples');
 const s=[...values].sort((a,b)=>a-b),middle=Math.floor(s.length/2);
 return {count:s.length,meanMs:s.reduce((a,b)=>a+b,0)/s.length,
  medianMs:s.length%2?s[middle]:(s[middle-1]+s[middle])/2,
  p95Ms:s[Math.ceil(.95*s.length)-1],maxMs:s.at(-1)};
}
export function summarizeFrames(values){
 const timing=summarizeMs(values);
 if(!timing.meanMs)throw new TypeError('Frame intervals must have positive mean');
 return {...timing,avgFps:1000/timing.meanMs,over33msPct:100*values.filter(ms=>ms>1000/30).length/timing.count};
}
export function percentChange(before,after){
 if(!Number.isFinite(before)||before<=0||!Number.isFinite(after)||after<0)
  throw new TypeError('Expected valid before/after measures');
 return 100*(after-before)/before;
}
