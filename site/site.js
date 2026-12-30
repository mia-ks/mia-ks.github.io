const $=s=>document.querySelector(s),root=document.documentElement;
const live=$('#live'),stage=$('#stage'),mb=$('#mbb'),spacer=$('#spacer');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollEffects=matchMedia('(min-width:641px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const PAGES=['work','about'];
let cur='work',busy=false;

/* ---------- ink cursor state (declared early; used by the refresh helpers) ---------- */
const cv=$('#ink'),cx=cv.getContext('2d'),cv2=$('#ink2'),cx2=cv2.getContext('2d');
const G=2,LIFE=300;                    /* G: dot-matrix pitch in px · LIFE: how long a stroke lingers (ms) */
const mk=document.createElement('canvas'),mx=mk.getContext('2d',{willReadFrequently:true});
const hist=[];                           /* the stroke: points are pinned where they were laid down */
let dpr=1,VW=0,VH=0,CS=2,GC=2,col1='#000',col2='#000';   /* CS: cell size in device px (always a whole number) · GC: same in css px */

/* The ink swaps the two colors exactly: whatever is paper under it becomes ink and vice versa.
   Two "difference" layers do it. Per color channel, with paper P and ink I:
     layer 1 color = max(0, P+I-255)      layer 2 color = min(255, P+I)
   (one layer alone only works when P+I <= 255 in every channel, which is why light mode went blue) */
function hex(s){s=s.trim();if(s.startsWith('rgb'))return s.match(/[\d.]+/g).slice(0,3).map(Math.round);s=s.replace('#','');if(s.length===3)s=s.replace(/./g,'$&$&');return[0,2,4].map(i=>parseInt(s.substr(i,2),16))}
function updateInk(){
 const cs=getComputedStyle(root),p=hex(cs.getPropertyValue('--paper')),k=hex(cs.getPropertyValue('--ink'));
 col1='rgb('+p.map((v,i)=>Math.max(0,v+k[i]-255)).join(',')+')';
 col2='rgb('+p.map((v,i)=>Math.min(255,v+k[i])).join(',')+')';
}

const hdr=document.querySelector('header');
function measure(){
 live.style.paddingTop=(hdr.offsetHeight+32)+'px';root.style.setProperty('--head',hdr.offsetHeight+'px');
 if(scrollEffects.matches)spacer.style.height=live.offsetHeight+'px';
}
function sync(){measure()}

/* ---------- Kindle-style refresh, softened ----------
   The "negative" is the site's own opposite palette (paper and ink trade places). Every step is a short
   crossfade of the palette instead of a hard cut.
   Page swap / refresh:  old page → negative (IN ms) → hold → new page appears under it, fades out of the negative (OUT ms).
   Invert:               old page → negative → back to old page → new theme, each step IN ms. */
const IN=130,HOLD=60,OUT=200,GAP=40;
let fadeEnd=0;
/* no-flash option: remembered between visits, and defaults to off for people who prefer reduced motion */
let noflash;
try{const s=localStorage.getItem('noflash');noflash=s===null?reduce:s==='1'}catch(e){noflash=reduce}
const fb=$('#flashbtn');
function paintFlash(){fb.querySelector('use').setAttribute('href',noflash?'#i-noflash':'#i-flash');fb.setAttribute('aria-pressed',String(noflash));const l=noflash?'Screen flash is off: click to turn on':'Screen flash is on: click to turn off';fb.setAttribute('aria-label',l)}
const tip=$('#tip');
function say(){
 const r=fb.getBoundingClientRect(),hb=document.querySelector('header').getBoundingClientRect().bottom;
 tip.innerHTML='<span class="in"><span class="out">page-flash refresh?</span></span>';
 tip.style.right=(innerWidth-r.right)+'px';tip.style.top=(hb+10)+'px';
 tip.classList.remove('go');void tip.offsetWidth;tip.classList.add('go');
}
fb.onpointerenter=e=>{if(e.pointerType!=='touch')say()};
fb.onclick=()=>{noflash=!noflash;try{localStorage.setItem('noflash',noflash?'1':'0')}catch(e){}paintFlash();say()};
paintFlash();
function fadeTo(ms){root.style.setProperty('--td',ms+'ms');fadeEnd=performance.now()+ms+60;wake()}
function neg(on,ms){fadeTo(ms);if(on)root.dataset.neg='1';else delete root.dataset.neg}
function setTheme(t){root.dataset.theme=t;updateInk();wake()}
function refresh(mid){
 if(busy)return;busy=true;
 if(noflash){mid&&mid();busy=false;return}
 hist.length=0;neg(true,IN);
 setTimeout(()=>{
  mid&&mid();hist.length=0;neg(false,OUT);
  setTimeout(()=>{busy=false},OUT);
 },IN+HOLD);
}
function show(p){
 cur=p;
 live.querySelectorAll('[data-page]').forEach(s=>s.hidden=s.dataset.page!==p);
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.go===p));
 sync();scrollTo(0,0);pos=0;apply();
}
function go(p,to){
 if(p===cur||busy||!PAGES.includes(p))return;
 refresh(()=>{show(p);if(to){scrollTo(0,to());pos=scrollY;apply()}});
 try{history.replaceState(null,'','#'+p)}catch(e){}
}
/* Work goes to the projects, the name goes back up to the field */
function slide(y){scrollTo({top:y,behavior:scrollEffects.matches||reduce?'auto':'smooth'})}
const shelf=()=>$('#projects').offsetTop-hdr.offsetHeight-24;
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 if(b.dataset.go!=='work')go(b.dataset.go);
 else if(cur==='work')slide(shelf());
 else go('work',shelf);
});
$('.logo').onclick=e=>{e.preventDefault();if(cur==='work')slide(0);else go('work')};
$('#refresh').onclick=()=>refresh();
$('#invert').onclick=()=>{
 if(busy)return;
 const t=root.dataset.theme==='dark'?'light':'dark';
 if(noflash){setTheme(t);return}
 busy=true;hist.length=0;neg(true,IN);
 setTimeout(()=>{
  neg(false,IN);
  setTimeout(()=>{fadeTo(IN);setTheme(t);setTimeout(()=>{hist.length=0;busy=false},IN)},IN+GAP);
 },IN+HOLD);
};
addEventListener('hashchange',()=>go(location.hash.slice(1)));
addEventListener('resize',measure);
if(document.fonts)document.fonts.ready.then(measure);
if(window.ResizeObserver)new ResizeObserver(measure).observe(hdr);

