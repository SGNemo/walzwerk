// Loads the pure game logic (between //#core-start and //#core-end) out of the prototype page.
const fs=require('fs'), path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','prototype','index.html'),'utf8');
const core=html.split('//#core-start')[1].split('//#core-end')[0];
module.exports=new Function(core+';return {C,MACHINES,COST,FEATURES,RIGS,Game,Slot,newMachine,applyChoice,choices};')();
module.exports.rng32=function(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
