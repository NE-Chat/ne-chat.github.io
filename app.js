import {catalog} from './characters.js?v=moon-1';
import {bookLayout,pageMetrics,coverLayout,closedCameraFor,cameraFor,stackDepth,clamp} from './book-layout.mjs?v=moon-1';
import {buildVolume,readingStep,readingAnchor,locateAnchor,jumpRoute} from './catalog-core.mjs?v=moon-1';
import {makePage,createBookmarks,placeBookmarks,showCharacter,labels} from './book-render.mjs?v=luna-1';
import {createLeaf} from './page-turn.mjs?v=moon-1';
import {setupAudio} from './book-audio.mjs?v=dream-2';

const $=s=>document.querySelector(s);
const {cue,prepareCover}=setupAudio();
const viewport=$('#viewport'),book=$('#book'),camera=$('#camera'),dialog=$('#character-dialog');
const slots=[$('#left-page'),$('#right-page')],reduced=matchMedia('(prefers-reduced-motion: reduce)');
const storageKey='ne.book.reading.v1';
const safeBottom=()=>parseFloat(getComputedStyle(viewport).paddingBottom)||0;
let layout=bookLayout(viewport.clientWidth,viewport.clientHeight,safeBottom()),volume=buildVolume(catalog.characters,layout.capacity);
let state={position:0,side:'left',overview:false,phase:'loading'},bookmarks=[],pose={x:0,y:0,scale:1};
let busy=false,activeCancel=null,transaction=null,generation=0,preferredId=null,lastSavedHeight=layout.height;
// Every visit opens at the all-category title. Rotation/reflow still uses content IDs.

