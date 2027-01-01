// tiny SVG string kit for the mock-ups
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>{const A=hex(a),B=hex(b);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const lum=h=>{const [r,g,b]=hex(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const cr=(a,b)=>{let x=lum(a),y=lum(b);if(x<y)[x,y]=[y,x];return (x+.05)/(y+.05)};
const R=(x,y,w,h,r,f,o='')=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${f}" ${o}/>`;
const n=v=>+(+v).toFixed(1);
const C=(x,y,r,f,o='')=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${o}/>`;
const E=(x,y,a,b,f,o='')=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(a)}" ry="${n(b)}" fill="${f}" ${o}/>`;
const P=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;
const S=(d,c,w,o='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const G=(x,y,s,...k)=>`<g transform="translate(${n(x)} ${n(y)}) scale(${s})">${k.join('')}</g>`;
const GR=(x,y,a,...k)=>`<g transform="translate(${n(x)} ${n(y)}) rotate(${a})">${k.join('')}</g>`;
const T=(x,y,s,f,t,o='')=>`<text x="${n(x)}" y="${n(y)}" font-size="${s}" font-family="Bagel Fat One" text-anchor="middle" fill="${f}" ${o}>${t}</text>`;
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// dried splat: round lobes, satellites, optional runs
function splat(x,y,r,c,seed=1,drip=0){const q=rng(seed*97);let o=E(x,y,r*1.02,r*.86,c);const k=6+(q()*2|0),a0=q()*6;
 for(let i=0;i<k;i++){const a=a0+i/k*6.283+q()*.35,e=r*(.72+q()*.5),rr=r*(.2+q()*.2),X=x+Math.cos(a)*e,Y=y+Math.sin(a)*e*.85;o+=S(`M${n(x)} ${n(y)}L${n(X)} ${n(Y)}`,c,n(rr*1.5))+C(X,Y,rr,c)}
 for(let i=0;i<4;i++){const a=q()*6.283,e=r*(1.5+q()*.6);o+=C(x+Math.cos(a)*e,y+Math.sin(a)*e*.8,r*(.07+q()*.11),c)}
 for(let i=0;i<drip;i++){const dx=x-r*.4+i*r*.55,l=r*(1.5+q()*1.3);o+=S(`M${n(dx)} ${n(y)}V${n(y+l)}`,c,n(r*.26))+E(dx,y+l,r*.2,r*.26,c)}return o}
module.exports={mix,lum,cr,R,C,E,P,S,G,GR,T,n,rng,splat,hex};
