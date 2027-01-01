// contrast of every scenery colour, svg size, raster time
const fs=require('fs'),z=require('zlib'),{cr,hex}=require('./kit');const esb=(()=>{try{return require('/home/user/Cardinate/game/node_modules/esbuild')}catch{return null}})();
const TH={bath:['#0B6E6E','#EAF6EF','#FF3D8B'],kitchen:['#B93A26','#FFF1D0','#3557FF'],pool:['#1C46C4','#E1F2FF','#FF7A1A'],museum:['#1F1D28','#F5F1E8','#F2263F']};
for(const [r,[bg,tile,goo]] of Object.entries(TH)){const s=fs.readFileSync(r+'.svg','utf8');const f=[...new Set([...s.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map(m=>m[1]))];
 const a=f.map(c=>[+cr(c,bg).toFixed(2),+cr(c,tile).toFixed(2),c]).sort((x,y)=>y[0]-x[0]);const file=(r==='bath'?'bathroom':r)+'.js';const src=fs.readFileSync(file);
 console.log(r,'nodes',(s.match(/<(path|rect|circle|ellipse|text)/g)||[]).length,'colours',f.length,'svg kB',(s.length/1024).toFixed(1),'generator raw',src.length,'gz',z.gzipSync(src,{level:9}).length,'| bg vs tile',cr(bg,tile).toFixed(1),'| loudest vs bg',a.slice(0,5).map(x=>x[0]+x[2]).join(' '),'| closest to tile',a.map(x=>x[1]).sort((p,q)=>p-q).slice(0,3).join(' '))}
console.log('kit gz',z.gzipSync(fs.readFileSync('kit.js')).length);