/* ---------- smooth scroll with vertical motion blur ---------- */
let pos=0,tgt=0,lastT=0,blur=0,frame=0,lastAct=0;
/* the loop sleeps once the page and the ink have settled, and anything that moves wakes it */
function wake(){
 lastAct=performance.now();
 if(!frame&&scrollEffects.matches){lastT=lastAct-16;frame=requestAnimationFrame(loop)}
}
addEventListener('scroll',wake,{passive:true});
function apply(){
 if(scrollEffects.matches)live.style.transform=`translate3d(0,${(-pos).toFixed(2)}px,0)`;
}
function configureScrolling(){
 cancelAnimationFrame(frame);frame=0;
 root.classList.toggle('scroll-effects',scrollEffects.matches);
 stage.style.filter='';
 live.style.transform='';
 hist.length=0;first=true;lastT=0;blur=0;
 sync();
 pos=scrollY;
 if(scrollEffects.matches){
  rs();
  apply();
  wake();
 }
}
function loop(t){
 tgt=scrollY;
 const dt=Math.min(64,t-lastT||16);lastT=t;
 const old=pos;
 pos+=(tgt-pos)*(1-Math.exp(-dt/80));
 if(Math.abs(tgt-pos)<.05)pos=tgt;
 const vel=Math.abs(pos-old)/dt*1000;
 blur+=(Math.min(20,vel*.011)-blur)*.35;
 if(blur>.4){mb.setAttribute('stdDeviation','0 '+blur.toFixed(1));stage.style.filter='url(#mbf)'}else if(stage.style.filter)stage.style.filter='';
 apply();
 if(t<fadeEnd)updateInk();   /* keep the ink color in step while the palette crossfades */
 inkFrame(t);
 frame=t-lastAct>2600&&t>fadeEnd&&pos===tgt&&!stage.style.filter?0:requestAnimationFrame(loop);
}

/* ---------- ink cursor ----------
   A pen stroke: every point is laid down once and never moves again, so the trail keeps
   the shape you drew. Each frame the stroke is rasterised to a tiny mask, then re-drawn as a
   halftone: one dot per grid cell, dot size = ink density. Old ink thins out and breaks up into
   scattered dots, then disappears. */
