import {CATEGORIES,categoriesOf} from './catalog-core.mjs';
export const labels=Object.fromEntries(CATEGORIES);
export const node=(tag,classes,text)=>{const n=document.createElement(tag);if(classes)n.className=classes;if(text!==undefined)n.textContent=text;return n;};
export function safeURL(value) {if(!value)return '';try{const u=new URL(value,location.href);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}}

export function makePage(page,index,worlds) {
  const sheet=node('section',`paper-page ${index%2?'right':'left'}`);
  sheet.dataset.page=String(index);sheet.dataset.category=page.category;sheet.dataset.kind=page.type;sheet.setAttribute('aria-label',`${index+1}페이지`);
  const content=node('div','page-content'),frame=node('div','page-frame');
  frame.setAttribute('aria-hidden','true');
  frame.append(node('i','shimmer'),node('i','shimmer'),node('i','comet'));
  sheet.append(frame,content);
  if(page.type==='front'||page.type==='world') {
    const sigil=node('img','category-sigil');sigil.src=`./sigil-${page.category}.png`;sigil.alt='';sigil.setAttribute('aria-hidden','true');content.append(sigil);
  }
  if(page.type==='front') {
    content.classList.add('front-page');
    content.append(node('div','moon-key'),node('h1','monogram','NE'),node('p','book-subtitle','도감'));
  }
  if(page.type==='world') {
    content.classList.add('world-page');
    content.prepend(node('p','world-heading','세계관'));
    content.append(node('h1','world-name',labels[page.category]),node('div','title-rule'));
    if(worlds?.[page.category]) {
      const copy=node('p','world-copy',worlds[page.category]);
      // The book owns horizontal/pinch gestures; this region owns touch scrolling.
      let scroll=null;
      copy.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')scroll={id:e.pointerId,y:e.clientY,top:copy.scrollTop};});
      copy.addEventListener('pointermove',e=>{if(scroll?.id===e.pointerId&&Math.abs(e.clientY-scroll.y)>8){copy.scrollTop=scroll.top+scroll.y-e.clientY;e.preventDefault();}});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])copy.addEventListener(event,()=>{scroll=null;});
      content.append(copy);
    }
  }
  if(page.type==='characters') {
    content.classList.add('catalog-page');content.append(node('h2','catalog-heading',labels[page.category]));
    const grid=node('div','character-grid');
    for(const [i,character] of page.items.entries()) {
      const card=node('button','character-card');card.type='button';card.dataset.item=String(i);card.dataset.character=character.id||'';card.setAttribute('aria-label',character.name||'캐릭터');
      const frame=node('span','portrait-frame'),url=safeURL(character.image);
      if(url) {const img=node('img');img.src=url;img.alt=character.name||'';img.loading='lazy';img.decoding='async';img.style.objectPosition=character.position||'50% 50%';
        img.addEventListener('error',()=>{img.hidden=true;frame.append(node('span','portrait-empty','◇'));},{once:true});frame.append(img);
      }else frame.append(node('span','portrait-empty','◇'));
      card.append(frame,node('span','character-name',character.name||''));grid.append(card);
    }
    if(page.items.length)content.append(grid);
    else content.append(node('p','empty-album','아직 등록된 캐릭터가 없어요'));
  }
  if(!['front','title'].includes(page.type))sheet.append(node('span','page-number',String(index+1).padStart(2,'0')));
  const tools=node('div','page-tools');
  const home=node('button','','NE');home.dataset.action='home';home.title='도감 첫 장';home.setAttribute('aria-label','도감 첫 장');
  const overview=node('button','','책 전체 보기');overview.dataset.action='overview';overview.setAttribute('aria-label','책 전체 보기');overview.title='책 전체 보기 · 상단 더블탭';
  // These are printed page controls, not duplicate category navigation.
  const close=node('button','','닫기');close.title='책 닫기';close.dataset.action='close';close.setAttribute('aria-label','책 닫기');
  tools.append(home,close,overview);sheet.append(tools);return sheet;
}

export function createBookmarks(container,bookmarks,onChoose) {
  container.replaceChildren();
  return bookmarks.map((bookmark,i)=>{
    const button=node('button','bookmark');button.type='button';button.dataset.category=bookmark.category;button.dataset.owner=String(bookmark.page);
    button.style.rotate=`${[0,-.5,.3,-.3,.4,-.4,.2,-.2][i]}deg`;
    button.append(node('span','',bookmark.label));button.setAttribute('aria-label',`${bookmark.label} 책갈피`);
    const tip=node('span','bookmark-tip',bookmark.label.slice(0,2));tip.setAttribute('aria-hidden','true');button.append(tip);button.title=bookmark.label;
    button.addEventListener('click',()=>onChoose(bookmark.category));container.append(button);
    // A permanent lane belongs to the sheet, measured outwards from the hinge.
    return {...bookmark,node:button,u:.13+(i+.5)*.77/8};
  });
}
export function placeBookmarks(bookmarks,position,width,category) {
  for(const b of bookmarks) {
    const left=b.page<=position;
    b.node.style.left=`${width+(left?-1:1)*b.u*width}px`;
    b.node.dataset.side=left?'left':'right';b.node.setAttribute('aria-current',String(b.category===category));
  }
}
export function showCharacter(character,dialog) {
  const image=dialog.querySelector('#character-image'),url=safeURL(character.image);
  image.src=url;image.alt=character.name||'';image.style.objectPosition=character.position||'50% 50%';image.parentElement.hidden=!url;
  dialog.querySelector('#character-name').textContent=character.name||'';
  dialog.querySelector('#character-category').textContent=categoriesOf(character).map(c=>labels[c]).join(' · ');
  dialog.querySelector('#character-description').textContent=character.description||'';
  const link=dialog.querySelector('#character-link'),href=safeURL(character.url);link.hidden=!href;link.href=href||'#';
  dialog.showModal();
}