function setPose(p) {pose=p;camera.style.transform=`translate3d(${p.x}px,${p.y}px,0) scale(${p.scale})`;}
const mix=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]));
const ease=t=>t*t*(3-2*t);
function closedCamera() {
  return closedCameraFor(coverLayout(layout));
}
function animate(duration,draw,maxStep=duration) {
  return new Promise(resolve=>{
    let frame=0,last=null,elapsed=0,done=false;
    const finish=ok=>{if(done)return;done=true;cancelAnimationFrame(frame);if(activeCancel===cancel)activeCancel=null;resolve(ok);};
    const cancel=()=>finish(false);activeCancel=cancel;
    if(reduced.matches||duration===0){draw(1);finish(true);return;}
    const tick=now=>{
      // A long frame must not jump straight past the clasp or hinge.
      elapsed+=clamp(now-(last??now),0,maxStep);
      last=now;
      const t=Math.min(1,elapsed/duration);
      draw(ease(t));
      if(t===1)finish(true);else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  });
}
function applyGeometry(geometry=layout) {
  // Keep the same records on the opening leaf as it grows from the cover size.
  const page=geometry===layout?layout:pageMetrics(geometry,layout);
  if(geometry===layout) {
    const top=layout.pageHeight<=420?0:clamp(Math.min(layout.pageWidth,layout.pageHeight)*.034,6,42)-4;
    $('#sound').style.setProperty('--sound-top',top+'px');
  }
  for(const [key,value] of Object.entries({'book-w':geometry.bookWidth,'page-w':geometry.pageWidth,'page-h':geometry.pageHeight,
    'pad-x':page.paddingX,'pad-top':page.paddingTop,'footer':page.footer,'ribbon-w':geometry.ribbonWidth,'ribbon-h':geometry.ribbonHeight,'ribbon-font':14*geometry.ribbonWidth/layout.ribbonWidth,'card-w':page.cardWidth,
    'album-gap':page.gap,'heading-h':page.heading,'caption-h':page.caption,'perspective':geometry.pageWidth*5}))book.style.setProperty(`--${key}`,`${value}px`);
  book.style.setProperty('--columns',layout.columns);
  $('.contact-shadow').style.left='0px';$('.contact-shadow').style.width=`${geometry.bookWidth}px`;
  viewport.dataset.mode=layout.single?'single':'spread';
  viewport.dataset.width=String(layout.width);viewport.dataset.height=String(layout.height);
}
function setStacks(position) {
  const d=stackDepth(position,volume.pages.length);
  $('#left-stack').style.setProperty('--depth',d.left);$('#right-stack').style.setProperty('--depth',d.right);
  book.dataset.leftDepth=d.left.toFixed(3);book.dataset.rightDepth=d.right.toFixed(3);
}
function pageAt(index) {return makePage(volume.pages[index],index,catalog.worlds);}
function syncAccessibility() {
  // Reuse the same eight controls; portrait access is independent of the camera.
  const docked=layout.portraitBookmarks&&state.phase==='ready',nav=$('#bookmarks'),parent=docked?viewport:book;
  if(nav.parentNode!==parent) {
    // A multi-leaf jump may return several ribbons to the binding together.
    if(docked)nav.replaceChildren(...bookmarks.map(b=>b.node));
    parent.append(nav);
  }
  nav.classList.toggle('bookmark-dock',docked);
  viewport.dataset.bookmarkDock=String(docked);
  slots.forEach((slot,i)=>{slot.inert=state.phase!=='ready'||busy||state.overview||(layout.single&&i!==(state.side==='right'?1:0));});
  for(const b of bookmarks) b.node.disabled=busy||state.phase!=='ready';
  viewport.dataset.position=String(state.position);viewport.dataset.side=state.side;
  viewport.dataset.overview=String(state.overview);viewport.dataset.busy=String(busy);
}
function render() {
  slots.forEach((slot,i)=>slot.replaceChildren(pageAt(state.position+i)));
  placeBookmarks(bookmarks,state.position,layout.pageWidth,volume.pages[state.position].category);
  setStacks(state.position);syncAccessibility();
}
function save() {
  const anchor=readingAnchor(volume,state.position,state.side,preferredId);
  try{localStorage.setItem(storageKey,JSON.stringify(anchor));}catch{}
  $('#status').textContent=`${labels[anchor.category]} · ${state.position+(state.side==='right'?2:1)}페이지`;
}
function setBusy(value) {busy=value;viewport.setAttribute('aria-busy',String(value));syncAccessibility();}
function resetTransient() {
  generation++;activeCancel?.();transaction?.leaf.dispose();transaction=null;busy=false;
  book.removeAttribute('data-turning');render();setPose(cameraFor(layout,state.side,state.overview));
}

function startTurn(target,grip=.8) {
  const from=state.position,to=target.position,direction=Math.sign(to-from);
  const before=slots.map(slot=>slot.firstElementChild),after=[pageAt(to),pageAt(to+1)];
  const front=direction>0?before[1]:after[1],back=direction>0?after[0]:before[0];
  const physical=layout.portraitBookmarks?[]:bookmarks;
  const crossing=physical.filter(b=>b.page>Math.min(from,to)&&b.page<=Math.max(from,to));
  slots[0].replaceChildren(direction>0?before[0]:after[0]);slots[1].replaceChildren(direction>0?after[1]:before[1]);
  const leaf=createLeaf({host:book,width:layout.pageWidth,front,back,attachments:crossing,restingAttachments:physical.filter(b=>!crossing.includes(b)),direction,grip,targetCategory:volume.pages[to].category,
    packet:Math.abs(to-from)/2,quality:layout.single?14:Math.min(32,Math.max(18,Math.ceil(layout.pageWidth/48)))});
  const startPose={...pose},endPose=cameraFor(layout,target.side,state.overview);
  transaction={target,leaf,from,startPose,endPose};book.dataset.turning=String(direction);setBusy(true);
  return transaction;
}
function updateTurn(value) {
  const t=transaction;if(!t)return;
  t.leaf.update(value);setPose(mix(t.startPose,t.endPose,value));setStacks(t.from+(t.target.position-t.from)*value);
}
async function settleTurn(commit,duration=700,rapid=false) {
  const t=transaction;if(!t)return false;
  const from=t.leaf.progress,to=commit?1:0,token=generation;
  // Reduced-motion category jumps can settle several leaves on the same tick.
  if(!reduced.matches||!rapid)cue('turn',{commit,direction:Math.sign(t.target.position-t.from),duration:reduced.matches?300:duration});
  const ok=await animate(duration,p=>updateTurn(from+(to-from)*p));
  if(!ok||token!==generation)return false;
  t.leaf.dispose();transaction=null;book.removeAttribute('data-turning');
  if(commit){Object.assign(state,t.target);preferredId=null;}
  render();setPose(cameraFor(layout,state.side,state.overview));save();return true;
}
async function move(direction) {
  if(busy||state.phase!=='ready'||state.overview||dialog.open)return;
  const target=readingStep(state.position,state.side,direction,layout.single);
  if(target.position<0||target.position>=volume.pages.length)return;
  setBusy(true);
  if(target.position===state.position) {
    cue('pan',{direction});
    const before={...pose},after=cameraFor(layout,target.side),token=generation;
    const ok=await animate(440,p=>setPose(mix(before,after,p)));
    if(ok&&token===generation){state.side=target.side;preferredId=null;save();}
  }else {startTurn(target);await settleTurn(true,850);}
  setBusy(false);setPose(cameraFor(layout,state.side,state.overview));
}
async function overview(value=!state.overview,side=state.side) {
  if(busy||state.phase!=='ready'||dialog.open)return;
  if(value!==state.overview)cue(value?'zoomOut':'zoomIn');
  setBusy(true);const from={...pose},to=cameraFor(layout,side,value),token=generation;
  const ok=await animate(500,p=>setPose(mix(from,to,p)));
  if(ok&&token===generation){state.overview=value;state.side=side;save();}
  setBusy(false);setPose(cameraFor(layout,state.side,state.overview));
}
async function chooseCategory(category,home=false) {
  if(busy||state.phase!=='ready')return;
  const mark=volume.bookmarks.find(b=>b.category===category);if(!mark)return;
  cue('bookmark',{category});
  const target=mark.page;
  setBusy(true);const token=generation,route=jumpRoute(state.position,target);
  for(const position of route) {
    if(token!==generation)return;
    startTurn({position,side:'left'});
    const ok=await settleTurn(true,route.length>1?240:800,route.length>1);if(!ok)return;
  }
  if(token!==generation)return;
  const from={...pose},to=cameraFor(layout,'left',false);
  const ok=await animate(480,p=>setPose(mix(from,to,p)));
  if(ok&&token===generation){state.overview=false;state.side='left';save();}
  setBusy(false);setPose(cameraFor(layout,state.side,state.overview));
}

// The cover, binding and paper bodies are the SAME objects throughout entry.
function openingGeometry(compact,progress) {
  const pageWidth=compact.pageWidth+(layout.pageWidth-compact.pageWidth)*progress;
  const pageHeight=compact.pageHeight+(layout.pageHeight-compact.pageHeight)*progress;
  const ribbonWidth=compact.ribbonWidth+(layout.ribbonWidth-compact.ribbonWidth)*progress;
  return {...layout,pageWidth,pageHeight,bookWidth:pageWidth*2,ribbonWidth,ribbonHeight:ribbonWidth*3.8};
}
function setBindingOpen(open,geometry) {
  // Swap the stacking order exactly when the board is edge-on.
  book.toggleAttribute('data-inside',open>=.5);
  $('#front-cover').style.transform=`rotateY(${-180*open}deg) translateZ(4px)`;
  $('#left-body').style.transform=`rotateY(${180*(1-open)}deg)`;
  for(const b of bookmarks) {
    const angle=b.page<=state.position?Math.PI*(1-open):Math.PI,d=b.u*geometry.pageWidth;
    b.node.style.left=`${geometry.pageWidth-Math.cos(angle)*d}px`;
    b.node.style.transform=b.page<=state.position?`translateZ(${Math.sin(angle)*d}px) rotateY(${angle}rad)`:'none';
    b.node.toggleAttribute('data-cover-back',b.page<=state.position&&angle>Math.PI/2);
  }
  const shadow=$('.contact-shadow');
  shadow.style.left=`${geometry.pageWidth*(1-open)}px`;
  shadow.style.width=`${geometry.pageWidth*(1+open)}px`;
}
function finishEntry() {
  activeCancel?.();state.phase='ready';viewport.dataset.phase='ready';
  applyGeometry();setBindingOpen(1,layout);
  $('#left-body').style.transform='none';book.style.transform='none';
  for(const b of bookmarks)b.node.style.transform='none';
  $('.contact-shadow').style.opacity='1';$('.contact-shadow').style.filter='none';
  render();setPose(cameraFor(layout,state.side));setBusy(false);
  if(!document.activeElement?.closest('#sound'))viewport.focus({preventScroll:true});
}
let claspSounded=false;
async function enter() {
  claspSounded=false;
  if(!reduced.matches)prepareCover();
  $('#skip').textContent='건너뛰기';
  state.phase='opening';viewport.dataset.phase='opening';setBusy(true);
  const compact=coverLayout(layout),fit=cameraFor(compact,'left',true),closed=closedCamera();
  const reading=cameraFor(layout,state.side),token=generation;
  let landed=false,spread=false;
  const ok=await animate(3400,t=>{
    // Leave a beat between landing and lifting the board for the sliding clasp.
    const fall=ease(clamp(t/.18,0,1)),open=ease(clamp((t-.28)/.4,0,1)),zoom=ease(clamp((t-.71)/.29,0,1));
    if(reduced.matches)claspSounded=cue('open',{compact:true});
    else {
      if(!landed&&fall>.95){landed=true;cue('land');}
      if(!claspSounded&&t>=.205&&open<.2)claspSounded=cue('open');
      if(!spread&&open>.98){spread=true;cue('spread');}
    }
    const geometry=openingGeometry(compact,zoom);applyGeometry(geometry);setBindingOpen(open,geometry);
    const openingPose=mix(closed,fit,open);setPose(mix(openingPose,reading,zoom));
    book.style.transform=`translateY(${-38*(1-fall)}px) rotateX(${10*(1-fall)}deg)`;
    $('.contact-shadow').style.opacity=String(.25+.75*fall);$('.contact-shadow').style.filter=`blur(${14*(1-fall)}px)`;
  },220);
  if(ok&&token===generation)finishEntry();
}
async function closeBook() {
  if(busy||state.phase!=='ready')return;
  state.phase='closing';viewport.dataset.phase='closing';setBusy(true);
  const from={...pose},compact=coverLayout(layout),fit=cameraFor(compact,'left',true),closed=closedCamera();
  const token=generation;
  let swinging=false,shut=false;
  const ok=await animate(1700,t=>{
    const zoom=ease(clamp(t/.5,0,1)),close=ease(clamp((t-.51)/.39,0,1));
    if(!swinging&&close>0&&close<.9){swinging=true;cue('close');}
    if(!shut&&close>.98){shut=true;cue('shut');}
    const geometry=openingGeometry(compact,1-zoom);applyGeometry(geometry);setBindingOpen(1-close,geometry);
    setPose(mix(mix(from,fit,zoom),closed,close));
  },220);
  if(ok&&token===generation){state.phase='closed';state.overview=false;viewport.dataset.phase='closed';$('#skip').textContent='펼치기';setBusy(false);}
}
$('#skip').addEventListener('click',()=>{
  if(state.phase==='closed'){enter();return;}
  if(!claspSounded&&state.phase!=='closing')cue('open',{compact:true});
  generation++;finishEntry();
});

function resize() {
  if(document.activeElement?.matches('input:not([type=range]),textarea,[contenteditable=true]'))return;
  const w=viewport.clientWidth,h=viewport.clientHeight;
  if(Math.abs(w-layout.width)<1&&Math.abs(h-layout.height)<1)return;
  const anchor=readingAnchor(volume,state.position,state.side,preferredId),old=layout;
  resetTransient();
  // Keep the same slots during mobile address bar transitions.
  const keepSlots=w===old.width&&Math.abs(h-lastSavedHeight)<80&&(h>w)===old.portraitBookmarks;
  layout=bookLayout(w,h,safeBottom(),keepSlots?old:null);
  if(!keepSlots)lastSavedHeight=h;
  if(layout.capacity!==volume.capacity) {
    volume=buildVolume(catalog.characters,layout.capacity);Object.assign(state,locateAnchor(volume,anchor));
    bookmarks=volume.bookmarks.map(mark=>{
      const existing=bookmarks.find(b=>b.category===mark.category);
      existing.node.dataset.owner=String(mark.page);
      return {...existing,...mark};
    });
  }
  applyGeometry();render();setPose(cameraFor(layout,state.side,state.overview));
  if(state.phase==='closed') {
    const compact=coverLayout(layout);applyGeometry(compact);setBindingOpen(0,compact);setPose(closedCamera());
  }else if(state.phase!=='ready')finishEntry();save();
}
let resizeFrame=0;
const queueResize=()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);};
new ResizeObserver(queueResize).observe(viewport);window.addEventListener('resize',queueResize,{passive:true});
window.visualViewport?.addEventListener('resize',()=>{if((visualViewport.scale||1)===1)queueResize();},{passive:true});

