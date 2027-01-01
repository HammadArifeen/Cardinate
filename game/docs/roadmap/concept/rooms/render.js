const fs=require('fs');const {launch,stage}=require('./stage');
const ROOMS=['bathroom','kitchen','pool','laundry','museum'];
async function shoot(b,{room=0,w=390,h=844,boss=false,mess=0,out,before=false,plays=5,seed='rooms'}){
 const {p,errs}=await stage(b,{w,h,world:room,boss,plays,seed});await p.waitForTimeout(3800);
 if(before)await p.screenshot({path:before});
 const L=await p.evaluate(()=>{const l=BOARD.l,H=document.querySelector('.rn-host').getBoundingClientRect(),q=document.querySelector('.rn-bar').getBoundingClientRect();const tw=Math.min(l.w-24,l.side+40);
  return {w:innerWidth,h:innerHeight,hud:Math.round(H.top),cell:l.cell,bx:l.bx,by:H.top+l.by,B:{x:l.bx-7,y:H.top+l.by-7,s:l.side+14},T:{x:(l.w-tw)/2,y:H.top+l.trayY,w:tw,h:l.trayH},bar:Math.round(q.top)}});
 const S=require('./'+ROOMS[room])(L,{boss,mess});if(boss)S.night=`<rect width='${L.w}' height='${L.h}' fill='#2A1533' opacity='.46'/><path d='M${L.w-52} 70L${L.w*.1} ${L.h}H${L.w*.78}Z' fill='#FFC21A' opacity='.13'/><path d='M${L.w-52} 70L${L.w*.28} ${L.h}H${L.w*.62}Z' fill='#FFC21A' opacity='.12'/>`;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.w} ${L.h}" width="${L.w}" height="${L.h}" style="position:absolute;inset:0;z-index:0;pointer-events:none">${S.back}${S.night||''}${S.board}</svg>`;
 fs.writeFileSync(out.replace('.png','.svg'),svg);
 await p.evaluate(svg=>{const r=document.querySelector('.rn-play');r.style.background='none';r.insertAdjacentHTML('afterbegin',svg);
  window.FRAME=B=>{B.base.width=B.porcelain.width;B.base.height=B.porcelain.height};BOARD.paintBase();BOARD.wake(true);
  const c=document.querySelector('.rn-crumbs');if(c)c.style.cssText='background:var(--bg-deep);border-radius:13px;height:36px;padding:0 11px 0 9px';},svg);
 await p.waitForTimeout(500);await p.screenshot({path:out});if(errs.length)console.log(errs);await p.context().close();return {S,L,svg}}
module.exports={shoot,launch,ROOMS};
if(require.main===module)(async()=>{const jobs=JSON.parse(process.argv[2]);const b=await launch();await Promise.all(jobs.map(j=>shoot(b,j).catch(e=>console.log(j.out,e.message.slice(0,300)))));await b.close()})()
