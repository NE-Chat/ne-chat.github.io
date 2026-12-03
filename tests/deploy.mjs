import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {readdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
async function files(dir,prefix='') {
 const result=[];
 for(const e of await readdir(dir,{withFileTypes:true})) {
  if(e.isDirectory())result.push(...await files(`${dir}/${e.name}`,`${prefix}${e.name}/`));
  else result.push(prefix+e.name);
 }
 return result;
}
const server=spawn(process.execPath,['scripts/serve.mjs','dist'],{windowsHide:true,env:{...process.env,PORT:'4174'},stdio:['ignore','pipe','pipe']});
await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error(`Server exited ${code}`)));});
let browser;const results=[];
try {
 browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 for(const prefix of ['/','/preview/']) {
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.goto('http://127.0.0.1:4174'+prefix);await page.waitForFunction(()=>document.querySelector('#viewport').dataset.phase==='ready');
  assert.equal(await page.locator('.bookmark').count(),8);assert.equal(await page.locator('.character-card').count(),0);
  for(const name of await files('dist')){const r=await page.request.get('http://127.0.0.1:4174'+prefix+name);assert.equal(r.status(),200,name);}
  assert.deepEqual(errors,[]);results.push(`${prefix}: production empty data, modules and all 25 static files load`);await page.close();
 }
 console.log(JSON.stringify({results},null,2));await writeFile('artifacts/deploy-results.json',JSON.stringify({results},null,2));
}finally{await browser?.close();server.kill();}
