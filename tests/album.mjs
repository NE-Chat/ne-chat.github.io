import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),kind=process.env.BROWSER||'chromium';
const browser=await pw[kind].launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const results=[],errors=[];await mkdir(`artifacts/${kind}`,{recursive:true});
try {
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
 const ready=()=>page.waitForFunction(()=>{const v=document.querySelector('#viewport');return v.dataset.phase==='ready'&&v.dataset.busy==='false';});
 const loaded=()=>page.locator('.page-slot img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
 await page.goto((process.env.BASE_URL||'http://127.0.0.1:4173')+'/');await ready();await loaded();
 assert.equal(await page.locator('#left-page .monogram').textContent(),'NE');
 assert.equal(await page.locator('#left-page .book-subtitle').textContent(),'도감');
 assert.deepEqual(await page.locator('#right-page .character-card').evaluateAll(cards=>cards.map(c=>c.dataset.character)),['sea','jui']);
 const cardWidth=(await page.locator('#right-page .character-card').first().boundingBox()).width;
 await page.screenshot({path:`artifacts/${kind}/album-all.png`});
 for(const category of ['daily','fantasy','apocalypse','sentinel','simulation','collab','other','all']) {
  await page.locator(`.bookmark[data-category="${category}"] .bookmark-tip`).click();await ready();await loaded();
  assert.equal(await page.locator('#left-page .category-sigil').getAttribute('src'),`./sigil-${category}.png`);
  assert.equal(await page.locator('.bookmark[aria-current="true"]').getAttribute('data-category'),category);
  const cuts=await page.locator('.bookmark').evaluateAll(nodes=>nodes.map(n=>({current:n.getAttribute('aria-current'),cut:getComputedStyle(n).getPropertyValue('--ribbon-cut').trim()})));
  assert.ok(cuts.every(c=>c.cut===(c.current==='true'?'0%':'72%')));
  if(category==='daily') {
   assert.deepEqual(await page.locator('#right-page .character-card').evaluateAll(cards=>cards.map(c=>c.dataset.character)),['sea','jui']);
   assert.equal((await page.locator('#right-page .character-card').first().boundingBox()).width,cardWidth);
   await page.screenshot({path:`artifacts/${kind}/album-daily.png`});
  }
 }
 results.push('all eight visible bookmark tips navigate to their supplied motif; only the current ribbon is exposed');
 results.push('NE and 도감 share first left page; two fixed-size portrait slots share records between all and daily');
 for(const [width,height] of [[390,844],[844,390],[3440,1440]]) {
  await page.setViewportSize({width,height});await ready();await page.keyboard.press('Home');await ready();await loaded();
  await page.screenshot({path:`artifacts/${kind}/album-${width}x${height}.png`});
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({results,errors},null,2));
}finally{await writeFile(`artifacts/${kind}/album-results.json`,JSON.stringify({results,errors},null,2));await browser.close();}
