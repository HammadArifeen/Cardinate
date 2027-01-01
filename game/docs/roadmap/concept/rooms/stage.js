// opens the real game at a real mid-stage state
const { chromium } = require('playwright');
const FLAGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
exports.launch=()=>chromium.launch({args:FLAGS});
exports.stage = async (b,{w=390,h=844,world=0,boss=false,plays=5,seed='rooms',reduced=false,dsf=2,safe=0}) => {
  const c = await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,hasTouch:true,isMobile:true}); const p = await c.newPage(); const errs=[];
  p.on('pageerror',e=>errs.push('PE '+e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:5311/'); await p.waitForTimeout(1500);
  await p.evaluate(async({world,boss,plays,seed,reduced})=>{
    const m=(await import('/src/meta/index.ts')).meta,g=await import('/src/ui/game.ts'),B=await import('/scripts/bots.ts'),st=await import('/src/ui/store.ts');const {engine}=await import('/src/engine/index.ts');
    m.profile.value={...m.profile.value,tutorialDone:true,level:12,runs:12,globs:900,seenHints:['turn','slick','prime','ability','fizz','zing','special','toss','full','place','boss'].map(x=>'tip.'+x),settings:{...m.profile.value.settings,reducedMotion:reduced}};
    const cfg={mode:'run',companion:['sparky','gulp','slick','mimi','peep'][world],companionLevel:3,grime:0};
    let s=null; const bot={skill:'good',pops:'smart',rng:{rng:77}}; const wantIdx=(world%3)*4+(boss?3:1);
    for(let k=0;k<40&&!s;k++){let t=engine.newRun({...cfg,seed:seed+k}).state;
      for(let n=0;n<400&&!s&&t.phase.t!=='over'&&t.phase.t!=='won';n++){ if(t.phase.t==='stage'&&t.stage.index===wantIdx&&t.stage.status==='playing'){s=structuredClone(t);break}
        const mv=t.phase.t==='stage'?(t.stage.status==='failed'?[{t:'finish'}]:B.stageMove(t,bot)):[B.menuMove(t,bot)];
        for(const a of mv){const r=engine.apply(t,a);if(r.error){t={phase:{t:'over'}};break}t=r.state} } }
    if(!s)throw Error('no state');
    for(let i=0;i<plays;i++){const mv=B.stageMove(s,bot).filter(a=>a.t!=='pop');let moved=false;for(const a of mv){const r=engine.apply(s,a);if(!r.error&&r.state.phase.t==='stage'&&r.state.stage.status==='playing'){s=r.state;moved=true}else if(!r.error){i=99}}if(!moved&&!mv.length)continue;}
    s.stage.world=world; if('world' in s)s.world=world;
    window.G=g;window.ST=st;{const {Board}=await import('/src/board/board.ts');const o=Board.prototype.paintBase;Board.prototype.paintBase=function(){window.BOARD=this;if(window.FRAME)window.FRAME(this);else o.call(this)};}g.savedRun.value=s;await g.resumeRun();st.world.value=world;
  },{world,boss,plays,seed,reduced});
  await p.waitForSelector('.rn-bar'); await p.waitForTimeout(1200);
  await p.evaluate(()=>document.querySelector('.rn-intro')?.click?.());
  return {p,errs,c};
};
