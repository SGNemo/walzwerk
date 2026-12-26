const K=require('./load.js'); const {C,MACHINES,COST,Game,rng32}=K;
if(process.argv[3]) eval(process.argv[3]);
const p90=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length*.9)]; const N=+process.argv[2]||40, med=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:NaN, R=x=>Math.round(x);
for(const policy of ['zufall','joker zuerst']){
  const buyT=[[],[]], bossT=[[],[]], tries=[[],[]], lvlAtBoss=[[],[]], lvl5=[[],[]]; let unfinished=0;
  for(let i=0;i<N;i++){ const g=new Game(rng32(3+i*29),null); let t=0, t0=0, lastTry=-99, tr=0, nb=0, lastBuy=0;
    while(!g.done&&t<3600){ g.tick(0.03); t+=0.03;
      if(g.pause){ const o=g.pause.options; const pick=policy==='zufall'?o[Math.floor(g.rng()*o.length)]:(o.find(x=>x.id==='wild')||o.find(x=>x.id==='stone')||o.find(x=>x.id==='pay')||o[0]); g.choose(pick.id); }
      if(g.event){ const e=g.event, mi=g.M.mi; if(e.type==='bossWon'){ bossT[mi].push(t-t0); tries[mi].push(tr); lvlAtBoss[mi].push(g.M.level); t0=t; tr=0; nb=0; lastBuy=t; } g.resolveEvent(); lastTry=t; }
      if(g.buy()){ (buyT[g.M.mi][nb]=buyT[g.M.mi][nb]||[]).push(t-lastBuy); lastBuy=t; nb++; }
      if(!g.boss&&!g.beaten[g.M.mi]&&g.recent.length>=C.ROLL&&g.roll()>=MACHINES[g.M.mi].boss.hp*0.85&&t-lastTry>8){ g.startBoss(); tr++; } }
    if(!g.done) unfinished++; }
  console.log('## Rigs:',policy,'| nicht fertig in 60 min:',unfinished,'von',N);
  for(const mi of [0,1]) console.log(`  Automat ${mi+1}: Ausbau nach je ${buyT[mi].map(a=>R(med(a))+'s').join(' ')} | Boss gebrochen nach ${R(med(bossT[mi]))}s (Versuche Median ${med(tries[mi])}, p90 ${p90(tries[mi])}; Zeit p90 ${R(p90(bossT[mi]))}s; Stufe ${med(lvlAtBoss[mi])})`); }
