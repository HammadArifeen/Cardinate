const {mix,R,C,E,P,S,G,GR,T,rng,splat}=require('./kit');
module.exports=(L,o)=>{const W={bg:'#B93A26',deep:'#8F2819',cell:'#9A2D1C',tile:'#FFF1D0',band:'#E9C98F',goo:'#3557FF'};
const {w,h,hud,B,bx,by,cell,T:Y,bar}=L,k=Math.min(1,w/390),A=B.y-hud,U=B.y+B.s,gap=Y.y-U,F0=Y.y+Y.h,F=bar-F0;
const q=rng(9),hi=t=>mix(W.bg,'#FFD9B0',t),a1=hi(.07),a2=hi(.14),d1=mix(W.bg,W.deep,.6),d2=W.deep,d3='#6B1A10',cream=mix(W.bg,W.band,.82),cr2=mix(W.bg,W.band,.55),plum='#7A2744',plumD='#5C1A33',sage='#8C9A5A',sageD='#6B7840',cop='#DB8A5E',copD='#B5643D',steel='#CFA58F',steelD='#A67763';
let s=R(-5,-5,w+10,h+10,0,mix(W.bg,W.deep,.55));
// metro tiles
const tw=cell,th=cell/2;for(let j=-2;j<26;j++)for(let i=-1;i<7;i++){const x=bx+i*tw-(j&1?tw/2:0),y=by+j*th,v=q();if(y>bar)continue;s+=R(x+1.3,y+1.3,tw-2.6,th-2.6,5*k,v<.2?a2:v<.5?a1:W.bg);if(v>.86)s+=S(`M${x+10*k} ${y+11*k}H${x+24*k}`,a2,4*k)}
// fridge edge on the left, dresser edge on the right: both run the whole height behind everything
s+=R(-20,hud-70,(20+17*k),bar-hud+110,7,d3)+R(-20,hud-70,(20+14*k),bar-hud+110,7,sage)+R(-20,hud-70,(20+5*k),bar-hud+110,0,sageD);
s+=R(w-15*k,-9,40,bar+20,0,d3)+R(w-11*k,-9,40,bar+20,0,plum);for(const y of [hud+A*.7,U+gap*.55,F0+F*.45])s+=C(w-4.500*k,y,3.5*k,cream);
if(A>24){s+=R(8*k,hud+6,5*k,A-14,2.5,cream)}
const prop={
 pot:()=>R(-27,-27,54,27,6,cop)+R(10,-27,17,27,6,copD)+S('M-27 -19h-9M27 -19h9',d3,6)+R(-30,-33,60,7,3.5,steel)+C(0,-37,4.5,d3),
 pan:()=>S('M24 -7H58',d3,7)+P('M-28 -11H28L22 0H-22Z',plumD)+R(-30,-13,60,5,2.5,plum)+E(-4,-14,15,4.5,mix(cream,'#FFFFFF',.35))+E(-3,-16,6,3.6,cop),
 kettle:()=>S('M-15 -30Q-15 -48 0 -48T15 -30',d3,6)+P('M18 -20Q30 -24 34 -36L40 -33Q36 -14 20 -8Z',steelD)+P('M-22 0Q-24 -33 0 -33T22 0Z',steel)+P('M8 -31Q23 -26 22 0H10Q14 -18 8 -31Z',steelD)+C(0,-35,4,d3),
 tins:()=>R(-12,-30,24,30,4,sage)+R(4,-30,8,30,3,sageD)+R(-14,-35,28,7,3,cream),
 jar:()=>R(-9,-26,18,26,5,cream)+R(-9,-14,18,9,0,plum)+R(-10,-31,20,7,3,plum)};
const steam=(x,y,z)=>S(`M${x} ${y}q${-7*z} ${-7*z} 0 ${-14*z}t0 ${-14*z}`,mix(W.bg,cream,.55),5*z);
// hob
const hob=(y,z,list)=>{let c='';for(const [n,x] of list){c+=[-16,-6,6,16].map((dx,i)=>P(`M${x-4*z+dx*z} ${y-2}q${4*z} ${-12*z} ${8*z} 0Z`,i%2?cop:cream)).join('')+G(x,y-7*z,z,prop[n]())}return c};
if(A>24){const y=B.y-6;
 // utensil rail high on the wall, only low contrast because mutations sit in front of it
 if(!o.boss){const ry=hud-38;s+=R(100*k,ry,190*k,5,2.5,d2);for(const [x,l] of [[240,24],[262,30]]){s+=S(`M${x*k} ${ry+3}v${l}`,d2,5)}
  s+=C(240*k,ry+32,9,d2)+C(240*k,ry+32,4.5,W.bg)+P(`M${255*k} ${ry+30}h14v14q-7 6 -14 0Z`,d2)}
 const z=o.boss?.52:.94;
 s+=o.boss?hob(y-3,z,[['kettle',60*k],['pot',152*k],['pan',238*k]]):hob(y-3,z*.86,[['pot',62*k]])+hob(y-3,z,[['pan',146*k]])+hob(y-3,z*.84,[['kettle',318*k]])+G(226*k,y-3,z*.95,prop.tins())+G(252*k,y-3,z,prop.jar());
 if(!o.boss)s+=steam(44*k,y-50,.0001)+steam(283*k,y-48,.9);
 s+=R(B.x+2,y-4,B.s-4,14,5,d3)+R(B.x+2,y-5,B.s-4,7,3.5,steel)}
else{const y=hud-1;s+=(o.boss?'':hob(y-2,.78,[['pan',.43*w],['kettle',.66*w]])+'')+R(B.x,y-3,B.s,12,5,d3)+R(B.x,y-4,B.s,6,3,steel)}
// cooker body joins oven and drawer
s+=R(B.x+4,B.y+10,B.s-8,F0-B.y+8,10,d3)+R(B.x+4,B.y+10,B.s-8,F0-B.y+4,10,plum);
if(gap>20){const y=U+gap*.5;s+=R(B.x+4,U,B.s-8,7,0,plumD);
 s+=R(60*k,y-5,w-120*k,9,4.5,d3)+R(60*k,y-7,w-120*k,9,4.5,steel);
 // gingham tea towel over the oven handle
 const x=92*k,ww=64*k;s+=R(x,y-9,ww,70,5,cream);for(let i=0;i<4;i++)s+=R(x+ww*(.06+i*.25),y-9,ww*.12,70,0,cr2);for(let i=0;i<2;i++)s+=R(x,y-2+i*14,ww,6,0,mix(cream,W.bg,.4));
 s+=[28,362].map(x=>C(x*k,y,9,d3)+C(x*k,y-2,9,steel)+R(x*k-2,y-9,4,9,2,d3)).join('')}
else s+=R(B.x+18,U+gap*.3,B.s-36,gap*.42,3,steel);
// floor
if(F>40){const fl=bar-F*.3;
 s+=R(-5,F0+8,w+10,F,0,d2)+R(-5,F0+8,w+10,7,0,d3);
 // cupboard doors under the cooker
 s+=R(20,F0+20,104,fl-F0-28,8,W.bg)+R(276,F0+20,130,fl-F0-28,8,W.bg)+R(58,F0+27,30,6,3,cream)+R(300,F0+27,30,6,3,cream);
 s+=R(-5,fl-3,w+10,70,0,cr2);for(let i=-2;i<12;i++)s+=P(`M${i*40+6} ${fl-3}h20l-13 ${bar-fl+30}h-26Z`,d1);s+=R(-5,fl-6,w+10,6,0,d3);
 // the mouse hole, and its estate agent
 const mx=176,my=fl-5;s+=P(`M${mx-24} ${my}V${my-22}Q${mx-24} ${my-44} ${mx} ${my-44}T${mx+24} ${my-22}V${my}Z`,'#3F0E0B');
 s+=C(mx-11,my-27,7,steelD)+C(mx+11,my-27,7,steelD)+C(mx-11,my-27,3.6,cop)+C(mx+11,my-27,3.6,cop)+P(`M${mx-15} ${my}Q${mx-16} ${my-26} ${mx} ${my-26}T${mx+15} ${my}Z`,steel)+C(mx-5,my-15,3,'#2A1533')+C(mx+5,my-15,3,'#2A1533')+E(mx,my-9,3,2.2,plum);
 s+=S(`M${mx+42} ${my+8}V${my-34}`,cream,5)+GR(mx+66,my-32,3,R(-34,-13,68,25,4,cream),T(0,6,16,d3,'TO LET'));
 // egg that did not make it, and crumbs
 s+=P(`M34 ${fl+13}q4 -12 20 -9q16 -7 25 3q16 2 9 11q-10 8 -28 5q-24 3 -26 -10Z`,mix(cream,'#FFFFFF',.45))+E(60,fl+11,9,5,cop)+E(57,fl+9,3,1.6,cream);
 s+=[[118,fl+10,3.5],[128,fl+17,2.5],[268,fl+14,3],[282,fl+9,2.2]].map(a=>C(a[0],a[1],a[2],cream)).join('')}
else s+=R(-5,F0+5,w+10,40,0,cr2)+R(-5,F0+3,w+10,4,0,d3);
if(o.mess){const g=mix(W.goo,W.deep,.3),g2=mix(W.goo,W.deep,.42);[[w*.72,B.y-32,10,3,0],[w*.63,U+gap*.4,12,4,2],[w*.8,F0+F*.36,15,7,2],[w*.09,F0+F*.3,12,3,1],[w*.37,hud+10,9,9,1],[w*.97,U+gap*.3,12,5,1],[w*.36,F0+F*.32,8,6,1]].slice(0,o.mess).forEach((a,i)=>s+=splat(a[0],a[1],a[2]*(gap<20?.6:1),i%2?g:g2,a[3],a[4]))}
// board = the oven: enamel rim, roasting tin of 25 dimpled wells
const rim=7;let b=R(B.x-1,B.y+2,B.s+2,B.s+2,cell*.14+rim,d3)+R(B.x,B.y,B.s,B.s,cell*.14+rim,mix(steel,W.bg,.35))+R(B.x+3.5,B.y+3.5,B.s-7,B.s-7,cell*.14+4,'#7C2014');
const i=Math.max(1.5,cell*.028),cw=cell-i*2,dk=mix(W.cell,'#000000',.24),rb=mix(W.cell,W.deep,.75);
for(let c=0;c<25;c++){const x=bx+(c%5)*cell+i,y=by+(c/5|0)*cell+i;b+=R(x,y,cw,cw,cell*.14,dk)+R(x,y+cell*.05,cw,cw-cell*.05,cell*.14,W.cell)+R(x+cw*.15,y+cw*.19,cw*.7,cw*.68,cell*.1,'none',`stroke="${rb}" stroke-width="${cell*.035}"`)}
b+=R(Y.x,Y.y+4,Y.w,Y.h,22,d3)+R(Y.x,Y.y,Y.w,Y.h,22,mix(steel,W.bg,.35))+R(Y.x+4,Y.y+4,Y.w-8,Y.h-9,18,'#7C2014');
return {W,back:s,board:b}};
