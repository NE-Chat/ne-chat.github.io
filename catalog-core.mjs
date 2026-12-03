export const PAGE_SIZE=12;
export const CATEGORIES=[['all','전체'],['daily','일상'],['fantasy','판타지'],['apocalypse','아포칼립스'],['sentinel','센티넬'],['simulation','시뮬레이션'],['collab','콜라보'],['other','기타']];
export function categoriesOf(c) {
  const list=Array.isArray(c.categories)?c.categories:[c.category||'other'];
  return [...new Set(list.filter(id=>CATEGORIES.some(k=>k[0]===id&&id!=='all')))];
}
export const filteredCharacters=(characters,category)=>characters.filter(c=>category==='all'||categoriesOf(c).includes(category));
// One volume: the complete index and category sections reference source records.
// An item occurs once per section; a multi-category item belongs in each section.
export function buildVolume(characters,capacity=PAGE_SIZE) {
  capacity=Math.max(1,Math.min(PAGE_SIZE,Math.floor(capacity)||PAGE_SIZE));
  const pages=[],bookmarks=[];
  for(const [category,label] of CATEGORIES) {
    bookmarks.push({category,label,page:pages.length,lane:bookmarks.length});
    if(category==='all')pages.push({type:'front',category},{type:'title',category});
    else pages.push({type:'world',category});
    const items=filteredCharacters(characters,category);
    for(let i=0;i<Math.max(1,items.length);i+=capacity)pages.push({type:'characters',category,items:items.slice(i,i+capacity)});
    if(pages.length%2)pages.push({type:'blank',category});
  }
  return {pages,bookmarks,capacity};
}
export function readingStep(position,side,direction,single) {
  if(single) {
    if(direction>0&&side==='left')return {position,side:'right'};
    if(direction<0&&side==='right')return {position,side:'left'};
  }
  return {position:position+direction*2,side:direction>0?'left':'right'};
}
export function readingAnchor(volume,position,side,preferredId) {
  const page=volume.pages[position+(side==='right'?1:0)]||volume.pages[position];
  const item=page.items?.find(c=>c.id===preferredId)||page.items?.[0];
  return {category:page.category,type:page.type,id:item?.id||null,side};
}
export function locateAnchor(volume,anchor) {
  let index=anchor.id?volume.pages.findIndex(p=>p.category===anchor.category&&p.items?.some(c=>c.id===anchor.id)):-1;
  if(index<0)index=volume.pages.findIndex(p=>p.category===anchor.category&&p.type===anchor.type);
  if(index<0)index=volume.bookmarks.find(b=>b.category===anchor.category)?.page||0;
  return {position:index-index%2,side:index%2?'right':'left'};
}
export function jumpRoute(from,to) {
  const distance=Math.abs(to-from)/2,count=Math.min(5,distance);
  return Array.from({length:count},(_,i)=>from+Math.sign(to-from)*Math.round(distance*(i+1)/count)*2);
}
