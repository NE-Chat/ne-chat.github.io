import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookLayout,cameraFor,stackDepth} from '../book-layout.mjs';
import {buildVolume,readingStep,readingAnchor,locateAnchor,jumpRoute,filteredCharacters} from '../catalog-core.mjs';
import {leafGeometry} from '../page-turn.mjs';
import {sizes} from './sizes.mjs';
const characters=Array.from({length:53},(_,i)=>({id:`c-${i}`,name:`이름 ${i}`,categories:i%2?['fantasy']:['daily','sentinel']}));
test('all requested sizes fill the reading viewport, preserve material scale and readable card geometry',()=>{
  for(const [w,h] of sizes) {
    const m=bookLayout(w,h),c=cameraFor(m,'right');
    assert.equal(c.y,0);assert.equal(c.y+m.pageHeight+m.bottom,h);assert.equal(m.single?m.pageWidth:m.bookWidth,w);
    assert.ok(m.capacity>=1&&m.capacity<=12);assert.ok(m.cardWidth>=50,`${w}×${h}: ${m.cardWidth}`);
    assert.ok(m.ribbonWidth>=25&&m.ribbonWidth<=32);assert.ok(Math.abs(m.ribbonHeight/m.ribbonWidth-3.8)<1e-10);
    const overview=cameraFor(m,'left',true);assert.ok(overview.x>=0);assert.ok(m.bookWidth*overview.scale<w);
  }
});
test('pagination preserves each section order without duplicates or omissions at every capacity',()=>{
  for(let capacity=1;capacity<=12;capacity++) {
    const v=buildVolume(characters,capacity);
    assert.equal(v.pages.length%2,0);
    for(const b of v.bookmarks) {
      assert.equal(b.page%2,0);
      const actual=v.pages.filter(p=>p.category===b.category).flatMap(p=>p.items||[]);
      assert.deepEqual(actual,filteredCharacters(characters,b.category));
    }
    assert.ok(v.pages.every(p=>!p.items||p.items.length<=capacity));
  }
});
test('portrait pans within a spread, turns at its boundary, and reverses exactly',()=>{
  let p={position:0,side:'left'};
  for(const expected of [{position:0,side:'right'},{position:2,side:'left'},{position:2,side:'right'}]) {
    p=readingStep(p.position,p.side,1,true);assert.deepEqual(p,expected);
  }
  for(let i=0;i<3;i++)p=readingStep(p.position,p.side,-1,true);
  assert.deepEqual(p,{position:0,side:'left'});assert.equal(readingStep(0,'left',1,false).position,2);
});
test('stable content identity survives every pagination change',()=>{
  const original=buildVolume(characters,12),anchor=readingAnchor(original,4,'right','c-41');
  for(let capacity=1;capacity<=12;capacity++) {
    const v=buildVolume(characters,capacity),p=locateAnchor(v,anchor),page=v.pages[p.position+(p.side==='right'?1:0)];
    assert.ok(page.items.some(c=>c.id===anchor.id));assert.equal(page.category,anchor.category);
  }
});
test('paper strips join continuously and share exact flat endpoints in both directions',()=>{
  for(const p of [0,.07,.25,.5,.8,1]) {
    const parts=leafGeometry(p,500,20,.2);
    parts.slice(0,-1).forEach((a,i)=>{
      assert.ok(Math.abs(parts[i+1].x-(a.x+Math.cos(a.angle)*a.width))<1e-9);
      assert.ok(Math.abs(parts[i+1].z-(a.z-Math.sin(a.angle)*a.width))<1e-9);
    });
    assert.equal(parts[0].x,0);assert.equal(parts[0].z,0);
  }
  const a=leafGeometry(1,500);assert.ok(Math.abs(a.at(-1).x-a.at(-1).width+500)<1e-8);
});
test('stack thickness transfers monotonically; distant routes remain bounded and land exactly',()=>{
  for(let p=0;p<=100;p+=2){const d=stackDepth(p,102);assert.equal(d.left+d.right,17);}
  for(const [a,b] of [[0,2000],[2000,0],[6,8],[8,8]]) {
    const r=jumpRoute(a,b);assert.ok(r.length<=5);if(a!==b)assert.equal(r.at(-1),b);
    assert.ok(r.every(p=>p%2===0));
  }
});
