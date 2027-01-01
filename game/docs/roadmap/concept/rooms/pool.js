const {mix,R,C,E,P,S,G,GR,T,rng,splat}=require('./kit');
module.exports=(L,o)=>{const W={bg:'#1C46C4',deep:'#123092',cell:'#173AA6',tile:'#E1F2FF',band:'#A9CDEE',goo:'#FF7A1A'};
const {w,h,hud,B,bx,by,cell,T:Y,bar}=L,k=Math.min(1,w/390),A=B.y-hud,U=B.y+B.s,gap=Y.y-U,F0=Y.y+Y.h,F=bar-F0;
const q=rng(4),hi=t=>mix(W.bg,'#9FE3FF',t),a1=hi(.07),a2=hi(.13),d2=W.deep,d3='#0B2270',pale=mix(W.bg,W.band,.85),p2=mix(W.bg,W.band,.55),aqua='#3E9BD8',aquaD='#2C7AB8',rose='#C985B8',roseD='#A2639A',mint='#5FBFA8',mintD='#3F9784',lil='#8D86DC';
const wl=A>24?B.y-13:hud-8; let s='';
// the hall above the waterline
s+=R(-5,-5,w+10,wl+20,0,mix(W.bg,W.deep,.35));
for(let i=-1;i<5;i++){const x=i*98*k+(8*k);s+=R(x,-10,86*k,wl-16,10,mix(W.bg,'#9FE3FF',.2))+P(`M${x+10*k} ${wl-34}L${x+50*k} -10H${x+70*k}L${x+30*k} ${wl-34}Z`,mix(W.bg,'#9FE3FF',.27))}
s+=R(-5,wl-22,w+10,20,0,pale)+R(-5,wl-12,w+10,20,0,p2);
if(A>24){const cy=wl-20;
 // diving board from the right
 if(!o.boss){s+=R(300*k,cy-14,12,18,2,d2)+R(340*k,cy-14,12,18,2,d2)+R(234*k,cy-19,170*k,7,3.5,d3)+R(234*k,cy-21,170*k,7,3.5,mix(pale,'#FFFFFF',.4))}
 // beach ball
 s+=C(84*k,cy-7,11,rose)+P(`M${84*k-4} ${cy-17}q8 10 0 21q11 -2 11 -11t-11 -10Z`,pale)}
// water
const wave=(y,a,len)=>{let d=`M-20 ${y}`;for(let x=-20;x<w+20;x+=len)d+=`q${len/4} ${-a} ${len/2} 0t${len/2} 0`;return d+`V${h+10}H-20Z`};
s+=P(wave(wl-3,8,52),mix(W.bg,'#9FE3FF',.62))+P(wave(wl+1,8,52),W.bg);
// pool tiles under water, same pitch as the board; slanted light from the windows
let gr='';for(let i=-1;i<7;i++)gr+=`M${bx+i*cell} ${wl+12}V${bar}`;for(let j=0;j<9;j++){const y=by+j*cell;if(y>wl+14&&y<bar)gr+=`M-5 ${y}H${w+5}`}s+=S(gr,mix(W.bg,d2,.5),2.5);
for(const [x,ww] of [[40,46],[150,30],[246,62],[372,40]])s+=P(`M${x*k} ${wl+8}h${ww*k}L${(x+ww)*k-150} ${bar}h${-ww*k}Z`,a2,'opacity=".55"');
// ladder: from the deck, behind the board, out again
{const lx=14*k,bot=U+gap+ (F>40?0:0);s+=S(`M${lx} ${bot}V${wl-26}q0 -14 12 -14M${lx+30*k} ${bot}V${wl-26}q0 -14 12 -14`,d3,7*k,'transform="translate(2 3)"')+S(`M${lx} ${bot}V${wl-26}q0 -14 12 -14M${lx+30*k} ${bot}V${wl-26}q0 -14 12 -14`,pale,6*k);if(gap>24)s+=R(lx-2,U+gap*.5,34*k,8,2,pale)+R(lx-2,U+gap*.5+5,34*k,3,1,p2)}
// things afloat on the waterline
const duck=(x,y,z)=>G(x,y,z,`<g transform="translate(-50 -88)">`+P('M56 12C72 12 82 24 80 38C79 45 75 49 74 53C80 55 88 52 95 47C97 66 86 88 56 88H40C18 88 5 74 6 57C7 52 11 51 14 54C22 60 32 58 36 51C31 46 28 40 29 32C31 20 42 12 56 12Z',mix(pale,'#FFFFFF',.5))+P('M32 28C24 25 12 26 6 33C5 36 7 38 10 39C18 42 28 42 33 40Z',rose)+C(50,30,6,d3)+P('M50 54Q58 10 92 4Q84 26 88 54Z',d3)+S('M44 62Q62 70 90 56',d3,6)+'</g>');
if(!o.boss)s+=A>24?duck(206*k,wl+3,.44):duck(w*.52,wl+4,.46);
for(let x=(A>24?246:214)*k;x<(A>24?w:244*k);x+=17)s+=R(x,wl-5,14,9,4.5,(x/17|0)%3?pale:rose);
s+=P(wave(wl+5,5,40),W.bg,'opacity="0"');
// bubbles in the gaps
const bub=(x,y,r)=>C(x,y,r,'none',`stroke="${p2}" stroke-width="2.4"`)+C(x-r*.32,y-r*.35,r*.2,pale);
if(gap>24)s+=bub(206*k,U+12,5)+bub(218*k,U+25,8)+bub(200*k,U+33,3.4);
// the chain
const chx=(F>40?226:w*.965/k)*k;{const y0=wl-14,y1=bar-(F>40?F*.3:0);let c='';for(let y=y0;y<y1;y+=9)c+=E(chx,y,(y/9|0)%2?2:3.6,5.4,'none',`stroke="${pale}" stroke-width="2.4"`);
 if(gap>24)for(let y=U-4;y<Y.y+4;y+=9)s+=E(chx+28*k,y,(y/9|0)%2?2:3.6,5.4,'none',`stroke="${pale}" stroke-width="2.4"`);
 if(F>40)for(let y=F0-4;y<y1-8;y+=9)s+=E(chx+28*k-(y-F0)*.35,y,(y/9|0)%2?2:3.6,5.4,'none',`stroke="${pale}" stroke-width="2.4"`)}
if(F>40){const fl=bar-F*.3;s+=P(`M-5 ${fl}H${w+5}V${bar+40}H-5Z`,d2)+R(-5,fl-3,w+10,6,0,p2);let g='';for(let i=-3;i<13;i++)g+=`M${w/2+(i-5)*34} ${fl+4}l${(i-5)*9} 40`;s+=S(g,d3,2.5)+S(`M-5 ${fl+15}H${w+5}`,d3,2.5);
 const px=chx+6;s+=E(px,fl+7,32,8.5,d3)+P(`M${px-21} ${fl-9}h42l-7 15h-28Z`,roseD)+R(px-25,fl-15,50,9,4.5,rose)+S(`M${px-5} ${fl-17}a5 5.500 0 0 1 10 0`,pale,3.5);
 // the sign
 s+=S(`M${px-78} ${fl+6}V${fl-26}`,p2,5)+GR(px-78,fl-34,-3,R(-45,-20,90,42,6,d3),R(-45,-22,90,42,6,pale),T(0,-5,15,d3,'DO NOT'),T(0,11,15,d3,'PULL'));
 // lost property: goggles, one flip-flop, a brick nobody dived for
 s+=S(`M30 ${fl-4}q-12 -6 -10 8M84 ${fl-3}q14 -4 10 10`,d3,4)+R(30,fl-10,25,17,8,mint)+R(59,fl-10,25,17,8,mint)+R(34,fl-7,17,11,5,mix(mint,'#FFFFFF',.45))+R(63,fl-7,17,11,5,mix(mint,'#FFFFFF',.45))+R(52,fl-4,10,4,2,d3);
 // seaweed has moved in
 s+=S(`M8 ${fl+8}q-12 -18 0 -34t-2 -28`,mintD,8)+S(`M22 ${fl+8}q10 -12 0 -24t4 -18`,mint,7);
 s+=bub(300,fl-22,6)+bub(311,fl-36,3.6)+bub(292,fl-38,3);
 s+=GR(352,F0+22,-10,P('M-20 0Q-8 -13 8 -7L20 -13V13L8 7Q-8 13 -20 0Z',lil),C(-11,-2,2.4,d3),S('M-2 -6q4 6 0 12',mix(lil,'#FFFFFF',.3),3))}
else s+=R(-5,bar-5,w+10,40,0,d3);
if(o.mess){const g='#E8701F',g2='#D9611A';[[w*.47,hud-4,8,3,0],[w*.4,U+gap*.5,11,4,0],[w*.88,F0+F*.55,13,7,0],[w*.3,F0+F*.3,9,3,0]].slice(0,o.mess).forEach((a,i)=>s+=splat(a[0],a[1],a[2]*(gap<20?.6:1),i%2?g:g2,a[3],a[4]))}
// board: mosaic pool floor inside white coping
const rim=7;let b=R(B.x-1,B.y+2,B.s+2,B.s+2,cell*.14+rim,d3)+R(B.x,B.y,B.s,B.s,cell*.14+rim,mix(W.bg,W.band,.62));
for(let i=0;i<5;i++)for(const y of [B.y,B.y+B.s-3.5])b+=R(bx+(i+.5)*cell-1,y,2,3.5,0,W.bg);
b+=R(B.x+3.5,B.y+3.5,B.s-7,B.s-7,cell*.14+4,W.deep);
const i=Math.max(1.5,cell*.028),cw=cell-i*2,dk=mix(W.cell,'#000000',.22),ln=mix(W.cell,W.deep,.5);
for(let c=0;c<25;c++){const x=bx+(c%5)*cell+i,y=by+(c/5|0)*cell+i;b+=R(x,y,cw,cw,cell*.14,dk)+R(x,y+cell*.05,cw,cw-cell*.05,cell*.14,W.cell);let m='';for(let j=1;j<4;j++)m+=`M${x+cw*j/4} ${y+cell*.1}V${y+cw-3}M${x+3} ${y+cell*.05+(cw-cell*.05)*j/4}H${x+cw-3}`;b+=S(m,ln,1.6*k)}
b+=R(Y.x,Y.y+4,Y.w,Y.h,22,d3)+R(Y.x,Y.y,Y.w,Y.h,22,mix(W.bg,W.band,.62))+R(Y.x+4,Y.y+4,Y.w-8,Y.h-9,18,W.deep);
return {W,back:s,board:b}};
