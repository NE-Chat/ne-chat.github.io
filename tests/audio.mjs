import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';

const kind=process.env.BROWSER||'chromium';
const pw=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await pw[kind].launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined});
const url=process.env.BASE_URL||'http://127.0.0.1:4173/preview/';
const errors=[];
try {
  await mkdir('artifacts/'+kind,{recursive:true});
  const p=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce',hasTouch:true});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  // Tap both mix buses without changing the app's destinations or autoplay policy.
  await p.addInitScript(()=>{
    const Engine=window.AudioContext||window.webkitAudioContext;
    if(!Engine)return;
    const connect=AudioNode.prototype.connect;
    window.meters=[];
    AudioNode.prototype.connect=function(target,...args) {
      if(target===this.context.destination&&this instanceof GainNode) {
        const meter=this.context.createAnalyser();
        meter.fftSize=1024;
        connect.call(this,meter);
        window.meters.push(meter);
      }
      return connect.call(this,target,...args);
    };
    const start=AudioBufferSourceNode.prototype.start;
    window.loops=[];
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(this.loop&&this.buffer.duration>2)window.loops.push(this.buffer.duration);
      return start.apply(this,args);
    };
    window.level=index=>{
      const meter=window.meters[index];
      if(!meter)return 0;
      const samples=new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    };
  });
  const ready=()=>p.waitForFunction(()=>{
    const v=document.querySelector('#viewport').dataset;
    return v.phase==='ready'&&v.busy==='false'&&+v.width===innerWidth;
  });
  const tap=sel=>p.locator(sel).first().tap();
  const set=(key,value)=>p.locator('#'+key+'-level').evaluate((el,n)=>{
    el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));
  },value);
  const check=fn=>p.waitForFunction(fn,null,{timeout:9000});
  await p.goto(url);await ready();
  const webAudio=await p.evaluate(()=>!!window.meters);
  if(webAudio)assert.equal(await p.evaluate(()=>window.meters.length),0);
  await tap('#sound-button');
  await p.screenshot({path:'artifacts/'+kind+'/sound-mobile.png'});
  if(webAudio) {
    await check(()=>window.level(0)>.005);
    const loops=await p.evaluate(()=>window.loops);
    assert.equal(loops.length,1);
    assert.ok(loops[0]>84.6&&loops[0]<84.8);
    await set('music',0);
    await check(()=>window.level(0)<.0001);
    await p.keyboard.press('Escape');
    await p.keyboard.press('ArrowRight');await ready();
    await check(()=>window.level(1)>.0002);
    await tap('.character-card');await check(()=>window.level(1)>.003);
    await tap('#close-character');
    await tap('#sound-button');
    await set('effects',0);await set('music',35);
    await check(()=>window.level(0)>.002);
    await p.keyboard.press('Escape');
    await p.keyboard.press('ArrowRight');await ready();
    assert.equal(await p.locator('#viewport').getAttribute('data-position'),'2');
    await check(()=>window.level(1)<.0001);
    await tap('#sound-button');
    await set('effects',45);
    await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    await check(()=>window.meters[0].context.state==='suspended');
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await check(()=>window.level(0)>.002&&window.meters[0].context.state==='running');
  }else {
    assert.ok(await p.locator('#effects-level').isHidden());
    await set('music',35);
  }
  await p.locator('#music-level').press('ArrowRight');
  assert.equal(await p.locator('#music-level').inputValue(),'36');
  await p.setViewportSize({width:1280,height:720});await ready();
  assert.equal(await p.locator('#viewport').getAttribute('data-position'),webAudio?'2':'0');
  await p.screenshot({path:'artifacts/'+kind+'/sound-desktop.png'});
  if(webAudio)assert.equal(await p.evaluate(()=>window.loops.length),1);
  await tap('#sound-mute');
  if(webAudio)await check(()=>window.meters[0].context.state==='suspended');
  await p.reload();await ready();await tap('#sound-button');
  assert.equal(await p.locator('#sound-mute').getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#music-level').inputValue(),'36');
  if(webAudio)assert.equal(await p.evaluate(()=>window.meters.length),0);
  await tap('#sound-mute');
  if(webAudio)await check(()=>window.level(0)>.005);
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#sound-panel').isHidden());
  assert.deepEqual(errors,[]);
  console.log(kind,webAudio?'Music and FX signals, loop, independent levels, page hide/restore, mute, touch, resize, persistence passed':'HTML media fallback UI, mute, resize and persistence passed (no Web Audio API)');
}finally{
  await browser.close();
}
