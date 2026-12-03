import {clamp} from './book-layout.mjs';

// Inextensible articulated surface. Shared strip endpoints remain joined.
// Corner shear is zero at the hinge and grows toward the grabbed outer corner.
export function leafGeometry(progress,width,count=18,grip=.8) {
  const p=clamp(progress,0,1),step=width/count,rise=Math.sin(Math.PI*p);
  let x=0,z=0,y=0;
  return Array.from({length:count},(_,i)=>{
    const s=(i+.5)/count;
    const angle=-Math.PI*p + rise*.76*(1-2*s);
    const nextY=rise*width*.065*(grip-.5)*2*((i+1)/count)**2;
    const part={x,y,z,angle,width:step,shear:(nextY-y)/step};
    x+=Math.cos(angle)*step;z-=Math.sin(angle)*step;y=nextY;
    return part;
  });
}
const matrix=(p,offset=0)=>{
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  return `matrix3d(${c},${p.shear},${-s},0,0,1,0,0,${s},0,${c},0,${p.x+c*offset},${p.y+p.shear*offset},${p.z-s*offset},1)`;
};

// A transaction owns every temporary node. Logical state is committed by the
// controller only after settling; cancellation restores the old spread.
export function createLeaf({host,width,front,back,attachments=[],restingAttachments=[],direction=1,grip=.8,packet=1,quality=18,targetCategory}) {
  const layer=document.createElement('div');layer.className='turn-layer';layer.inert=true;layer.setAttribute('aria-hidden','true');
  const shadow=document.createElement('div');shadow.className='turn-shadow';layer.append(shadow);
  const count=quality,step=width/count,strips=[];
  for(let i=0;i<count;i++) {
    const strip=document.createElement('div');strip.className='turn-strip';strip.style.width=`${step+1.2}px`;
    for(const [side,source,offset] of [['front',front,-i*step],['back',back,-(width-(i+1)*step)]]) {
      const face=document.createElement('div');face.className=`turn-face turn-${side}`;
      const copy=source.cloneNode(true);copy.classList.add('turn-copy');copy.removeAttribute('id');copy.removeAttribute('aria-label');
      copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));copy.style.left=`${offset}px`;
      face.append(copy);if(packet>1){const edge=document.createElement('div');edge.className='packet-edge';face.append(edge);}strip.append(face);
    }
    layer.append(strip);strips.push(strip);
  }
  const cuts=({node,category})=>({node,cutBefore:node.getAttribute('aria-current')==='true'?0:72,cutAfter:category===targetCategory?0:72});
  const resting=restingAttachments.map(cuts);
  const ribbons=attachments.map(({node,u,category})=>{
    const wrapper=document.createElement('div');wrapper.className='turn-ribbon';
    const parent=node.parentNode,next=node.nextSibling;
    wrapper.append(node);layer.append(wrapper);
    return {u,wrapper,parent,next,...cuts({node,category})};
  });
  host.append(layer);
  let progress=0,disposed=false;
  function update(value) {
    progress=clamp(value,0,1);
    const p=direction>0?progress:1-progress,parts=leafGeometry(p,width,count,grip),rise=Math.sin(Math.PI*p);
    parts.forEach((part,i)=>{
      strips[i].style.transform=matrix(part);
      strips[i].style.setProperty('--shade',String(Math.abs(Math.sin(part.angle))*.2+rise*.035*i/count));
    });
    for(const ribbon of ribbons) {
      const distance=ribbon.u*width,i=Math.min(count-1,Math.floor(distance/step));
      ribbon.wrapper.style.transform=matrix(parts[i],distance-i*step);
      // Ink on both sides of the cloth reads correctly after crossing the spine.
      ribbon.node.style.transform=p>.5?'scaleX(-1)':'none';
      const cut=(ribbon.cutBefore+(ribbon.cutAfter-ribbon.cutBefore)*progress)*(1-rise);
      ribbon.node.style.setProperty('--ribbon-cut',`${cut}%`);
    }
    for(const ribbon of resting)ribbon.node.style.setProperty('--ribbon-cut',`${ribbon.cutBefore+(ribbon.cutAfter-ribbon.cutBefore)*progress}%`);
    shadow.style.opacity=String(rise*.65);shadow.style.transform=`scaleX(${p>.5?-1:1}) scaleX(${.2+rise*.7})`;
  }
  function dispose() {
    if(disposed)return;disposed=true;
    for(const {node,parent,next} of ribbons){node.style.transform='none';node.style.removeProperty('--ribbon-cut');parent.insertBefore(node,next?.parentNode===parent?next:null);}
    for(const {node} of resting)node.style.removeProperty('--ribbon-cut');
    layer.remove();
  }
  update(0);
  return {update,dispose,get progress(){return progress;}};
}
