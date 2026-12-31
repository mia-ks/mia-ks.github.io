/* Draws the two skies. field.js runs this in a worker, so the page never waits for a drawing.
   Both behave like a slow e-ink panel: the scene is drawn in grey, then turned into dots of pure ink. A dot that stops
   being ink fades over the next second or so, which is the ghost behind everything that moves. */
(()=>{
const TICK=1000/14;                      /* refreshes of the panel per second */
const GHOST=118,FADE=.885;               /* how much ink a ghost starts with, and how much of it survives each refresh */
const random=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const n=v=>v.toFixed(1);
const spark=(x,y,r)=>{const q=r*.13;return`M${n(x)} ${n(y-r)}Q${n(x+q)} ${n(y-q)} ${n(x+r)} ${n(y)}Q${n(x+q)} ${n(y+q)} ${n(x)} ${n(y+r)}Q${n(x-q)} ${n(y+q)} ${n(x-r)} ${n(y)}Q${n(x-q)} ${n(y-q)} ${n(x)} ${n(y-r)}Z`};
const dot=(x,y,r)=>`M${n(x-r)} ${n(y)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2*r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2*r).toFixed(2)} 0`;

/* blue noise: thresholds that turn grey into evenly scattered dots, without a visible pattern */
const NOISE=(()=>{
 const N=64,r=random(9);let a=Float32Array.from({length:N*N},r);
 for(let k=0;k<5;k++){
  const b=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let t=0;for(let j=-3;j<4;j++)for(let i=-3;i<4;i++)t+=a[(y+j&63)*N+(x+i&63)]*Math.exp(-(i*i+j*j)/3.4);b[y*N+x]=a[y*N+x]-t/10.4}
  [...b.keys()].sort((p,q)=>b[p]-b[q]).forEach((p,i)=>a[p]=i/(N*N));
 }
 return Uint8Array.from(a,v=>8+v*240);
})();
const FADED=Uint8Array.from({length:256},(_,v)=>Math.min(v,GHOST/FADE)*FADE);

/* ---------- drawing, in black on white ---------- */
const canvas=(w,h)=>self.document?Object.assign(document.createElement('canvas'),{width:w,height:h}):new OffscreenCanvas(w,h);
const sheet=(w,h,opaque)=>{const c=canvas(Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h))),g=c.getContext('2d');if(opaque){g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#000'}return g};
const place=(g,{image,box:[a,b,w,h]},x,y,s)=>{g.drawImage(image,x+a*s,y+b*s,w*s,h*s)};
const tone=(g,x0,y0,x1,y1,...stops)=>{const t=g.createLinearGradient(x0,y0,x1,y1);stops.forEach(([p,a,c=0])=>t.addColorStop(p,`rgba(${c},${c},${c},${a})`));return t};
/* the ground breaks up into dots, so a drawing ends in the paper instead of at an edge */
const dissolve=(g,w,h)=>{g.fillStyle=tone(g,0,h-64,0,h,[0,0,255],[.75,.85,255],[1,1,255]);g.fillRect(0,h-64,w,64)};

/* a plant is its path from root to tip; plants that sway together are drawn once and leaned over as one */
const stem=(x,y,len,lean)=>{const tx=x+Math.sin(lean)*len,ty=y-Math.cos(lean)*len;return{x,y,tx,ty,d:`M${n(x)} ${n(y)}Q${n(x)} ${n(y-len*.55)} ${n(tx)} ${n(ty)}`}};
const clump=(list,w,r,unit)=>{
 const x0=Math.min(...list.map(p=>Math.min(p.x,p.tx)))-14,x1=Math.max(...list.map(p=>Math.max(p.x,p.tx)))+14;
 const y0=Math.min(...list.map(p=>p.ty))-10,y1=Math.max(...list.map(p=>p.y))+2,rootY=list.reduce((t,p)=>t+p.y,0)/list.length;
 const {wheat,z}=list[0],d=new Path2D(list.map(p=>p.d).join('')),g=sheet((x1-x0)/unit,(y1-y0)/unit);
 g.scale(1/unit,1/unit);g.translate(-x0,-y0);g.lineCap='round';
 const ink=(path,width,color='#000')=>{g.strokeStyle=color;g.lineWidth=width;g.stroke(path)};
 if(wheat){const grain=new Path2D(list.map(p=>p.grain).join(''));ink(grain,7,'#fff');ink(d,1.4);ink(grain,2.8)}
 else ink(d,1.2+z*.5);
 /* the same gust reaches each clump a little later the further right it stands */
 return{img:g.canvas,x:x0,y:y0,w:g.canvas.width*unit,h:g.canvas.height*unit,rootY,z,late:(x0+x1)/2/w*.34+r()*.05,sway:-((wheat?6.5:10)+r()*2)};
};
const clumps=(map,w,r,unit)=>[...map.values()].map(l=>clump(l,w,r,unit)).sort((a,b)=>a.z-b.z);
const gust=p=>{p-=Math.floor(p);return p<.4?Math.sin(p/.4*Math.PI)**2:p<.8?.7*Math.sin((p-.4)/.4*Math.PI)**2:0};
function blow(g,plants,t){
 g.imageSmoothingEnabled=false;
 for(const p of plants){
  const u=t/10-p.late,a=(p.sway*gust(u)+1.5*Math.cos(u*2*Math.PI))*Math.PI/180;
  g.save();g.translate(0,p.rootY);g.transform(1,0,Math.tan(a),1,0,0);g.drawImage(p.img,p.x,p.y-p.rootY,p.w,p.h);g.restore();
 }
 g.imageSmoothingEnabled=true;
}

/* no stars behind the words */
const clear=(x,y,g)=>x>g.l&&x<g.r&&y>g.t&&y<g.b;
function hillside({w,h,unit,gap,art:{car}}){
 const s=Math.max(.8,Math.min(1.45,h/620,w/620)),r=random(612),carX=w*(w<640?.6:.66);
 const hill=x=>{const u=(x-carX)/Math.max(w,700);return h*.7+u*u*h*.42+Math.sin(x*.011)*3*s};
 const carY=hill(carX)+5*s;

 /* stars, half of which only come out at night */
 const stars=['',''];
 for(let i=0;i<w*h/5200;i++){
  const big=i%9===0,x=r()*w,y=r()*h*.78,size=big?3.5+r()**2*9:.8+r()*.8;
  if(clear(x,y,gap))continue;
  if(y<hill(x)-size-24*s)stars[i%2]+=big?spark(x,y,size):dot(x,y,size);
 }
 const map=new Map(),add=(key,p)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(p)};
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
 let ridge=`M0 ${n(h)}`;for(let x=0;x<=w+8;x+=8)ridge+=`L${x} ${n(hill(x))}`;
 ridge=new Path2D(ridge+`V${n(h)}Z`);
 return{s,low:h*.38,rest:w<640?[.3,.45]:[.62,.16],sky:stars.map(d=>new Path2D(d)),plants:clumps(map,w,r,unit),
  land(g){
   g.fillStyle='#fff';g.fill(ridge);
   g.fillStyle=tone(g,0,h*.68,0,h,[0,.3],[.35,.13],[1,.05]);g.fill(ridge);
   g.lineWidth=1.4;g.lineCap='round';g.stroke(new Path2D(fringe));
   place(g,car,carX,carY,s);
   /* moonlight on the roof */
   g.globalCompositeOperation='source-atop';g.fillStyle=tone(g,0,carY-44*s,0,carY-8*s,[0,.42,255],[1,.05,255]);g.fillRect(carX-50*s,carY-46*s,100*s,42*s);g.globalCompositeOperation='source-over';
  }};
}

