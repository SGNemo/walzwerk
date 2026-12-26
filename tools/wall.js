const K=require('./load.js'); const {C,MACHINES,Game,rng32}=K;
if(process.argv[3]) eval(process.argv[3]);
const N=+process.argv[2]||150;
for(const mi of [0,1]) for(const when of ['4 Ausbauten','5 Ausbauten','voll','voll +60s','voll +120s']){ let ok=0,n=0;
  for(let i=0;i<N;i++){ const g=new Game(rng32(17+i*13),null); let t=0, fullAt=-1, tried=false;
    while(t<2400){ g.tick(0.03); t+=0.03;
      if(g.pause){ const o=g.pause.options; g.choose(o[Math.floor(g.rng()*o.length)].id); }
      if(g.event){ const e=g.event; if(g.M.mi===mi&&tried){ n++; if(e.type==='bossWon') ok++; break; } g.resolveEvent(); }
      g.buy(); const got=g.M.got.length; if(got===6&&fullAt<0) fullAt=t; if(got<6) fullAt=-1;
      if(g.M.mi<mi){ if(!g.boss&&g.recent.length>=C.ROLL&&g.roll()>=MACHINES[g.M.mi].boss.hp) g.startBoss(); continue; }
      if(!tried&&!g.boss){ const go=when==='4 Ausbauten'?got>=4:when==='5 Ausbauten'?got>=5:when==='voll'?got>=6:when==='voll +60s'?(fullAt>=0&&t-fullAt>=60):(fullAt>=0&&t-fullAt>=120); if(go){ g.startBoss(); tried=true; } } } }
  console.log(`Automat ${mi+1}, Angriff bei ${when.padEnd(12)}: ${(ok/Math.max(1,n)*100).toFixed(0)}% gebrochen (${n})`); }
