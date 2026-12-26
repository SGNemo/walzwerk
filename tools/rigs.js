const K=require('./load.js'); const {FEATURES,Slot,newMachine,applyChoice,rng32}=K;
const mi=+process.argv[2], N=+process.argv[3], SEEDS=[11,22,33,44];
function income(setup){ let tot=0,normal=0; for(const sd of SEEDS){ const M=newMachine(mi,0); for(const f of FEATURES) applyChoice(M,f.id); setup(M); let n=0;
  const s=new Slot(M,rng32(sd),{spin(hot){ if(!hot){ n++; normal++; } }, win(w,a){ tot+=a/M.unit; }}); while(n<N/SEEDS.length) s.tick(0.5); } return tot/normal; }
const rep=(M,i,from,to)=>{ const k=M.strips[i].indexOf(from); if(k>=0) M.strips[i][k]=to; };
const V={ stone:M=>applyChoice(M,'stone'), wild:M=>applyChoice(M,'wild'), stack:M=>applyChoice(M,'stack'), star:M=>applyChoice(M,'star'), gold:M=>applyChoice(M,'gold') };
const t0=Date.now(), base=income(()=>{}); console.log('Automat',mi+1,'Basis',base.toFixed(0),'('+((Date.now()-t0)/1000).toFixed(1)+' s)');
for(const k in V) console.log('  '+k.padEnd(18)+' +'+((income(V[k])/base-1)*100).toFixed(0)+'%');
