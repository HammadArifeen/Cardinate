const {mix,R,C,E,P,S,G,GR,T,rng,splat}=require('./kit');
module.exports=(L,o)=>{const W={bg:'#0B6E6E',deep:'#075454',cell:'#0F5C5C',tile:'#EAF6EF',band:'#B9DCD2',goo:'#FF3D8B'};
const {w,h,hud,B,bx,by,cell,T:Y,bar}=L, k=Math.min(1,w/390), A=B.y-hud, U=B.y+B.s, gap=Y.y-U, F0=Y.y+Y.h, F=bar-F0;
const q=rng(5), a1=mix(W.bg,'#FFFFFF',.07),a2=mix(W.bg,'#FFFFFF',.11),t1=mix(W.bg,'#FFFFFF',.2),t2=mix(W.bg,'#FFFFFF',.33),t3=mix(W.bg,W.band,.62),pale=mix(W.bg,W.band,.8);
const d1=mix(W.bg,W.deep,.6),d2=W.deep,d3='#053F40',blue='#3C7FA6',blueD='#2A6387',leaf='#3E9C6A',leafD='#22774F',sand='#C99C7C',sandD='#A67A5E',lil='#8A86C4',lilD='#6863A3';
let s='';
// wall: same tile pitch as the board so the board reads as a bare patch in it
s+=R(-5,-5,w+10,h+10,0,mix(W.bg,W.deep,.75));
for(let j=-3;j<11;j++)for(let i=-1;i<6;i++){const x=bx+i*cell,y=by+j*cell;if(y>h)continue;const v=q();s+=R(x+1.5,y+1.5,cell-3,cell-3,7*k,v<.25?a2:v<.6?a1:W.bg);
 if(v>.8)s+=S(`M${x+12*k} ${y+26*k}L${x+26*k} ${y+12*k}M${x+20*k} ${y+32*k}L${x+27*k} ${y+25*k}`,a2,4*k)}
// patterned border row above the board
if(A>30)for(let i=-1;i<6;i++){const x=bx+(i+.5)*cell,y=by-cell*.5;s+=S(`M${x-24} ${y-2}q12 -14 24 0t24 0`,a2,5)}
// hot pipe on the right, runs behind everything
const px=w-5*k; s+=S(`M${px} ${hud-60}V${bar}`,d3,11*k)+S(`M${px-2*k} ${hud-60}V${bar}`,t2,7*k);
for(const y of [hud+A*.55,U+gap*.5,F0+F*.35])s+=R(px-10*k,y-5,16*k,10,3,t3);
// shower curtain on the left edge, seen again in every gap
{let c='',z='';const X=[19,27,17,26,18,28,18];const H=(bar-hud+60)/6;c=`M-10 ${hud-60}H${X[0]*k}`;X.slice(1).forEach((v,i)=>{const y=hud-60+H*(i+1);c+=`Q${(X[i]*.5+v*.5+(i%2?-5:6))*k} ${y-H/2} ${v*k} ${y}`});c+=`V${bar-30}Q${10*k} ${bar-22} -10 ${bar-30}Z`;s+=P(c,d3,`transform="translate(5 3)"`)+P(c,blue)+S(`M${4*k} ${hud-60}V${bar-28}M${14*k} ${hud-60}V${bar-28}`,blueD,5*k);
 for(let y=hud-40;y<bar-40;y+=34)s+=C(9.5*k,y,3.2*k,mix(blue,'#FFFFFF',.3))}
// ---- ledge above the board: glass shelf
const prop={
 mug:()=>S('M3 -26L-2 -56M11 -26L20 -52',t3,5)+R(-7,-62,11,9,2,pale,'transform="rotate(-6)"')+GR(19,-54,22,R(-6,-5,12,9,2,lil))+R(-10,-30,32,30,6,blue)+R(12,-30,10,30,6,blueD)+R(-10,-30,32,7,3,mix(blue,'#FFFFFF',.35)),
 bottle:()=>R(-5,-46,10,9,2,d3)+R(-12,-39,24,39,7,leaf)+R(4,-39,8,39,5,leafD)+R(-12,-27,24,15,0,pale)+S('M-6 -19h12',leafD,3),
 pump:()=>S('M0 -38V-46H-11',d3,5)+R(-12,-36,24,36,8,sand)+R(3,-36,9,36,6,sandD)+C(-3,-18,5,mix(sand,'#FFFFFF',.35)),
 soap:()=>R(-22,-8,44,8,4,t3)+R(-16,-17,32,11,5,lil)+C(10,-20,5,pale)+C(4,-23,4,t3)+C(15,-15,3.5,pale),
 rolls:()=>R(-16,-20,32,20,5,pale)+R(-16,-5,32,5,2,t3)+E(0,-20,16,5,mix(pale,'#FFFFFF',.35))+E(0,-20,5,2,d2)+R(-14,-41,32,20,5,pale)+R(-14,-26,32,5,2,t3)+E(2,-41,16,5,mix(pale,'#FFFFFF',.35))+E(2,-41,5,2,d2),
 roll:()=>R(-16,-20,32,20,5,pale)+R(-16,-5,32,5,2,t3)+E(0,-20,16,5,mix(pale,'#FFFFFF',.35))+E(0,-20,5,2,d2),
 duck:()=>G(0,-19,.42,`<g transform="translate(-50 -50)">`+P('M56 12C72 12 82 24 80 38C79 45 75 49 74 53C80 55 88 52 95 47C97 66 86 88 56 88H40C18 88 5 74 6 57C7 52 11 51 14 54C22 60 32 58 36 51C31 46 28 40 29 32C31 20 42 12 56 12Z',mix(pale,'#FFFFFF',.3))+P('M32 28C24 25 12 26 6 33C5 36 7 38 10 39C18 42 28 42 33 40Z',sand)+C(50,30,6,d3)+S('M48 62q12 14 26 2',t3,6)+'</g>'),
 plant:()=>['-20 -40','-8 -52','8 -54','22 -42','-26 -22','28 -24'].map((p,i)=>{const [x,y]=p.split(' ').map(Number);return S(`M0 -20Q${x*.4} ${y} ${x} ${y}`,i%2?leaf:leafD,7)}).join('')+P('M-15 -24H15L11 0H-11Z',pale)+P('M5 -24H15L11 0H4Z',t3)};
if(A>30){const y=B.y-3;s+=R(0,y-6,w,11,0,d3)+R(0,y-8,w,7,0,t3);const z=Math.min(1,(A+14)/60);
 const row=o.boss?[['soap',60],['duck',132],['pump',206],['bottle',238]]:[['roll',66],['soap',112],['pump',156],['bottle',186],['duck',230],['mug',276],['plant',334]];
 for(const [n,x] of row)s+=G(x*k,y-8,o.boss?.58:z*(n==='mug'||n==='plant'?1.0:.95),prop[n]())}
else {const y=hud;s+=R(0,y-1,w,20,0,d3)+R(0,y-3,w,6,0,t3);for(const [n,x] of o.boss?[]:[['duck',.44],['pump',.56],['plant',.67]])s+=G(x*w,y-3,.74,prop[n]())}
// ---- under the board: towel rail and towels hanging down behind the hand tray
{const y=U+gap*.42,z=Math.max(.4,Math.min(1,gap/41));
 const tow=(x,ww,c,cd,len)=>R(x+4,y-2,ww,len,4,d3)+R(x,y-4,ww,len,4,c)+R(x+ww*.68,y-4,ww*.32,len,4,cd)+R(x,y+len-26*z,ww,5,0,mix(c,'#FFFFFF',.35))+R(x,y+len-17*z,ww,3,0,mix(c,'#FFFFFF',.35));
 s+=R(0,y+5*z,w,4*z,0,d3)+R(0,y-3*z,w,7*z,3,t2);
 s+=tow(44*k,74*k,lil,lilD,F0-y+F*.34)+tow(252*k,52*k,sand,sandD,F0-y+F*.2);
 s+=C(200*k,y,7*z,t3)+(gap>24?S(`M${200*k} ${y+4}v10`,t3,4):'')}
// ---- floor zone
{const fl=bar-F*.24;
 if(F>40){s+=R(-5,fl-7,w+10,60,0,d3)+R(-5,fl-9,w+10,6,0,t1);for(let i=-3;i<14;i++)s+=P(`M${i*34} ${fl}h17l-8 30h-20Z`,d2);
 // bath, with foam, and someone in it
 const bxx=78,by2=F0+F*.5; s+=P(`M${bxx-4} ${by2+4}H${bxx+176}V${bar+20}H${bxx+14}Q${bxx-2} ${bar} ${bxx-4} ${by2+4}Z`,t2)+P(`M${bxx+128} ${by2+4}H${bxx+176}Q${bxx+176} ${bar} ${bxx+156} ${bar+20}H${bxx+112}Q${bxx+128} ${bar} ${bxx+128} ${by2+4}Z`,t1);
 const foam=[[18,0,15],[40,-9,17],[64,-16,20],[92,-13,19],[118,-7,16],[142,-2,14],[160,2,9]];s+=foam.map(([x,y,r])=>C(bxx+x,by2+y+2,r,t3)).join('')+foam.map(([x,y,r])=>C(bxx+x-2,by2+y-2,r*.86,pale)).join('');
 const e=(x)=>C(bxx+x,by2-25,8.5,'#F4FBF8')+C(bxx+x+2,by2-25,4,'#2A1533');s+=P(`M${bxx+54} ${by2-14}Q${bxx+54} ${by2-40} ${bxx+76} ${by2-40}T${bxx+98} ${by2-14}Z`,mix(W.goo,W.bg,.35))+e(68)+e(85)+C(bxx+60,by2-10,11,pale)+C(bxx+78,by2-9,11,pale)+C(bxx+94,by2-9,10,pale);
 s+=R(bxx-12,by2-3,196,10,5,pale)+R(bxx-12,by2+3,196,5,2,t3);
 s+=S(`M${bxx+166} ${by2-4}V${by2-25}H${bxx+150}V${by2-20}`,t3,7);
 // floating bubbles
 s+=[[bxx+112,by2-34,6],[bxx+127,by2-24,3.5],[bxx+186,by2-20,5]].map(([x,y,r])=>C(x,y,r,'none',`stroke="${pale}" stroke-width="2"`)+C(x-r*.35,y-r*.35,1.3,pale)).join('');
 // loo roll that ran away
 s+=P(`M288 ${fl-13}Q262 ${fl+5} 232 ${fl+13}H258Q280 ${fl+6} 296 ${fl-2}Z`,pale)+C(294,fl-12,13,pale)+C(294,fl-12,4.5,d2)+S(`M294 ${fl-20}a8 8 0 0 1 8 8`,t3,2.5)}
 else s+=R(-5,bar-4,w+10,40,0,d3)}
if(o.mess){const g=mix(W.goo,W.bg,.3),g2=mix(W.goo,W.bg,.42);const A2=[[w*.645,B.y-46,9,2,1],[w*.27,U+gap*.5,11,4,0],[w*.66,F0+F*.3,15,7,2],[w*.08,F0+F*.45,12,3,1],[w*.37,hud+18,9,9,1],[w*.96,U+gap*.3,14,5,1],[w*.9,F0+F*.22,8,6,0]];A2.slice(0,o.mess).forEach((a,i)=>s+=splat(a[0],a[1],a[2]*(gap<20?.6:1),i%2?g:g2,a[3],a[4]))}
// ---- the board: a bare patch of wall. porcelain trim, combed adhesive
const rim=7;let b=R(B.x-1,B.y+2,B.s+2,B.s+2,cell*.14+rim,d3)+R(B.x,B.y,B.s,B.s,cell*.14+rim,mix(W.bg,W.band,.5))+R(B.x+3,B.y+3,B.s-6,B.s-6,cell*.14+4,W.deep);
const i=Math.max(1.5,cell*.028),cw=cell-i*2,dk=mix(W.cell,'#000000',.2),comb=mix(W.cell,W.deep,.55);
for(let c=0;c<25;c++){const x=bx+(c%5)*cell+i,y=by+(c/5|0)*cell+i;b+=R(x,y,cw,cw,cell*.14,dk)+R(x,y+cell*.05,cw,cw-cell*.05,cell*.14,W.cell);let m='';for(let j=0;j<4;j++){const yy=y+cw*(.26+j*.18);m+=`M${x+cw*.16} ${yy}q${cw*.17} ${-cw*.1} ${cw*.34} 0t${cw*.34} 0`}b+=S(m,comb,cell*.045)}
// hand tray: enamel bath rack
b+=R(Y.x,Y.y+4,Y.w,Y.h,22,d3)+R(Y.x,Y.y,Y.w,Y.h,22,mix(W.bg,W.band,.5))+R(Y.x+4,Y.y+4,Y.w-8,Y.h-9,18,W.deep);
return {W,back:s,board:b}};
