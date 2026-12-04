// CSS-pixel geometry for a single physical book, independent of camera pose.
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export function bookLayout(width, height, safeBottom=0) {
  const single = width < 700 || (height > width * 1.08 && width < 1100);
  const portraitBookmarks = single && height > width;
  const pageWidth = single ? width : width / 2;
  const ribbonWidth = clamp(pageWidth * .77 / 8 - 4, 25, 32);
  const ribbonHeight = ribbonWidth * 3.8;
  const top = 0,bottom = portraitBookmarks ? 116+safeBottom : Math.round(ribbonHeight * .28 + 18);
  const pageHeight = Math.max(150, height - bottom);
  const paddingX = clamp(pageWidth * .065, 20, 92);
  const paddingTop = clamp(pageHeight * .08, 32, 70),footer=portraitBookmarks?28:Math.ceil(ribbonHeight*.72+10);
  const contentWidth = pageWidth - paddingX * 2;
  const contentHeight = pageHeight - paddingTop - footer;
  // Capacity depends on readable minimum dimensions, never on item count.
  const columns = clamp(Math.floor((contentWidth + 12) / 96), 1, 6);
  const rows = clamp(Math.floor((contentHeight - 36 + 12) / 145), 1, 4);
  const capacity = Math.min(12, columns * rows);
  const gridRows = Math.ceil(capacity / columns);
  const cardWidth = Math.max(36, Math.min(172,
    (contentWidth - (columns - 1) * 12) / columns,
    ((contentHeight - 36 - (gridRows - 1) * 12) / gridRows - 26) * 2 / 3));
  return {width,height,single,portraitBookmarks,pageWidth,pageHeight,bookWidth:pageWidth*2,top,bottom,
    ribbonWidth,ribbonHeight,paddingX,paddingTop,footer,columns,capacity,cardWidth};
}
export function cameraFor(m, side='left', overview=false) {
  if (overview) {
    const scale = Math.min((m.width-24)/m.bookWidth,(m.height-32)/(m.pageHeight+m.ribbonHeight),.88);
    return {x:(m.width-m.bookWidth*scale)/2,y:(m.height-(m.pageHeight+m.ribbonHeight*.3)*scale)/2,scale};
  }
  return {x:m.single&&side==='right'?-m.pageWidth:0,y:m.top,scale:1};
}
// The closed cover keeps the 1024 × 1536 artwork's proportions on every screen.
// Only after the hinge is flat do the paper dimensions expand into reading mode.
export function coverLayout(m) {
  const pageHeight=Math.min(m.pageHeight,780),pageWidth=pageHeight*2/3;
  const ribbonWidth=Math.min(m.ribbonWidth,pageWidth*.77/8-3);
  return {...m,pageWidth,pageHeight,bookWidth:pageWidth*2,ribbonWidth,ribbonHeight:ribbonWidth*3.8};
}
export function closedCameraFor(m) {
  const scale=Math.min((m.width-48)/m.pageWidth,(m.height-76)/m.pageHeight,.82);
  return {x:m.width/2-m.pageWidth*1.5*scale,y:(m.height-m.pageHeight*scale)/2+12,scale};
}
export function stackDepth(position,count) {
  const p=count>2?clamp(position/(count-2),0,1):0;
  return {left:2+13*p,right:15-13*p};
}