// A gesture is either a pan or a leaf transaction. Interactive HTML is excluded.
const pointers=new Map();let drag=null,pinch=null,lastTap=0,suppressClickUntil=0;
const interactive='button,a,input,textarea,select,[contenteditable=true],.world-copy';
const distance=()=>{const p=[...pointers.values()];return Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);};
viewport.addEventListener('pointerdown',event=>{
  if(state.phase!=='ready'||dialog.open||event.button>0)return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pointers.size===2) {
    if(transaction||drag?.active){resetTransient();drag=null;}
    if(!busy)pinch={distance:distance(),triggered:false};return;
  }
  if(busy||state.overview||event.target.closest(interactive))return;
  const localX=(event.clientX-pose.x)/pose.scale,side=localX<layout.pageWidth?'left':'right';
  state.side=side;syncAccessibility();
  const outer=side==='left'?localX:layout.bookWidth-localX;
  if(event.pointerType==='mouse'&&outer>Math.max(44,layout.pageWidth*.13))return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastTime:performance.now(),velocity:0,active:false,target:null,startPose:{...pose},side};
});
viewport.addEventListener('pointermove',event=>{
  if(pointers.has(event.pointerId))pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pinch&&pointers.size===2) {
    const ratio=distance()/pinch.distance;
    if(!pinch.triggered&&(ratio<.82||ratio>1.18)) {
      pinch.triggered=true;drag=null;
      const mid=[...pointers.values()].reduce((s,p)=>s+p.x,0)/2;
      const side=(mid-pose.x)/pose.scale<layout.pageWidth?'left':'right';
      overview(ratio<1,side);
    }return;
  }
  if(!drag||drag.id!==event.pointerId)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y,now=performance.now();
  drag.velocity=(event.clientX-drag.lastX)/Math.max(1,now-drag.lastTime);drag.lastX=event.clientX;drag.lastTime=now;
  if(!drag.active) {
    if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.3)return;
    if(getSelection()?.toString()){drag=null;return;}
    const direction=dx<0?1:-1,target=readingStep(state.position,state.side,direction,layout.single);
    if(target.position<0||target.position>=volume.pages.length){drag=null;return;}
    drag.direction=direction;drag.target=target;drag.active=true;setBusy(true);viewport.setPointerCapture(event.pointerId);
    if(target.position!==state.position)startTurn(target,clamp((drag.y-layout.top)/layout.pageHeight,0,1));
  }
  event.preventDefault();
  const progress=clamp(-dx*drag.direction/(layout.pageWidth*pose.scale*.85),0,.995);drag.progress=progress;
  if(transaction)updateTurn(progress);
  else setPose(mix(drag.startPose,cameraFor(layout,drag.target.side),progress));
},{passive:false});
async function release(event,cancel=false) {
  pointers.delete(event.pointerId);
  if(pinch){if(pointers.size===0)pinch=null;drag=null;return;}
  const gesture=drag;if(!gesture||gesture.id!==event.pointerId)return;drag=null;
  if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
  if(!gesture.active)return;
  suppressClickUntil=performance.now()+500;
  const fresh=performance.now()-gesture.lastTime<100;
  const commit=!cancel&&((gesture.progress||0)>.36||(fresh&&-gesture.velocity*gesture.direction>.45&&(gesture.progress||0)>.07));
  if(transaction)await settleTurn(commit,clamp(600*(commit?1-gesture.progress:gesture.progress),180,600));
  else {
    if(commit)cue('pan',{direction:gesture.direction});
    const from={...pose},to=cameraFor(layout,commit?gesture.target.side:state.side),token=generation;
    const ok=await animate(300,p=>setPose(mix(from,to,p)));
    if(ok&&token===generation&&commit){state.side=gesture.target.side;preferredId=null;save();}
  }
  setBusy(false);setPose(cameraFor(layout,state.side,state.overview));
}
viewport.addEventListener('pointerup',event=>release(event));
viewport.addEventListener('pointercancel',event=>release(event,true));
window.addEventListener('blur',()=>{pointers.clear();pinch=null;drag=null;if(state.phase==='ready')resetTransient();});
viewport.addEventListener('dragstart',event=>{if(event.target.closest('img'))event.preventDefault();});
viewport.addEventListener('click',event=>{
  if(performance.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();return;}
  if(state.phase==='closed'&&event.target.closest('#book')){enter();return;}
  if(busy||state.phase!=='ready')return;
  const action=event.target.closest('[data-action]')?.dataset.action;
  if(action==='home'){chooseCategory('all',true);return;}
  if(action==='overview'){overview();return;}
  if(action==='close'){closeBook();return;}
  if(event.target.closest('.bookmark'))return;
  const page=event.target.closest('.paper-page');
  if(state.overview) {
    const x=(event.clientX-pose.x)/pose.scale,y=(event.clientY-pose.y)/pose.scale;
    if(x>=0&&x<=layout.bookWidth&&y>=0&&y<=layout.pageHeight)overview(false,x<layout.pageWidth?'left':'right');return;
  }
  const card=event.target.closest('.character-card');
  if(card&&page) {
    const character=volume.pages[Number(page.dataset.page)].items[Number(card.dataset.item)];
    state.side=Number(page.dataset.page)%2?'right':'left';preferredId=character.id;save();showCharacter(character,dialog);cue('cardOpen');return;
  }
  if(event.target.closest(interactive))return;
  if(event.clientY<layout.top+layout.paddingTop) {
    const now=performance.now();if(now-lastTap<340){overview();lastTap=0;}else lastTap=now;
    return;
  }
  // Preserve the original desktop blank-page click without consuming selection.
  if(page&&!layout.single&&event.detail>0&&event.pointerType!=='touch'&&!getSelection()?.toString()
    &&!event.target.closest('h1,h2,.monogram,.character-name'))move(Number(page.dataset.page)%2?1:-1);
},true);
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||dialog.open||!$('#sound-panel').hidden||event.target.closest('input,textarea,select,[contenteditable=true]'))return;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();move(event.key==='ArrowRight'?1:-1);}
  if(event.key==='Escape'&&state.overview)overview(false);
  if(event.key.toLowerCase()==='o'&&!event.ctrlKey&&!event.metaKey)overview();
  if(event.key==='Home'){event.preventDefault();chooseCategory('all',true);}
});
$('#close-character').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
dialog.addEventListener('close',()=>{cue('cardClose');save();});
reduced.addEventListener('change',()=>{if(reduced.matches){if(state.phase!=='ready')finishEntry();else resetTransient();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pointers.clear();drag=null;pinch=null;if(state.phase==='closed')return;if(state.phase!=='ready')finishEntry();else resetTransient();}});
bookmarks=createBookmarks($('#bookmarks'),volume.bookmarks,chooseCategory);applyGeometry();render();
// Prepare the closed pose before the first paint/asset decode; no open-book flash.
{
  const compact=coverLayout(layout);applyGeometry(compact);setBindingOpen(0,compact);
  setPose(closedCamera());
  book.style.transform='translateY(-38px) rotateX(10deg)';
}
// Decode the existing cover before starting; failure still leaves a usable book.
const cover=new Image();cover.src='./luna-cover.svg?v=petal-1';
Promise.race([cover.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1800))]).then(()=>{if(state.phase==='loading')enter();});
