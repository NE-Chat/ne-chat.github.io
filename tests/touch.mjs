import {createRequire} from 'node:module';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
const page=await context.newPage(),errors=[],results=[];
page.on('pageerror',e=>errors.push(e.message));
const ready=()=>page.waitForFunction(()=>{const v=document.querySelector('#viewport');return v.dataset.phase==='ready'&&v.dataset.busy==='false';});
const state=()=>page.locator('#viewport').evaluate(e=>({position:Number(e.dataset.position),side:e.dataset.side,overview:e.dataset.overview}));
const cdp=await context.newCDPSession(page);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
await mkdir('artifacts/chromium',{recursive:true});
try {
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/');await ready();
 const startRibbon=await page.locator('.bookmark[data-category="all"]').boundingBox();
 await touch('touchStart',345,510);
 for(let i=1;i<=8;i++)await touch('touchMove',345-i*30,510);
 assert.equal(await page.locator('.turn-layer').count(),0,'first portrait step must only pan');
 await touch('touchEnd');await ready();assert.deepEqual(await state(),{position:0,side:'right',overview:'false'});
 const endRibbon=await page.locator('.bookmark[data-category="all"]').boundingBox();assert.ok(Math.abs(endRibbon.x-startRibbon.x+390)<1);
 results.push('CDP touch: left→right pans the same book and bookmarks by exactly one page');
 await touch('touchStart',345,510);for(let i=1;i<=5;i++)await touch('touchMove',345-i*28,500);
 assert.equal(await page.locator('.turn-layer').count(),1);await page.screenshot({path:'artifacts/chromium/mobile-leaf-mid.png'});
 for(let i=6;i<=9;i++)await touch('touchMove',345-i*28,500);await touch('touchEnd');await ready();
 assert.deepEqual(await state(),{position:2,side:'left',overview:'false'});
 results.push('CDP touch: right→next left combines leaf curvature and camera translation');
 await touch('touchStart',55,510);for(let i=1;i<=9;i++)await touch('touchMove',55+i*28,510);await touch('touchEnd');await ready();
 assert.deepEqual(await state(),{position:0,side:'right',overview:'false'});
 results.push('CDP touch: reverse leaf returns to previous right page');
 await page.keyboard.press('Home');await ready();
 const nodes=await page.locator('*').count();
 for(let i=0;i<24;i++) {await page.keyboard.press(i<12?'ArrowRight':'ArrowLeft');await ready();}
 assert.deepEqual(await state(),{position:0,side:'left',overview:'false'});
 assert.equal(await page.locator('.turn-layer,.turn-strip,.turn-ribbon').count(),0);
 assert.equal(await page.locator('*').count(),nodes);assert.equal(await page.locator('.bookmark').count(),8);
 results.push('24 forward/back steps release all transient DOM and preserve 8 original bookmarks');
 // Resize in the middle of a leaf transaction must roll back atomically.
 await page.keyboard.press('ArrowRight');await ready();
 await touch('touchStart',345,510);await touch('touchMove',200,510);
 await page.setViewportSize({width:844,height:390});await touch('touchEnd');await ready();
 assert.equal(await page.locator('.turn-layer').count(),0);assert.equal((await state()).position,0);
 results.push('rotation during a drag cancels the transaction without skipping a spread');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({results,errors},null,2));
}finally{await writeFile('artifacts/chromium/touch-results.json',JSON.stringify({results,errors},null,2));await browser.close();}
