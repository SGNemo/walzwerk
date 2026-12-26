const K=require('./load.js'); const {FEATURES,RIGS,Slot,newMachine,applyChoice,rng32,C}=K;
if(process.argv[3]) eval(process.argv[3]);
function run(mi,rigs,N){ const M=newMachine(mi,0); for(const f of FEATURES) applyChoice(M,f.id); for(const r of rigs) applyChoice(M,r); const out=[]; let cur=0,normal=0,tot=0,hot=0,rg=0;
  const s=new Slot(M,rng32(7),{spin(h){ if(!h){ if(normal>0&&normal%30===0){ out.push(cur); cur=0; } normal++; } }, win(w,a,m,st,h){ cur+=a/M.unit; tot+=a/M.unit; if(h) hot+=a/M.unit; }}); while(normal<N) s.tick(0.5);
  out.sort((a,b)=>a-b); const q=x=>Math.round(out[Math.floor(out.length*x)]); return `je Dreh ${(tot/normal).toFixed(0)}, Freispiel-Anteil ${(hot/tot*100).toFixed(0)}%, Freispiele alle ${Math.round(normal/Math.max(1,s.rages))} Drehs | 30 Drehs: p10 ${q(.1)} p25 ${q(.25)} p50 ${q(.5)} p75 ${q(.75)} p90 ${q(.9)}`; }
const N=+process.argv[2]||150000;
for(const mi of (global.ONLY||[0,1])){ console.log('Automat',mi+1); console.log('  ohne Rigs   ',run(mi,[],N)); console.log('  4 Rigs      ',run(mi,['stone','wild','stack','pay'],N)); console.log('  8 Rigs      ',run(mi,['stone','wild','stack','pay','stone','wild','star','pay'],N)); }
