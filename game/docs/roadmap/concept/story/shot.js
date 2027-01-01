const { chromium } = require('playwright');require('./build')(__dirname+'/frames.tsx',__dirname+'/frames.out.js');
const want=process.argv.slice(2);
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
for(const s of want){const p=await c.newPage();p.on('pageerror',e=>console.log(s,e.message));
await p.setContent('<body style="margin:0"></body>');await p.addStyleTag({path:__dirname+'/frames.out.css'});await p.evaluate(s=>{window.SHOT=s},s);await p.addScriptTag({path:__dirname+'/frames.out.js'});await p.evaluate(()=>document.fonts.load('20px "Bagel Fat One"'));await p.waitForTimeout(150);await p.screenshot({path:__dirname+`/${s}.png`});await p.close()}
await b.close()})()
