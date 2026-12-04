import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),kind=process.env.BROWSER||'chromium';
const browser=await pw[kind].launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const results=[],errors=[];await mkdir(`artifacts/${kind}`,{recursive:true});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>{const v=document.querySelector('#viewport');return v.dataset.phase==='ready'&&v.dataset.busy==='false'&&+v.dataset.width===innerWidth&&+v.dataset.height===innerHeight;});
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/');await ready();
 await page.evaluate(()=>window.originalRibbons=[...document.querySelectorAll('.bookmark')]);
 for(const [width,height] of [[320,568],[390,844],[430,932],[768,1024]]) {
  await page.setViewportSize({width,height});await ready();
  for(const side of ['left','right']) {
   await page.keyboard.press('Home');await ready();if(side==='right'){await page.keyboard.press('ArrowRight');await ready();}
   const boxes=await page.locator('.bookmark').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,label:n.firstElementChild.textContent};}));
   assert.equal(boxes.length,8);assert.ok(boxes.every(b=>b.x>=0&&b.right<=width&&b.bottom<=height&&b.width>=30&&b.height>=90));
   assert.ok(boxes.every(b=>Math.abs(b.y-boxes[0].y)<1));
   for(let i=1;i<8;i++)assert.ok(boxes[i].x>=boxes[i-1].right);
   assert.deepEqual(boxes.map(b=>b.label),['전체','일상','판타지','아포칼립스','센티넬','시뮬레이션','콜라보','기타']);
   // Each tap directly navigates, without revealing a menu or changing sides first.
   for(const category of ['other','daily','simulation','fantasy','collab','sentinel','apocalypse','all']) {
    await page.locator(`.bookmark[data-category="${category}"]`).tap();await ready();
    assert.equal(await page.locator('#left-page .paper-page').getAttribute('data-category'),category);
    assert.equal(await page.locator('#viewport').getAttribute('data-overview'),'false');
   }
  }
  await page.screenshot({path:`artifacts/${kind}/portrait-tabs-${width}.png`});
  results.push(`${width}x${height}: all eight full labels in one row, single-tap navigation from either page`);
 }
 await page.setViewportSize({width:390,height:844});await ready();
 await page.locator('.bookmark[data-category="daily"]').tap();await ready();await page.keyboard.press('ArrowRight');await ready();
 await page.locator('.page-slot:not([inert]) [data-character="sea"]').tap();await page.getByRole('button',{name:'캐릭터 닫기',exact:true}).tap();
 await page.setViewportSize({width:844,height:390});await ready();
 assert.equal(await page.locator('#book > #bookmarks').count(),1);assert.equal(await page.locator('.bookmark-dock').count(),0);
 assert.equal(await page.locator('#left-page .paper-page').getAttribute('data-category'),'daily');
 await page.setViewportSize({width:390,height:844});await ready();
 assert.equal(await page.locator('#viewport > .bookmark-dock').count(),1);
 assert.equal(await page.locator('.page-slot:not([inert]) [data-character="sea"]').count(),1);
 assert.equal(await page.evaluate(()=>window.originalRibbons.every(n=>[...document.querySelectorAll('.bookmark')].includes(n))),true);
 await page.locator('.page-slot:not([inert])').getByRole('button',{name:'책 닫기',exact:true}).tap();
 await page.waitForFunction(()=>document.querySelector('#viewport').dataset.phase==='closed');
 assert.equal(await page.locator('.bookmark-dock').count(),0);
 await page.getByRole('button',{name:'펼치기',exact:true}).tap();await ready();assert.equal(await page.locator('.bookmark-dock .bookmark').count(),8);
 results.push('rotation preserves the read character and reuses the same eight nodes; landscape binding and cover reopening remain intact');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({results,errors},null,2));
}finally{await writeFile(`artifacts/${kind}/portrait-results.json`,JSON.stringify({results,errors},null,2));await browser.close();}