function rs(){
 /* the canvas is sized in whole device pixels and the dot grid in whole device pixels too, so at any
    browser zoom the dots stay evenly spaced instead of rounding into uneven blocks */
 dpr=Math.min(4,devicePixelRatio||1);VW=innerWidth;VH=innerHeight;
 cv.width=cv2.width=Math.round(VW*dpr);cv.height=cv2.height=Math.round(VH*dpr);
 cv.style.width=cv2.style.width=cv.width/dpr+'px';cv.style.height=cv2.style.height=cv.height/dpr+'px';
 CS=Math.max(2,Math.round(G*dpr));GC=CS/dpr;
 mk.width=Math.ceil(cv.width/CS);mk.height=Math.ceil(cv.height/CS);
}
addEventListener('resize',()=>{if(scrollEffects.matches){rs();wake()}});
const m={x:-99,y:-99},h={x:-99,y:-99};
let R=10,hot=false,lastMove=0,first=true;
addEventListener('pointermove',e=>{
 if(e.pointerType==='touch')return;
 m.x=e.clientX;m.y=e.clientY;lastMove=performance.now();wake();
 if(first){first=false;h.x=m.x;h.y=m.y}
});
document.addEventListener('pointerover',e=>{hot=!!(e.target.closest&&e.target.closest('a,button'))});
const hs=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};

function inkFrame(t){
 const idle=t-lastMove>1400;
 R+=((hot?24:idle?3.5:10)-R)*.15;
 h.x+=(m.x-h.x)*.4;h.y+=(m.y-h.y)*.4;
 cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);
 cx2.setTransform(1,0,0,1,0,0);cx2.clearRect(0,0,cv2.width,cv2.height);
 if(first)return;

 /* points are stored in PAGE coordinates (screen y + scroll), so the ink sits on the paper:
    it scrolls with the page, and a still cursor over a scrolling page draws a long vertical stroke */
 const hy=h.y+pos,last=hist[hist.length-1];
 if(!last||Math.hypot(h.x-last.x,hy-last.y)>=1.5)hist.push({x:h.x,y:hy,t:t,r:R});
 while(hist.length&&t-hist[0].t>LIFE)hist.shift();
 const pts=hist.concat({x:h.x,y:hy,t:t,r:R}).map(p=>({x:p.x,y:p.y-pos,t:p.t,r:p.r})),n=pts.length;

 /* bounding box of the stroke, in mask cells */
 let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(const p of pts){const e=p.r+3;if(p.x-e<x0)x0=p.x-e;if(p.y-e<y0)y0=p.y-e;if(p.x+e>x1)x1=p.x+e;if(p.y+e>y1)y1=p.y+e}
 const bx=Math.max(0,Math.floor(x0/GC)),by=Math.max(0,Math.floor(y0/GC));
 const bw=Math.min(mk.width,Math.ceil(x1/GC))-bx,bh=Math.min(mk.height,Math.ceil(y1/GC))-by;
 if(bw<=0||bh<=0)return;

 /* 1. stroke into the low-res mask (value = ink density, "lighten" keeps the max where strokes overlap) */
 mx.setTransform(1,0,0,1,0,0);mx.globalCompositeOperation='source-over';
 mx.fillStyle='#000';mx.fillRect(bx,by,bw,bh);
 mx.setTransform(1/GC,0,0,1/GC,0,0);mx.globalCompositeOperation='lighten';
 mx.lineCap='round';mx.lineJoin='round';
 for(let i=0;i<n;i++){
  const p=pts[i],a=Math.max(0,1-(t-p.t)/LIFE);
  const w=2*p.r*Math.pow(a,.55);
  if(w<.8)continue;
  const v=Math.round(255*Math.min(1,a*1.8));
  mx.strokeStyle='rgb('+v+','+v+','+v+')';mx.lineWidth=w;
  const q0=pts[Math.max(0,i-1)],q1=pts[Math.min(n-1,i+1)];
  const sx=i?(q0.x+p.x)/2:p.x,sy=i?(q0.y+p.y)/2:p.y;
  const ex=i<n-1?(p.x+q1.x)/2:p.x,ey=i<n-1?(p.y+q1.y)/2:p.y;
  mx.beginPath();mx.moveTo(sx,sy);mx.quadraticCurveTo(p.x,p.y,ex,ey);mx.stroke();
 }
 /* a still cursor has no stroke to draw, so the pen tip gets its own dot */
 mx.fillStyle='#fff';mx.beginPath();mx.arc(h.x,h.y,R,0,6.2832);mx.fill();

 /* 2. read the mask back (only the stroke's bounding box) and draw one halftone dot per cell */
 const d=mx.getImageData(bx,by,bw,bh).data;
 /* round halftone dots on the whole-pixel grid; dot size follows ink density, so edges dissolve
    into small dots instead of forming hard square steps */
 const path=new Path2D();
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
  const v=d[(y*bw+x)*4]/255;
  if(v<.08)continue;
  const gx=bx+x,gy=by+y;
  const r=CS*.54*Math.sqrt(Math.min(1,v*(.8+.4*hs(gx,gy))));
  if(r<.5)continue;
  const X=(gx+.5)*CS,Y=(gy+.5)*CS;
  path.moveTo(X+r,Y);path.arc(X,Y,r,0,6.2832);
 }
 cx.fillStyle=col1;cx.fill(path);
 cx2.fillStyle=col2;cx2.fill(path);
}

