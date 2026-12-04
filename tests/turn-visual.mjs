import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),kind=process.env.BROWSER||'chromium';
const browser=await pw[kind].launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const results=[];await mkdir(`artifacts/${kind}`,{recursive:true});
try {
 for(const [width,height] of [[1280,720],[390,844],[7680,4320]]) {
  const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/');
  await page.evaluate(()=>{if(document.querySelector('#viewport').dataset.phase!=='ready')document.querySelector('#skip').click();});
  const ready=()=>page.waitForFunction(()=>{const v=document.querySelector('#viewport');return v.dataset.phase==='ready'&&v.dataset.busy==='false';});
  await ready();
  for(let i=0;i<(width===390?1:0);i++){await page.keyboard.press('ArrowRight');await ready();}
  const from=width-15,y=height*.7,to=from-(width===390?width:width/2)*.46;
  await page.mouse.move(from,y);await page.mouse.down();await page.mouse.move(to,y-20,{steps:12});
  assert.equal(await page.locator('.turn-layer').count(),1);
  const ribbon=page.locator(`${width===390?'.bookmark-dock':'.turn-ribbon'} .bookmark[data-category="daily"]`);assert.equal(await ribbon.count(),1);
  const receding=await page.locator('.bookmark[data-category="all"]').evaluate(e=>parseFloat(getComputedStyle(e).getPropertyValue('--ribbon-cut')));
  assert.ok(width===390?receding===0:receding>0&&receding<72,'portrait ribbons stay exposed; physical ribbons recede during the turn');
  const bounds=await ribbon.boundingBox();assert.ok(bounds.y>=-1&&bounds.y+bounds.height<=height+1,`bottom ribbon leaves screen at ${width}: ${JSON.stringify(bounds)}`);
  const strips=await page.locator('.turn-strip').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
  assert.ok(strips.flat().every(Number.isFinite));assert.ok(strips.every(r=>r[2]<width&&r[3]<height*2));
  await page.screenshot({path:`artifacts/${kind}/leaf-${width}x${height}.png`});
  await page.mouse.move(width===390?50:width*.5,y-20,{steps:8});await page.mouse.up();await ready();
  assert.equal(await page.locator('#viewport').getAttribute('data-position'),'2');
  assert.equal(await page.locator('.turn-layer').count(),0);assert.deepEqual(errors,[]);
  results.push(`${width}×${height}: connected ribbon, finite curved surface, completed leaf`);await page.close();
 }
 console.log(JSON.stringify({results},null,2));await writeFile(`artifacts/${kind}/turn-results.json`,JSON.stringify({results},null,2));
}finally{await browser.close();}
