// Diagnostic counters only. No influence on speed, lane or tactics.
// A tracked pass is a lane decision against a specified slower runner ahead.
// Success = at least 5 reference metres clear within 125m of the decision,
// before another decision supersedes it or either runner finishes.
// A decision without an identified opponent is reported separately.
export function recordPassDecision(h,opponent,inside){
 if(!h.passAttempts||!h.passAudit)h.passAudit={success:0,unsuccessful:0,untracked:0,insideSuccess:0,outsideSuccess:0,pending:null};
 const a=h.passAudit;
 if(a.pending){a.unsuccessful++;a.pending=null}
 if(!opponent||opponent.idx===h.idx||opponent.distance<=h.distance){a.untracked++;return}
 a.pending={opponent:opponent.idx,inside:!!inside,start:h.distance};
}
export function updatePassAudit(h,horses){
 const a=h.passAttempts>0?h.passAudit:null,p=a?.pending;if(!p)return;
 const other=horses.find(o=>o.idx===p.opponent);
 if(other&&h.distance-p.start<=125&&!other.finished&&h.distance-other.distance>=5){
  a.success++;if(p.inside)a.insideSuccess++;else a.outsideSuccess++;a.pending=null;
 }else if(!other||h.finished||other.finished||h.distance-p.start>=125){a.unsuccessful++;a.pending=null}
}
export function summarizePassAudit(horses){
 const out={attempts:0,success:0,unsuccessful:0,untracked:0,pending:0,insideSuccess:0,outsideSuccess:0,trafficSeconds:0};
 for(const h of horses){
  const attempts=h.passAttempts||0,a=attempts?h.passAudit:null;
  out.attempts+=attempts;out.trafficSeconds+=h.trafficSeconds||0;
  if(!a){out.untracked+=attempts;continue}
  for(const k of ['success','unsuccessful','untracked','insideSuccess','outsideSuccess'])out[k]+=a[k]||0;
  out.pending+=Number(!!a.pending);
 }
 const evaluated=out.success+out.unsuccessful;
 return {...out,evaluated,rate:evaluated?out.success/evaluated:null};
}
export function passAuditText(horses){
 const a=summarizePassAudit(horses);
 return '追い抜き成立 '+a.success+'／'+a.evaluated+'件'+(a.rate===null?'（判定対象なし）':'（'+(a.rate*100).toFixed(1)+'%）')+'｜対象不明 '+a.untracked+'件'+(a.pending?'｜判定中 '+a.pending+'件':'');
}