/* ---------- down under ---------- */
/* the Southern Cross and its two Pointers, in degrees from the middle of the cross */
const CROSS=[[.41,3.1,10],[-2.2,-.31,9],[-.16,-2.89,8.5],[1.95,-1.25,6.5],[1.03,.4,3.5],[-15.8,.83,11],[-11.6,.37,9]];
function outback({w,h,unit,gap,art:{roo,gum,pump,wheel}}){
 const s=Math.max(.85,Math.min(1.2,w/900)),r=random(61),ground=x=>h*.74+Math.sin(x*.006+1)*5+Math.sin(x*.017)*2.5;
 const cx=w*(w<640?.66:.72),cy=h*.3,k=Math.min(17,w/27),stars=['',''];
 const cross=CROSS.map(([x,y,size])=>[cx+(x*.96-y*.28)*k,cy+(y*.96+x*.28)*k*.9,size*Math.max(.8,s*.9)]);
 for(let i=0;i<w*h/4200;i++){
  const big=i%14===0,x=r()*w,y=r()*h*.72,size=big?3.5+r()*3:.8+r()*.8;
  if(clear(x,y,gap))continue;
  if(cross.some(c=>Math.hypot(c[0]-x,c[1]-y)<(big?46:20)))continue;
  stars[i%2]+=big?spark(x,y,size):dot(x,y,size);
 }
 const map=new Map();
 let line=`M0 ${n(ground(0))}`;for(let x=0;x<=w+8;x+=8)line+=`L${x} ${n(ground(x))}`;
 const soil=new Path2D(line+`V${n(h)}H0Z`);line=new Path2D(line);
 /* spinifex: round tufts of fine blades */
 const columns=Math.max(3,Math.round(w/300));
 for(let i=0,total=w/13;i<total;i++){
  const x=((i*.7548776662+r()*.04)%1)*(w+20)-10,d=(i*.5698402910+r()*.06)%1,y=ground(x)+2+(h-34-ground(x))*d**1.3,size=(5+15*d)*(.7+r()*.6)*s,key=Math.floor(d*3)+'.'+Math.floor((x+10)/(w+21)*columns);
  if(!map.has(key))map.set(key,[]);
  for(let b=0;b<9;b++)map.get(key).push({...stem(x+(b-4)*size*.07,y,size*(.7+r()*.4),(b-4)*.24+(r()-.5)*.2),z:d});
 }
 const gumX=w*(w<640?.2:.17),pumpX=w*(w<640?.8:.6),run=ground(w*.4)+10,lap=Math.max(9,w/95);
 stars[0]+=cross.map(c=>spark(...c)).join('');
 return{s,low:h*.2,rest:[.3,.3],sky:stars.map(d=>new Path2D(d)),plants:clumps(map,w,r,unit),
  land(g){
   g.fillStyle='#fff';g.fill(soil);
   g.fillStyle=tone(g,0,h*.72,0,h,[0,.34],[.4,.12],[1,.05]);g.fill(soil);
   g.lineWidth=1.6;g.stroke(line);
   place(g,gum,gumX,ground(gumX)+2,1.05*s);place(g,pump,pumpX,ground(pumpX)+2,s);
   g.globalCompositeOperation='source-atop';g.fillStyle=tone(g,0,ground(gumX)-134*s,0,ground(gumX)-50*s,[0,.45,255],[1,0,255]);g.fillRect(gumX-80*s,0,160*s,ground(gumX)-40*s);g.globalCompositeOperation='source-over';
  },
  move(g,t){
   g.save();g.translate(pumpX,ground(pumpX)+2-104*s);g.rotate(t*.9);place(g,wheel,0,0,s);g.restore();
   const hop=t/.75%1,up=Math.sin(Math.min(1,hop/.9)*Math.PI);
   g.save();g.translate(-90+(t/lap+.3)%1*(w+180),run-up*30);g.rotate((5-up*12)*Math.PI/180);place(g,roo,0,0,.8*s);g.restore();
  }};
}

