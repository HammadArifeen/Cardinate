const path=require('path');const G='/home/user/Cardinate/game';
const es=require(G+'/node_modules/esbuild');
module.exports=(entry,out)=>es.buildSync({entryPoints:[entry],bundle:true,outfile:out,format:'iife',jsx:'automatic',jsxImportSource:'preact',nodePaths:[G+'/node_modules'],define:{'import.meta.env':'{}'},loader:{'.woff2':'dataurl','.woff':'dataurl'},logLevel:'error',absWorkingDir:G});