const hp=location.hash.slice(1);
if(PAGES.includes(hp))cur=hp;
updateInk();
configureScrolling();
show(cur);
scrollEffects.addEventListener('change',configureScrolling);

/* ---------- project demos ----------
   Every .proj[data-demo="slug"] plays demos/slug-light.gif or demos/slug-dark.gif.
   Mouse: plays while hovering. Touch or keyboard: the play button (or a tap on the photo) toggles it. */
const hoverPlay=matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
document.querySelectorAll('.proj').forEach(card=>{
 const slug=card.dataset.demo,frame=card.querySelector('.polaroid'),photo=card.querySelector('.photo'),name=card.querySelector('h3').textContent.trim();
 const imgs=['light','dark'].map(t=>{const i=new Image(240,240);i.className='demo '+t;i.alt=name+' demo';i.hidden=true;photo.append(i);return i});
 const btn=document.createElement('button');btn.className='play';btn.type='button';
 btn.innerHTML='<svg class="ico" aria-hidden="true"><use href="#i-play"/></svg>';frame.append(btn);
 let on=false,hovered=false;
 const set=v=>{
  on=v;
  imgs.forEach((i,n)=>{if(v)i.src='demos/'+slug+(n?'-dark':'-light')+'.gif';else i.removeAttribute('src');i.hidden=!v});
  btn.querySelector('use').setAttribute('href',v?'#i-stop':'#i-play');
  btn.setAttribute('aria-label',(v?'Stop ':'Play ')+name+' demo');
 };
 set(false);
 frame.addEventListener('pointerenter',e=>{if(hoverPlay.matches&&e.pointerType!=='touch'&&!on){hovered=true;set(true)}});
 frame.addEventListener('pointerleave',()=>{if(hovered){hovered=false;set(false)}});
 btn.onclick=()=>{hovered=false;set(!on)};
 photo.onclick=()=>{if(!hovered)set(!on)};
});

/* ---------- GitHub calendar: last three months of contributions.json, weeks running downward ---------- */
fetch('contributions.json').then(r=>r.ok?r.json():Promise.reject(r.status)).then(({days:all})=>{
 const utc=d=>new Date(d+'T00:00:00Z'),iso=d=>d.toISOString().slice(0,10);
 const end=utc(all.at(-1).date),from=new Date(end);
 from.setUTCDate(1);from.setUTCMonth(from.getUTCMonth()-3);
 from.setUTCDate(Math.min(end.getUTCDate(),new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth()+1,0)).getUTCDate()));
 const days=all.filter(d=>d.date>iso(from)),total=days.reduce((n,d)=>n+d.count,0),lead=utc(days[0].date).getUTCDay();
 const row=i=>Math.floor((i+lead)/7),n=c=>c+(c===1?' contribution':' contributions');
 const fill=['var(--paper)','url(#h1)','url(#h2)','url(#h3)','var(--ink)'];
 const hatch=(id,size,w)=>`<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${size}" height="${size}" fill="var(--paper)"/><path d="M0 0v${size}" stroke="var(--ink)" stroke-width="${w}"/></pattern>`;
 let s=`<svg viewBox="0 0 100 ${row(days.length-1)*9+32}" role="img" aria-label="${n(total)} on GitHub in the last three months"><defs>${hatch('h1',4,1.4)}${hatch('h2',3,2.4)}${hatch('h3',2,2.8)}</defs><g fill="var(--ink)" font-family="var(--ui)" font-size="8">`;
 [...'SMTWTFS'].forEach((d,i)=>s+=`<text x="${33.5+i*9}" y="10" text-anchor="middle">${d}</text>`);
 let lastRow=-9;
 days.forEach((d,i)=>{if((i===0||d.date.endsWith('-01'))&&row(i)-lastRow>1){lastRow=row(i);s+=`<text x="0" y="${26+row(i)*9}">${utc(d.date).toLocaleDateString('en',{month:'short',timeZone:'UTC'})}</text>`}});
 s+='</g>';
 days.forEach((d,i)=>s+=`<rect x="${30+(i+lead)%7*9}" y="${20+row(i)*9}" width="7" height="7" rx=".5" fill="${fill[d.level]}" stroke="var(--ink)" ${d.level?'stroke-width=".5"':'stroke-width=".25" stroke-dasharray="1 2"'}><title>${d.date}: ${n(d.count)}</title></rect>`);
 $('#calendar').innerHTML=s+'</svg>';$('#cal-total').textContent=n(total);
 $('.contributions').hidden=false;measure();
}).catch(e=>console.warn('No contribution calendar:',e));
