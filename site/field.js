/* Two skies. At the top, wheat on a hill, a parked car and shooting stars. At the bottom, the outback, hanging upside down.
   Click either sky for a star of your own.
   This file knows the page: sizes, colors, clicks. The drawing happens in sky.js. */
(()=>{
const title=document.querySelector('.hero h1'),root=document.documentElement;
const still=matchMedia('(prefers-reduced-motion: reduce)');

/* a worker where the browser can draw in one, otherwise right here */
let worker=null,send,ready;
try{
 if(HTMLCanvasElement.prototype.transferControlToOffscreen)worker=new Worker('sky.js');
}catch{}
if(worker)send=(m,give=[])=>worker.postMessage(m,give);
else{
 ready=new Promise(done=>{const s=document.createElement('script');s.src='sky.js';s.onload=done;document.head.append(s)});
 send=m=>self.sky(m);
}

/* ---------- the drawings that aren't plants ---------- */
const picture=async(box,body,ink='#000')=>{
 const [,,w,h]=box=box.split(' ').map(Number),i=new Image();
 i.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${w*4}" height="${h*4}" fill="${ink}">${body.replaceAll('var(--ink)',ink).replaceAll('var(--paper)','#fff')}</svg>`);
 await i.decode();
 const c=document.createElement('canvas');c.width=w*4;c.height=h*4;c.getContext('2d').drawImage(i,0,0,w*4,h*4);
 return{box,image:await createImageBitmap(c)};
};
const CAR='<g stroke-linejoin="round" stroke-linecap="round"><path id="car" d="M-46-7L-47-16C-46-21-40-23-26-26L-12-39C-9-41-6-42 0-42L27-41.5C34-41 38-35 42-26L46-22L47-7Z" fill="var(--ink)" stroke="var(--paper)" stroke-width="5" paint-order="stroke"/>'
 +'<path d="M-20-26L-9-37H4V-26ZM8-26V-37H26C30-36 33-31 35-26ZM-46-20h6v4h-6ZM42-20h4v5h-4Z" fill="var(--paper)"/><path d="M-38-14H41M6-24V-9" stroke="var(--paper)" stroke-width="1.3" fill="none"/>'
 +[-28,29].map(x=>`<g transform="translate(${x} -6)"><circle r="10.5" fill="var(--paper)"/><circle r="8.5" fill="var(--ink)"/><circle r="4" fill="var(--paper)"/><circle r="1.5" fill="var(--ink)"/></g>`).join('')+'</g>';
const ROO='<path d="M20-50C10-50-2-44-10-34C-16-26-22-20-34-14C-42-10-50-9-60-13C-54-4-41-2-30-6C-22-9-16-11-10-10C-2-8 8-14 14-24C18-31 22-36 26-41Z"/><path d="M18-49C21-56 24-61 29-62L40-56.5C42-55 41-52 38-51.5L31-50C29-46 27-42 24-39ZM26-60L22-73C27-72 30-68 31-62ZM30-61L31-74C35-71 36-66 35-59Z"/><ellipse cx="0" cy="-20" rx="13" ry="9" transform="rotate(28 0 -20)"/><path d="M8-14L-6-5L13-1.5M22-38L28-30L33-32" fill="none" stroke="var(--ink)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>';
const GUM='<g fill="none" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round"><path d="M0 4C3-20-5-34 1-58" stroke-width="7"/><path d="M0-50C-4-68-20-72-30-88M-1-56C6-74 4-88 12-108M2-46C14-58 26-62 40-78" stroke-width="4"/></g>'
 +[[-34,-92,24,11],[-14,-104,20,10],[12,-116,26,12],[34,-102,18,9],[46,-82,22,10],[-50,-80,13,7]].map(([x,y,a,b])=>`<path d="M${x-a} ${y+b*.5}q${a*.05}-${b} ${a*.5}-${b}q${a*.25}-${b*.9} ${a*.7}-${b*.3}q${a*.6}-${b*.2} ${a*.65} ${b*.8}q${a*.2} ${b*.8}-${a*.5} ${b*.7}q-${a*.5} ${b*.5}-${a} 0q-${a*.4} ${b*.2}-${a*.35}-${b*.2}Z" stroke="var(--paper)" stroke-width="1.5"/>`).join('');
const PUMP='<g fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round"><path d="M-17 3L-3-104H3L17 3M-14-20H14M-11-46H11M-8-72H8M-14-20L11-46L-8-72M14-20L-11-46L8-72M0-104H34"/><path d="M30-112L52-117V-97L30-102Z" fill="var(--ink)"/></g><g fill="var(--ink)"><path d="M28 2V-21H62V2ZM28-24L45-31L62-24Z"/></g>';
const WHEEL=`<g stroke="var(--ink)" fill="none"><circle r="26" stroke-width="1.2"/><circle r="14" stroke-width="1.2"/></g>${Array.from({length:14},(_,i)=>`<path transform="rotate(${i*360/14})" d="M-1-6L-4.5-26H3.5L1-6Z"/>`).join('')}<circle r="4"/>`;

function scene(field,name,words,art,flipped){
const face=document.createElement('canvas');field.append(face);
let w=0,h=0,visible=false,started=false;
const say=calls=>{if(started)send({name,...calls})};
function size(){
 w=field.clientWidth;h=field.clientHeight;
 if(!w)return;
 /* a dot is one css pixel, rounded to whole device pixels so the dots stay even at any zoom */
 const dpr=devicePixelRatio||1,unit=Math.max(1,Math.round(dpr))/dpr,W=Math.ceil(w/unit),H=Math.ceil(h/unit);
 face.style.width=W*unit+'px';face.style.height=H*unit+'px';
 const a=field.getBoundingClientRect(),b=words.getBoundingClientRect(),pad=13;
 const gap=flipped?{l:a.right-b.right-pad,r:a.right-b.left+pad,t:0,b:a.bottom-b.top+pad}:{l:b.left-a.left-pad,r:b.right-a.left+pad,t:b.top-a.top-pad,b:b.bottom-a.top+pad};
 say({size:{w,h,unit,W,H,gap,still:still.matches}});
}
const color=()=>{const c=getComputedStyle(root).getPropertyValue('--ink').trim(),[r,g,b]=c[0]==='#'?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):c.match(/[\d.]+/g).map(Number);return(255<<24|b<<16|g<<8|r)>>>0};
const night=()=>root.dataset.theme==='dark';
/* the theme crossfades, so the ink follows it for a moment */
let last=0,until=0,frame=0;
function follow(){
 const ink=color();if(ink!==last)say({ink:last=ink});
 frame=performance.now()<until?requestAnimationFrame(follow):0;
}
const show=()=>say({show:visible&&!document.hidden});
field.addEventListener('click',e=>{const b=field.getBoundingClientRect();say({star:flipped?[b.right-e.clientX,b.bottom-e.clientY]:[e.clientX-b.left,e.clientY-b.top]})});
new ResizeObserver(()=>{if(field.clientWidth!==w||field.clientHeight!==h)size()}).observe(field);
new MutationObserver(()=>{
 /* a page flash wipes the ghosts, like on a real panel */
 say({night:night(),...('neg' in root.dataset?{}:{wipe:true})});
 until=performance.now()+300;if(!frame)follow();
}).observe(root,{attributeFilter:['data-theme','data-neg']});
still.addEventListener('change',size);
document.addEventListener('visibilitychange',show);
/* everything pauses once the field is scrolled away */
new IntersectionObserver(([e])=>{visible=e.isIntersecting;show()}).observe(field);
Promise.all([Promise.all(Object.entries(art).map(async([k,v])=>[k,await picture(...v)])),document.fonts?.ready,ready]).then(([pictures])=>{
 const canvas=worker?face.transferControlToOffscreen():face;
 send({name,face:canvas,art:Object.fromEntries(pictures)},[...(worker?[canvas]:[]),...pictures.map(([,p])=>p.image)]);
 started=true;say({night:night(),ink:last=color()});size();show();
});
}
scene(document.querySelector('#field'),'hillside',title,{car:['-54 -50 108 60',CAR]});
scene(document.querySelector('#under'),'outback',document.querySelector('footer p'),{roo:['-62 -76 106 78',ROO,'#101010'],gum:['-72 -134 144 142',GUM],pump:['-20 -120 86 126',PUMP,'#202020'],wheel:['-30 -30 60 60',WHEEL]},true);
/* the header's name steps aside while the big one is on screen */
new IntersectionObserver(([e])=>root.classList.toggle('named',e.isIntersecting),{rootMargin:'-60px 0px 0px'}).observe(title);
})();
