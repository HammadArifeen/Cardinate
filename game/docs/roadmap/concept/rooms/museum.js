const {mix,R,C,E,P,S,G,GR,T,rng,splat}=require('./kit');
module.exports=(L,o)=>{const W={bg:'#1F1D28',deep:'#12111A',cell:'#2D2A39',tile:'#F5F1E8',band:'#C9C1B0',goo:'#F2263F'};
const {w,h,hud,B,bx,by,cell,T:Y,bar}=L,k=Math.min(1,w/390),A=B.y-hud,U=B.y+B.s,gap=Y.y-U,F0=Y.y+Y.h,F=bar-F0;
const q=rng(4),hi=t=>mix('#2B2A40','#B9B4E8',t),wall='#2B2A40',wl2=hi(.06),d2='#16141F',d3='#0E0C15',bone=mix(W.bg,W.band,.72),bone2=mix(W.bg,W.band,.48),teal='#2E6C69',tealD='#21504F',moss='#5E7D5A',lil='#7F79B4',lilD='#5B568C',tan='#9A7B62',tanD='#735A47';
let s=R(-5,-5,w+10,h+10,0,wall);
// damask wallpaper
for(let j=-1;j<22;j++)for(let i=-1;i<9;i++){const x=i*52*k+(j&1?26*k:0),y=j*38*k;if(y>bar-50)continue;s+=P(`M${x} ${y-15*k}q${9*k} ${9*k} 0 ${22*k}q${-9*k} ${-13*k} 0 ${-22*k}M${x-13*k} ${y}q${5*k} ${9*k} ${12*k} ${9*k}q${-10*k} ${5*k} ${-12*k} ${-9*k}M${x+13*k} ${y}q${-5*k} ${9*k} ${-12*k} ${9*k}q${10*k} ${5*k} ${12*k} ${-9*k}`,hi(.1))}
// hard gallery light, flat cone
s+=P(`M${w*.5-34} ${hud-60}H${w*.5+34}L${w+40} ${bar}H-40Z`,hi(.13),'opacity=".55"');
// neighbours on the wall. the portrait watches the tile you drag
if(A>24){const y=B.y-62,cx=282*k;
 if(!o.boss){s+=S(`M${cx-18} ${y+4}L${cx} ${y-24}L${cx+18} ${y+4}`,bone2,2)+R(cx-27,y+2,54,54,4,bone)+R(cx-27,y+47,54,9,3,bone2)+R(cx-20,y+9,40,38,2,teal)+P(`M${cx-15} ${y+47}q0 -12 9 -13q-5 -18 6 -19q11 1 6 19q9 1 9 13Z`,lil)+C(cx-4,y+23,3.4,'#F5F1E8')+C(cx+4,y+23,3.4,'#F5F1E8')+C(cx-5,y+24,1.7,d3)+C(cx+3,y+24,1.7,d3)+S(`M${cx-3} ${y+30}h6`,d3,2);
  const vx=42*k;s+=P(`M${vx-9} ${B.y-4}h18l9 -14q7 -15 -8 -22v-6h-20v6q-15 7 -8 22Z`,teal)+P(`M${vx+2} ${B.y-4}h7l9 -14q7 -15 -8 -22v-6h-5v6q11 10 4 22Z`,tealD)+S(`M${vx-13} ${B.y-25}q6 5 13 0t13 0`,bone,3);
  s+=P(`M${128*k} ${B.y-4}v-12h34v12Z`,bone2)+R(124*k,B.y-19,42,5,2,bone)+P(`M${145*k-11} ${B.y-19}q-2 -8 4 -11q-5 -14 7 -15q12 1 7 15q6 3 4 11Z`,bone)+P(`M${145*k+1} ${B.y-19}q5 -12 1 -26q11 2 5 15q6 3 4 11Z`,bone2);
  s+=S(`M${352*k} ${y-2}l-15 20M${352*k} ${y-2}l15 20`,bone2,2)+R(330*k,y+18,46,36,3,bone2)+R(335*k,y+23,36,26,1,d2)+P(`M${335*k} ${y+49}l12 -14l8 7l7 -10l9 17Z`,moss)}
 s+=R(-5,B.y-5,w+10,7,0,d3)+R(-5,B.y-7,w+10,5,0,bone2)}
else if(!o.boss)s+=S(`M${w*.52-12} ${hud-20}L${w*.52} ${hud-44}L${w*.52+12} ${hud-20}`,bone2,2)+R(w*.52-20,hud-38,40,34,3,bone)+R(w*.52-15,hud-33,30,24,1,teal)+C(w*.52-5,hud-22,4,'#F5F1E8')+C(w*.52+5,hud-22,4,'#F5F1E8')+C(w*.52-6,hud-21,2,d3)+C(w*.52+4,hud-21,2,d3);
// plaque
if(gap>24)s+=R(w/2-94,U+10,188,29,5,d3)+R(w/2-94,U+8,188,28,5,bone)+R(w/2-94,U+31,188,5,2,bone2)+C(w/2-86,U+20,2.2,d3)+C(w/2+86,U+20,2.2,d3)+T(w/2,U+27,16,d3,'Untitled (Mess)');
if(F>40){const fl=bar-F*.36;
 s+=R(-5,F0+14,w+10,F,0,'#242238')+R(-5,F0+12,w+10,5,0,bone2);for(let i=0;i<6;i++)s+=R(i*70-14,F0+24,58,fl-F0-34,3,'none',`stroke="${hi(.14)}" stroke-width="3"`);
 s+=R(-5,fl-6,w+10,8,0,d3)+R(-5,fl,w+10,60,0,tanD);for(let i=-2;i<13;i++)s+=P(`M${i*36} ${fl}h18l-10 16h-22ZM${i*36+8} ${fl+16}h22l-14 22h-26Z`,'#63503F');
 // night watch: a dog in a peaked cap, fast asleep
 const gx=196,gy=fl+8;s+=E(gx,gy+1,62,7,'#3F3228')+P(`M${gx-54} ${gy}Q${gx-62} ${gy-38} ${gx-6} ${gy-40}T${gx+52} ${gy}Z`,tan)+P(`M${gx+12} ${gy-37}Q${gx+54} ${gy-32} ${gx+52} ${gy}H${gx+16}Q${gx+34} ${gy-16} ${gx+12} ${gy-37}Z`,tanD)+S(`M${gx+50} ${gy-5}q18 2 20 -10`,tanD,8);
 s+=P(`M${gx-76} ${gy}q-8 -24 16 -30q26 -4 32 14q3 12 -6 16Z`,mix(tan,'#FFFFFF',.14))+E(gx-76,gy-8,6,4.5,d3)+S(`M${gx-62} ${gy-13}q4 4 8 0M${gx-44} ${gy-14}q4 4 8 0`,d3,3)+P(`M${gx-34} ${gy-24}q14 2 13 22q-10 4 -14 -6Z`,tanD);
 s+=GR(gx-51,gy-29,-8,P('M-20 0Q-22 -17 0 -17T20 0Z',lilD),R(-22,-4,40,7,3,d3),C(-1,-10,3.5,bone))+S(`M${gx-18} ${gy-50}h10l-10 10h10M${gx+2} ${gy-62}h7l-7 7h7`,bone,3.2);
 // rope across the front
 for(const x of [26,312])s+=E(x,gy+13,15,5,d3)+R(x-3.5,fl-38,7,52,3,bone)+C(x,fl-41,7,bone);
 s+=S(`M26 ${fl-31}Q84 ${fl+10} 104 ${fl+12}M312 ${fl-31}Q290 ${fl+6} 274 ${fl+10}`,teal,7)}
else s+=R(-5,F0+4,w+10,40,0,tanD)+R(-5,F0+1,w+10,5,0,d3);
if(o.mess){const g='#D8505F',g2='#C4414F';[[w*.9,U+gap*.45,11,4,0],[w*.12,U+gap*.5,12,2,0],[w*.6,hud-8,7,3,0]].slice(0,o.mess).forEach((a,i)=>s+=splat(a[0],a[1],a[2]*(gap<20?.6:1),i%2?g:g2,a[3],a[4]))}
// board: a canvas in a carved frame
const rim=7;let b=R(B.x-2,B.y+2,B.s+4,B.s+3,12,d3)+R(B.x-1,B.y-1,B.s+2,B.s+2,11,bone);
for(let i=0;i<10;i++){const t=B.x+22+i*(B.s-44)/9;for(const y of [B.y+2.6,B.y+B.s-2.6])b+=E(t,y,9*k,1.7,bone2);const v=B.y+22+i*(B.s-44)/9;for(const x of [B.x+2.6,B.x+B.s-2.6])b+=E(x,v,1.7,9*k,bone2)}
for(const x of [B.x+5,B.x+B.s-5])for(const y of [B.y+5,B.y+B.s-5])b+=C(x,y,9,bone2)+C(x,y,5.5,bone);
b+=R(B.x+5,B.y+5,B.s-10,B.s-10,cell*.14+3,W.deep);
const i=Math.max(1.5,cell*.028),cw=cell-i*2,dk=mix(W.cell,'#000000',.35),ln=mix(W.cell,W.deep,.2);
for(let c=0;c<25;c++){const x=bx+(c%5)*cell+i,y=by+(c/5|0)*cell+i;b+=R(x,y,cw,cw,cell*.14,dk)+R(x,y+cell*.05,cw,cw-cell*.05,cell*.14,W.cell);let m='';for(let j=0;j<5;j++)for(let z=0;z<5;z++){const X=x+cw*(.16+j*.17),Yy=y+cell*.05+cw*(.13+z*.17);m+=(j+z)&1?`M${X-4*k} ${Yy}h${8*k}`:`M${X} ${Yy-4*k}v${8*k}`}b+=S(m,ln,2.4*k)}
b+=R(Y.x,Y.y+4,Y.w,Y.h,22,d3)+R(Y.x,Y.y,Y.w,Y.h,22,bone2)+R(Y.x+4,Y.y+4,Y.w-8,Y.h-9,18,W.deep);
return {W,back:s,board:b}};