/* ---------- a panel with a sky on it ---------- */
function panel(face,draw,art){
const out=face.getContext('2d'),grey=canvas(1,1).getContext('2d',{willReadFrequently:true});
let w=0,h=0,unit=1,W=0,H=0,made=null,skies,land,ghost,image,dots,timer=0,nextStar=0,clock=0,busyUntil=0,meteors=[];
let still=false,night=false,visible=false,ink=0;
function build(size){
 ({w,h,unit,W,H,still}=size);
 for(const g of[out,grey]){g.canvas.width=W;g.canvas.height=H}
 grey.imageSmoothingQuality='high';
 made=draw({...size,art});
 const paint=(opaque,f)=>{const g=sheet(W,H,opaque);g.imageSmoothingQuality='high';g.scale(1/unit,1/unit);f(g);return g.canvas};
 skies=[0,1].map(late=>paint(true,g=>{g.fill(made.sky[0]);if(late)g.fill(made.sky[1])}));
 land=paint(false,g=>made.land(g));
 ghost=new Uint8Array(W*H);image=out.createImageData(W,H);dots=new Uint32Array(image.data.buffer);
 meteors=still?[meteor(w*made.rest[0],h*made.rest[1])]:[];
 refresh(true);
}
/* one refresh of the panel: new ink lands at once, old ink lingers and thins out into dots */
function refresh(all,dt=0){
 if(meteors.length)busyUntil=clock+2.2;
 /* nothing moves in an empty sky, so that part is left alone */
 const top=all||clock<busyUntil?0:Math.floor(made.low/unit),g=grey;
 g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(0,top,W,H);g.clip();
 g.drawImage(skies[+night],0,top,W,H-top,0,top,W,H-top);
 g.scale(1/unit,1/unit);meteors=meteors.filter(m=>fly(g,m,dt));
 g.setTransform(1,0,0,1,0,0);g.drawImage(land,0,top,W,H-top,0,top,W,H-top);
 g.scale(1/unit,1/unit);made.move?.(g,clock);blow(g,made.plants,clock);dissolve(g,w,h);
 g.restore();
 const px=g.getImageData(0,top,W,H-top).data;
 for(let y=top,i=top*W,j=0;y<H;y++)for(let x=0,row=(y&63)<<6;x<W;x++,i++,j+=4){
  const v=255-px[j],f=FADED[ghost[i]],d=v>f?v:f;
  ghost[i]=d;dots[i]=d>NOISE[row|x&63]?ink:0;
 }
 out.putImageData(image,0,0,0,top,W,H-top);
}
function meteor(x,y,delay=0){
 const left=Math.random()<.3,angle=still?.4:.3+Math.random()*.3;
 x??=w*(left?.45+Math.random()*.5:Math.random()*.6);y??=h*(.04+Math.random()*.28);
 return{x,y,dx:Math.cos(angle)*(left?-1:1),dy:Math.sin(angle),go:(280+Math.random()*280)*made.s,time:1+Math.random()*.4,age:-delay,at:0};
}
/* only the head of a shooting star is drawn: its tail is the ghost it leaves */
function fly(g,m,dt){
 if((m.age+=dt)<0)return true;
 const p=still?1:Math.min(1,m.age/m.time),to=m.go*(still?.4:1-(1-p)**2),from=still?0:Math.max(0,m.at-14*made.s),X=q=>m.x+m.dx*q,Y=q=>m.y+m.dy*q;
 g.lineCap='round';g.lineWidth=5*(1-p*.7)*Math.min(1.2,made.s);
 g.strokeStyle=still?tone(g,X(0),Y(0),X(to),Y(to),[0,0],[1,.8]):'#000';
 g.beginPath();g.moveTo(X(from),Y(from));g.lineTo(X(to),Y(to));g.stroke();
 g.fillStyle='#000';g.fill(new Path2D(spark(X(to),Y(to),(still?10:7*(1-p*.5))*made.s)));
 m.at=to;return still||p<1;
}
function tick(){
 clearTimeout(timer);
 if(!visible||still||!made)return;
 timer=setTimeout(tick,TICK);
 clock+=TICK/1000;
 if(clock>nextStar){
  nextStar=clock+1.6+Math.random()*3.2;
  if(Math.random()<.12)for(let i=0;i<7;i++)meteors.push(meteor(undefined,undefined,i*.22));else meteors.push(meteor());
 }
 refresh(false,TICK/1000);
}
return{
 size(s){build(s);tick()},
 show(v){visible=v;tick()},
 star([x,y]){if(made&&!still)meteors.push(meteor(x,y))},
 night(v){night=v;if(made)refresh(true)},
 ink(v){ink=v;if(made){for(let i=0;i<dots.length;i++)if(dots[i])dots[i]=v;out.putImageData(image,0,0)}},
 wipe(){if(made){ghost.fill(0);refresh(true)}}
};
}
const panels={};
self.sky=({name,face,art,...calls})=>{
 if(face)panels[name]=panel(face,{hillside,outback}[name],art);
 for(const k in calls)panels[name][k](calls[k]);
};
if(!self.document)onmessage=e=>self.sky(e.data);
})();
