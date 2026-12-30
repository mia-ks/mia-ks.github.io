/* The field at the top: wheat on a hill, a parked car and shooting stars. Click the sky for a star of your own.
   Every plant is drawn once as SVG. The swaying and the stars are CSS transforms, so nothing is redrawn while they move. */
(()=>{
const field=document.querySelector('#field'),title=document.querySelector('.hero h1');
const still=matchMedia('(prefers-reduced-motion: reduce)');
let w=0,h=0,s=1,sky=null,visible=false,timer=0;
const random=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const n=v=>v.toFixed(1);
const spark=(x,y,r)=>{const q=r*.13;return`M${n(x)} ${n(y-r)}Q${n(x+q)} ${n(y-q)} ${n(x+r)} ${n(y)}Q${n(x+q)} ${n(y+q)} ${n(x)} ${n(y+r)}Q${n(x-q)} ${n(y+q)} ${n(x-r)} ${n(y)}Q${n(x-q)} ${n(y-q)} ${n(x)} ${n(y-r)}Z`};
const dot=(x,y,r)=>`M${n(x-r)} ${n(y)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2*r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2*r).toFixed(2)} 0`;
const layer=(x,y,width,height,body,attrs='')=>`<svg viewBox="${n(x)} ${n(y)} ${n(width)} ${n(height)}" style="left:${n(x)}px;top:${n(y)}px;width:${n(width)}px;height:${n(height)}px${attrs}`+`">${body}</svg>`;

const CAR='<g stroke-linejoin="round" stroke-linecap="round"><path id="car" d="M-46-7L-47-16C-46-21-40-23-26-26L-12-39C-9-41-6-42 0-42L27-41.5C34-41 38-35 42-26L46-22L47-7Z" fill="var(--ink)" stroke="var(--paper)" stroke-width="5" paint-order="stroke"/>'
 +'<path d="M-20-26L-9-37H4V-26ZM8-26V-37H26C30-36 33-31 35-26ZM-46-20h6v4h-6ZM42-20h4v5h-4Z" fill="var(--paper)"/><path d="M-38-14H41M6-24V-9" stroke="var(--paper)" stroke-width="1.3" fill="none"/>'
 +[-28,29].map(x=>`<g transform="translate(${x} -6)"><circle r="10.5" fill="var(--paper)"/><circle r="8.5" fill="var(--ink)"/><circle r="4" fill="var(--paper)"/><circle r="1.5" fill="var(--ink)"/></g>`).join('')+'</g>';

function build(){
 w=field.clientWidth;h=field.clientHeight;
 if(!w)return;
 s=Math.max(.8,Math.min(1.45,h/620,w/620));
 const r=random(612),carX=w*(w<640?.6:.66);
 const hill=x=>{const u=(x-carX)/Math.max(w,700);return h*.7+u*u*h*.42+Math.sin(x*.011)*3*s};
 const carY=hill(carX)+5*s;

 /* stars, half of which only come out at night */
 const a=field.getBoundingClientRect(),b=title.getBoundingClientRect(),stars=['',''];
 for(let i=0;i<w*h/5200;i++){
  const big=i%9===0,x=r()*w,y=r()*h*.78,size=big?3+r()**2*9:.6+r()*.8;
  if(x>b.left-a.left-14&&x<b.right-a.left+14&&y>b.top-a.top-10&&y<b.bottom-a.top+10)continue;
  if(y<hill(x)-size-24*s)stars[i%2]+=big?spark(x,y,size):dot(x,y,size);
 }

 /* a plant is its path from root to tip; plants that sway together share a layer */
 const stem=(x,y,len,lean)=>{const tx=x+Math.sin(lean)*len,ty=y-Math.cos(lean)*len;return{x,y,tx,ty,d:`M${n(x)} ${n(y)}Q${n(x)} ${n(y-len*.55)} ${n(tx)} ${n(ty)}`}};
 const clumps=new Map(),add=(key,p)=>{if(!clumps.has(key))clumps.set(key,[]);clumps.get(key).push(p)};
 let fringe='';
 for(let x=-5;x<w+5;x+=2+r()*6)fringe+=stem(x,hill(x)+r()*7,(4+r()*7)*s,.1+(r()-.5)*.6).d;
 /* grass is scattered with a low-discrepancy sequence: evenly spread, without rows */
 const deep=h-38-h*.7,columns=Math.max(3,Math.round(w/300));
 for(let i=0,total=w*deep/150;i<total;i++){
  const x=((i*.7548776662+r()*.03)%1)*(w+20)-10,d=(i*.5698402910+r()*.05)%1;
  const top=hill(x),y=top+(h-38-top)*d,size=Math.min(1,(y-h*.7)/(h*.24)+.15);
  if(r()>(h-38-top)/deep/(1+2.2*d))continue;   /* the same density where the hill is lower */
  add(`g${Math.floor(d*6)}.${Math.floor((x+10)/(w+21)*columns)}`,{...stem(x,y,(7+24*Math.max(0,size))*(.55+r()*.9)*s,.1+(r()-.5)*.55),z:d});
 }
 const patches=Math.max(5,Math.round(w/110));
 for(let x=-20;x<w+20;x+=(w<640?13:17)*(.4+r()*1.2)){
  const y=h-46+r()*22,near=x>carX-100*s&&x<carX+80*s;
  let len=h*(.13+r()*.13);if(near)len=Math.min(len,(y-carY)*.72);
  const lean=.1+(r()-.5)*.4,p=stem(x,y,len,lean),dx=p.tx-x,dy=p.ty-(y-len*.55),q=Math.hypot(dx,dy),ux=dx/q,uy=dy/q,z=3+len*.018;
  p.grain='';p.wheat=true;p.z=2;
  for(let i=0;i<5;i++)for(const side of[-1,1]){const px=p.tx-ux*i*z*.95-uy*side*.8,py=p.ty-uy*i*z*.95+ux*side*.8;p.grain+=`M${n(px)} ${n(py)}l${n(ux*z*.8-uy*side*z*.55)} ${n(uy*z*.8+ux*side*z*.55)}`}
  p.d+=`l${n(ux*z*2.4)} ${n(uy*z*2.4)}`;p.ty-=z*3;
  add('w'+Math.floor((x+20)/(w+41)*patches),p);
 }

 const plants=[...clumps.values()].sort((a,b)=>a[0].z-b[0].z).map(list=>{
  const x0=Math.min(...list.map(p=>Math.min(p.x,p.tx)))-14,x1=Math.max(...list.map(p=>Math.max(p.x,p.tx)))+14;
  const y0=Math.min(...list.map(p=>p.ty))-10,y1=Math.max(...list.map(p=>p.y))+2,root=list.reduce((t,p)=>t+p.y,0)/list.length;
  const wheat=list[0].wheat,d=list.map(p=>p.d).join(''),grain=list.map(p=>p.grain).join('');
  const body=wheat?`<path d="${grain}" stroke="var(--paper)" stroke-width="7"/><path d="${d}" stroke-width="1.3"/><path d="${grain}" stroke-width="2.8"/>`:`<path d="${d}" stroke-width="${list[0].z<.3?1:1.2}"/>`;
  /* the same gust reaches each clump a little later the further right it stands */
  return layer(x0,y0,x1-x0,y1-y0,body,`;transform-origin:50% ${n(root-y0)}px;animation-delay:${(Math.round((-10+(x0+x1)/2/w*3.4+r()*.5)*16)/16).toFixed(4)}s;--sway:${(wheat?-5.5:-9)-r()*2}deg`);
 }).join('');

 /* the ground breaks up into dots, so the drawing ends in the paper instead of at an edge */
 let soil='';
 for(let y=h-60,row=0;y<h;y+=5,row++)for(let x=row%2*2.5;x<w;x+=5){const p=(y-h+60)/60,q=1.7*(1-p)*Math.min(1,p*3+.25)*(.45+.9*r());if(q>.3)soil+=`M${x} ${n(y)}h.01`.replace('M',q>1.3?'~M':q>.8?'^M':'M')}
 const dots=[['M',1.1],['\\^M',2],['~M',3]].map(([mark,width])=>`<path stroke-width="${width}" d="${(soil.match(new RegExp((mark==='M'?'(?<![~^])':'')+mark+'[^M~^]*','g'))||[]).join('').replace(/[~^]/g,'')}"/>`).join('');

 let ridge=`M0 ${n(h)}`;for(let x=0;x<=w+8;x+=8)ridge+=`L${x} ${n(hill(x))}`;
 field.innerHTML=layer(0,0,w,h*.9,`<path d="${stars[0]}"/><path class="night" d="${stars[1]}"/>`)+'<div class="sky"></div>'
  +layer(0,0,w,h,`<path d="${ridge}V${n(h)}Z" fill="var(--paper)"/><path d="${fringe}" fill="none" stroke="var(--ink)"/><g transform="translate(${n(carX)} ${n(carY)}) scale(${s.toFixed(2)})">${CAR}</g>`)
  +`<div class="plants">${plants}</div>`+layer(0,h-62,w,62,`<g stroke="var(--ink)" stroke-linecap="round" fill="none" transform="translate(0 0)">${dots}</g>`);
 sky=field.querySelector('.sky');
 if(still.matches)shoot(w*.3,h*.3);
}

function shoot(x,y,delay=0){
 if(!sky)return;
 const left=Math.random()<.3,angle=(still.matches?.4:.3+Math.random()*.3)*180/Math.PI,go=(260+Math.random()*260)*s,tail=Math.min(go*.6,170*s),time=900+Math.random()*400;
 x??=w*(left?.45+Math.random()*.5:Math.random()*.6);y??=h*(.04+Math.random()*.28);
 const el=document.createElement('div');el.className='meteor';
 el.style.cssText=`left:${n(x)}px;top:${n(y)}px`;
 el.innerHTML=`<i style="width:${n(tail)}px"></i><svg viewBox="-10 -10 20 20"><path transform="rotate(${n(left?angle-180:-angle)})" d="${spark(0,0,9)}"/></svg>`;
 sky.append(el);
 const turn=`rotate(${left?180-angle:angle}deg)`;
 if(still.matches){el.style.transform=turn;return}
 const o={duration:time,delay,easing:'cubic-bezier(.2,.6,.4,1)',fill:'both'};
 el.animate([{transform:turn+' translateX(0)'},{transform:`${turn} translateX(${n(go)}px)`}],o).finished.then(()=>el.remove(),()=>el.remove());
 el.firstChild.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)',offset:.35},{transform:'scaleX(.8)',offset:.7},{transform:'scaleX(0)'}],{duration:time,delay,fill:'both'});
 el.lastChild.animate([{transform:'scale(0)'},{transform:'scale(1)',offset:.15},{transform:'scale(1)',offset:.75},{transform:'scale(0)'}],{duration:time,delay,fill:'both'});
}
function next(){
 clearTimeout(timer);
 if(!visible||still.matches)return;
 if(!document.hidden){if(Math.random()<.12)for(let i=0;i<7;i++)shoot(undefined,undefined,i*220);else shoot()}
 timer=setTimeout(next,1600+Math.random()*3200);
}
field.addEventListener('click',e=>{const b=field.getBoundingClientRect();if(!still.matches)shoot(e.clientX-b.left,e.clientY-b.top)});
new ResizeObserver(()=>{if(field.clientWidth!==w||field.clientHeight!==h)build()}).observe(field);
document.fonts?.ready.then(build);
still.addEventListener('change',()=>{build();next()});
/* everything pauses once the field is scrolled away */
new IntersectionObserver(([e])=>{visible=e.isIntersecting;field.classList.toggle('away',!visible);next()}).observe(field);
/* the header's name steps aside while the big one is on screen */
new IntersectionObserver(([e])=>document.documentElement.classList.toggle('named',e.isIntersecting),{rootMargin:'-60px 0px 0px'}).observe(title);
})();
