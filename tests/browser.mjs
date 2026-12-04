import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sizes} from './sizes.mjs';
const require=createRequire(import.meta.url);
const {chromium,firefox,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const kind=process.env.BROWSER||'chromium',engine={chromium,firefox,webkit}[kind];
const browser=await engine.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const base=process.env.BASE_URL||'http://127.0.0.1:4173';
await mkdir(`artifacts/${kind}`,{recursive:true});
const errors=[],results=[];
const fixture={characters:Array.from({length:73},(_,i)=>({id:`person-${i}`,name:`인물 ${i} 긴 이름도 보존`,categories:[['daily','fantasy','sentinel','apocalypse','simulation','collab','other'][i%7]],image:'./emblem.svg',description:'선택하고 복사할 수 있는 실제 HTML 텍스트입니다.\n'.repeat(30)})),worlds:{daily:'한낮의 고요한 일상.\n'.repeat(50)}};
async function context(options={},data=false) {
  const c=await browser.newContext({viewport:{width:1280,height:720},...options});
  if(data)await c.route(/\/characters\.js(?:\?.*)?$/,route=>route.fulfill({contentType:'text/javascript',body:`export const catalog=${JSON.stringify(fixture)}`}));
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await p.goto(base+'/preview/');return {c,p};
}
async function ready(p) {await p.waitForFunction(()=>{const v=document.querySelector('#viewport');return v.dataset.phase==='ready'&&v.dataset.busy==='false'&&Number(v.dataset.width)===v.clientWidth&&Number(v.dataset.height)===v.clientHeight;});}
async function step(p,key='ArrowRight'){await p.keyboard.press(key);await ready(p);}
async function shot(p,name){await p.screenshot({path:`artifacts/${kind}/${name}.png`});}
async function inspect(p) {
  return p.evaluate(()=>{
    const v=document.querySelector('#viewport'),book=document.querySelector('#book'),slots=[...document.querySelectorAll('.page-slot')];
    const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
    const cards=[...document.querySelectorAll('.page-slot .character-card')];
    const violations=[];
    for(const card of cards){const r=rect(card),area=rect(card.closest('.page-content'));if(r.x<area.x-1||r.right>area.right+1||r.bottom>area.bottom+1)violations.push(['card',r,area]);
      const image=rect(card.querySelector('.portrait-frame'));if(Math.abs(image.width/image.height-2/3)>.002)violations.push(['ratio',image]);}
    const ribbons=[...document.querySelectorAll('#bookmarks .bookmark')].map(e=>({side:e.dataset.side,...rect(e)}));
    const hinge=rect(book).x+rect(book).width/2;
    for(const r of ribbons)if(v.dataset.bookmarkDock!=='true'&&r.x<hinge+5&&r.right>hinge-5)violations.push(['gutter',r,hinge]);
    for(let i=0;i<ribbons.length;i++)for(let j=i+1;j<ribbons.length;j++)if(ribbons[i].side===ribbons[j].side&&Math.min(ribbons[i].right,ribbons[j].right)-Math.max(ribbons[i].x,ribbons[j].x)>2)violations.push(['overlap',i,j]);
    return {mode:v.dataset.mode,docked:v.dataset.bookmarkDock==='true',position:Number(v.dataset.position),side:v.dataset.side,overview:v.dataset.overview,
      pages:slots.map(rect),violations,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],view:[innerWidth,innerHeight],
      cards:cards.length,depths:[Number(book.dataset.leftDepth),Number(book.dataset.rightDepth)],ribbons:ribbons.length};
  });
}
try {
  // Live auto-entry and drag/cancel/commit, with intermediate frames.
  const {c,p}=await context();
  await p.waitForFunction(()=>document.querySelector('#viewport').dataset.phase==='opening');await shot(p,'entry-start');
  await p.waitForTimeout(1700);await shot(p,'entry-open');await ready(p);await shot(p,'desktop-title');
  const initial=await inspect(p);assert.equal(initial.position,0);
  await p.mouse.move(1260,580);await p.mouse.down();await p.mouse.move(1110,530,{steps:10});await shot(p,'turn-cancel-mid');
  await p.waitForTimeout(150);await p.mouse.up();await ready(p);assert.equal((await inspect(p)).position,0);
  await p.mouse.move(1260,580);await p.mouse.down();await p.mouse.move(800,520,{steps:16});await shot(p,'turn-forward-mid');
  await p.mouse.up();await ready(p);assert.equal((await inspect(p)).position,2);
  await step(p,'ArrowLeft');assert.equal((await inspect(p)).position,0);
  await p.keyboard.press('o');await ready(p);assert.equal((await inspect(p)).overview,'true');
  await p.getByRole('button',{name:'판타지 책갈피',exact:true}).locator('.bookmark-tip').click();await ready(p);assert.ok((await inspect(p)).position>2);
  await p.keyboard.press('Home');await ready(p);
  // The same ribbon DOM node is carried on the leaf that owns its category.
  await p.evaluate(()=>window.ribbonReference=document.querySelector('[data-category="daily"].bookmark'));
  await p.mouse.move(1260,570);await p.mouse.down();await p.mouse.move(1000,510,{steps:12});
  assert.equal(await p.locator('.turn-ribbon .bookmark[data-category="daily"]').count(),1);
  assert.equal(await p.locator('.bookmark').count(),8);
  await shot(p,'ribbon-attached-mid');
  await p.mouse.move(720,500,{steps:12});await p.mouse.up();await ready(p);
  assert.equal(await p.evaluate(()=>window.ribbonReference===document.querySelector('[data-category="daily"].bookmark')),true);
  assert.equal(await p.locator('.bookmark[data-category="daily"]').getAttribute('data-side'),'left');
  await p.keyboard.press('o');await ready(p);
  const bounds=await p.locator('#left-page').boundingBox();await p.mouse.click(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);await ready(p);
  assert.equal((await inspect(p)).overview,'false');
  results.push('same bookmark node follows its owning leaf; whole-book page selection returns to reading');
  const atCategory=(await inspect(p)).position;
  await p.mouse.click(1190,610);await ready(p);assert.equal((await inspect(p)).position,atCategory+2);
  await step(p,'ArrowLeft');
  await p.getByRole('button',{name:'책 닫기',exact:true}).first().click();
  await p.waitForFunction(()=>document.querySelector('#viewport').dataset.phase==='closed');
  await p.setViewportSize({width:1024,height:768});
  await p.waitForFunction(()=>document.querySelector('#viewport').dataset.width==='1024');
  assert.equal(await p.locator('#viewport').getAttribute('data-phase'),'closed');
  await p.getByRole('button',{name:'펼치기',exact:true}).click();await ready(p);
  assert.equal((await inspect(p)).position,atCategory);
  results.push('desktop blank-page click, cover closing/reopening and closed-book resize preserve position');
  results.push('automatic entry, drag cancellation/commit, reverse turn, overview and category jump');await c.close();

  // Full requested viewport matrix; fixtures never enter repository data.
  const matrix=await context({reducedMotion:'reduce'},true);await ready(matrix.p);
  for(const [w,h] of sizes) {
    await matrix.p.setViewportSize({width:w,height:h});await ready(matrix.p);
    await matrix.p.keyboard.press('Home');await ready(matrix.p);
    await matrix.p.getByRole('button',{name:'전체 책갈피',exact:true}).click();await ready(matrix.p);
    const a=await inspect(matrix.p);assert.deepEqual(a.violations,[],`${w}×${h}`);
    assert.deepEqual(a.scroll,[w,h],`${w}×${h}: document overflow`);
    const visible=a.pages[a.mode==='single'?(a.side==='right'?1:0):0];
    assert.ok(Math.abs(visible.x)<1,`${w}×${h}: left gap ${JSON.stringify(a)}`);
    assert.ok(Math.abs(visible.y)<1,`${w}×${h}: top gap`);
    assert.ok(a.docked?Math.abs(h-visible.bottom-116)<1:h-visible.bottom>=40&&h-visible.bottom<=60,`${w}×${h}: bottom bookmark margin`);
    const right=a.mode==='single'?visible:a.pages[1];assert.ok(Math.abs(right.right-w)<1,`${w}×${h}: right gap`);
    assert.equal(a.ribbons,8);assert.ok(a.cards>0&&a.cards<=24);
    if(['320x568','390x844','844x390','1280x720','2560x1440','3440x1440','5120x1440'].includes(`${w}x${h}`))await shot(matrix.p,`${w}x${h}-cards`);
    results.push(`${w}×${h} layout/cards/bookmarks: pass`);
  }
  // Stable identity across repagination, dialog text selection, reload storage.
  await matrix.p.setViewportSize({width:390,height:844});await ready(matrix.p);
  await matrix.p.keyboard.press('Home');await ready(matrix.p);await step(matrix.p);
  const card=matrix.p.locator('.page-slot:not([inert]) .character-card').first();const id=await card.getAttribute('data-character');
  await card.click();assert.equal(await matrix.p.locator('#character-dialog').evaluate(e=>e.open),true);
  const selected=await matrix.p.locator('#character-description').evaluate(e=>{const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);return getSelection().toString();});
  assert.ok(selected.includes('HTML'));await matrix.p.getByRole('button',{name:'캐릭터 닫기'}).click();
  await matrix.p.setViewportSize({width:844,height:390});await ready(matrix.p);
  assert.ok(await matrix.p.locator(`.page-slot [data-character="${id}"]`).count());
  await matrix.p.setViewportSize({width:390,height:844});await ready(matrix.p);
  assert.ok(await matrix.p.locator(`.page-slot:not([inert]) [data-character="${id}"]`).count());
  await matrix.p.reload();await ready(matrix.p);assert.equal((await inspect(matrix.p)).position,0);assert.equal((await inspect(matrix.p)).side,'left');
  results.push('rotation preserves content ID and HTML selection; a new visit opens at the all-category title');await matrix.c.close();

  // Synthetic multi-pointer events verify application routing (not real device physics).
  const touch=await context({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});await ready(touch.p);
  const dispatch=async(type,id,x,y)=>touch.p.locator('#viewport').dispatchEvent(type,{pointerId:id,pointerType:'touch',button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true});
  await dispatch('pointerdown',1,80,300);await dispatch('pointerdown',2,310,300);await dispatch('pointermove',1,140,300);await ready(touch.p);
  await dispatch('pointerup',1,140,300);await dispatch('pointerup',2,310,300);assert.equal((await inspect(touch.p)).overview,'true');
  await shot(touch.p,'mobile-overview');
  await dispatch('pointerdown',3,160,300);await dispatch('pointerdown',4,220,300);await dispatch('pointermove',3,70,300);await ready(touch.p);
  await dispatch('pointerup',3,70,300);await dispatch('pointerup',4,220,300);assert.equal((await inspect(touch.p)).overview,'false');
  results.push('synthetic pinch-in overview and pinch-out return');await touch.c.close();
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({browser:kind,passed:results.length,results,errors},null,2));
} finally {
  await writeFile(`artifacts/${kind}/results.json`,JSON.stringify({browser:kind,results,errors},null,2));await browser.close();
}
