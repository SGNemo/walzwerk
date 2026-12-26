const K=require('./load.js'); const {FEATURES,Slot,newMachine,applyChoice,rng32}=K;
for(const mi of [0,1]){ const M=newMachine(mi,0); for(const f of FEATURES) applyChoice(M,f.id); const by={a:0,b:0,c:0,d:0,e:0}; let tot=0,n=0;
  const s=new Slot(M,rng32(5),{spin(h){ if(!h) n++; }, win(w,amt,mult){ for(const x of w){ by[x.t]+=x.amount*mult; tot+=x.amount*mult; } }}); while(n<400000) s.tick(0.5);
  console.log('Automat',mi+1,Object.keys(by).map(k=>k+' '+(by[k]/tot*100).toFixed(0)+'%').join('  ')); }
