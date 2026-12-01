(()=>{const root=document.documentElement,rope=document.querySelector('#pull-rope'),handle=document.querySelector('#pull-handle'),status=document.querySelector('#pull-status');const N=20,L=7,threshold=38;let pts=[],drag=null,armed=false,last=0,acc=0,mouse=null,hoverAge=0,wasNear=false,scrollYPrev=window.scrollY,scrollTime=performance.now(),scrollTarget=0,scrollVelocity=0,scrollKick=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)');const anchor=()=>({x:innerWidth-(innerWidth<=1080?(innerWidth<=600?Math.min(160,innerWidth*.43):210):Math.max(54,innerWidth*.05+24)),y:0});function reset(){const a=anchor();pts=Array.from({length:N+1},(_,i)=>({x:a.x,y:i*L,px:a.x,py:i*L}));}function theme(t){
  const isLight=t==='light';document.body.classList.toggle('light',isLight);
  handle.setAttribute('aria-pressed',String(isLight));
  handle.setAttribute('aria-label',isLight?'Switch to dark appearance':'Switch to light appearance');
  status.textContent=(isLight?'Light':'Dark')+' mode';
  const mobileToggle=document.getElementById('mobile-theme-toggle');
  if(mobileToggle){
    mobileToggle.setAttribute('aria-pressed',String(isLight));
    mobileToggle.setAttribute('aria-label',isLight?'Switch to dark appearance':'Switch to light appearance');
    mobileToggle.title=isLight?'Switch to dark appearance':'Switch to light appearance';
    const glyph=mobileToggle.querySelector('.mobile-theme-glyph');
    if(glyph)glyph.textContent=isLight?'☾':'☀';
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',isLight?'#f6f4f1':'#09090b');
  try{localStorage.setItem('portfolio-theme',t)}catch{}
  updateContrast();
}
function toggle(){theme(document.body.classList.contains('light')?'dark':'light')}
const mobileToggle=document.getElementById('mobile-theme-toggle');
mobileToggle?.addEventListener('click',toggle);
function updateContrast(){
  const hero=document.querySelector('#home');
  const aboveDarkHero=hero&&hero.getBoundingClientRect().bottom>170;
  document.querySelector('#pull-cord').classList.toggle('is-on-light',document.body.classList.contains('light')&&!aboveDarkHero);
}
let saved;try{saved=localStorage.getItem('portfolio-theme')}catch{}
theme(saved==='light'?'light':'dark');
addEventListener('scroll',updateContrast,{passive:true});
reset();addEventListener('resize',()=>{drag=null;reset()});addEventListener("scroll",()=>{const now=performance.now(),y=window.scrollY,dy=y-scrollYPrev;scrollTarget=Math.max(-2,Math.min(2,dy/Math.max(8,now-scrollTime)));scrollYPrev=y;scrollTime=now;},{passive:true});function step(){const a=anchor();if(performance.now()-scrollTime>45)scrollTarget=0;const old=scrollVelocity;scrollVelocity+=(scrollTarget-scrollVelocity)*.16;scrollKick=scrollKick*.88+(scrollVelocity-old)*.35;let nearest=-1,dist=32;if(mouse&&!drag&&!reduced.matches){for(let i=2;i<=N;i++){const p=pts[i],d=Math.hypot(p.x-mouse.x,p.y-mouse.y);if(d<dist){dist=d;nearest=i}}}if(nearest>=0){hoverAge+=1/120;if(!wasNear){const p=pts[nearest];p.px-=Math.abs(mouse.vx)>0.3?Math.max(-7,Math.min(7,mouse.vx)):3;}wasNear=true;}else{hoverAge=0;wasNear=false;}for(let i=1;i<=N;i++){const p=pts[i],vx=(p.x-p.px)*.985,vy=(p.y-p.py)*.985;p.px=p.x;p.py=p.y;p.x+=vx;p.y+=vy+.24;if(!drag&&!reduced.matches){const w=i/N;p.x+=w*w*(scrollKick*.12+scrollVelocity*.008);p.y-=w*scrollKick*.045;}if(nearest>=0){const weight=Math.exp(-Math.pow((i-nearest)/4,2));p.x+=weight*(Math.sin(hoverAge*22)*.22+Math.max(-.6,Math.min(.6,mouse.vx*.025)))*(1-dist/40)}}const len=drag?L+Math.min(3.5,Math.max(0,Math.hypot(drag.x-a.x,drag.y)-N*L)/N):L;for(let k=0;k<18;k++){pts[0].x=a.x;pts[0].y=a.y;if(drag){pts[N].x=drag.x;pts[N].y=drag.y}for(let i=0;i<N;i++){const p=pts[i],q=pts[i+1],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||.001,e=(d-len)/d;const w1=i===0?0:1,w2=i===N-1&&drag?0:1,s=w1+w2||1;p.x+=dx*e*w1/s;p.y+=dy*e*w1/s;q.x-=dx*e*w2/s;q.y-=dy*e*w2/s}}}function render(){let d=`M ${pts[0].x} ${pts[0].y}`;for(let i=1;i<N;i++){const p=pts[i],q=pts[i+1];d+=` Q ${p.x} ${p.y} ${(p.x+q.x)/2} ${(p.y+q.y)/2}`}const p=pts[N];d+=` L ${p.x} ${p.y}`;rope.setAttribute('d',d);handle.setAttribute('transform',`translate(${p.x} ${p.y})`)}function frame(t){acc+=Math.min(50,t-(last||t));last=t;while(acc>=1000/120){if(!reduced.matches||drag)step();else reset();acc-=1000/120}render();requestAnimationFrame(frame)}requestAnimationFrame(frame);addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;mouse={x:e.clientX,y:e.clientY,vx:mouse?e.clientX-mouse.x:0}});addEventListener('pointerout',e=>{if(!e.relatedTarget)mouse=null});addEventListener('blur',()=>{mouse=null});handle.addEventListener('pointerdown',e=>{if(drag)return;e.preventDefault();handle.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId,startY:e.clientY};armed=false});handle.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const a=anchor(),dx=e.clientX-a.x,dy=Math.max(15,e.clientY),scale=Math.min(1,(N*L+65)/(Math.hypot(dx,dy)||1));drag.x=a.x+dx*scale;drag.y=dy*scale;if(e.clientY-drag.startY>=threshold)armed=true});function release(e){if(!drag||drag.id!==e.pointerId)return;if(armed&&e.type==='pointerup')toggle();drag=null;armed=false}handle.addEventListener('pointerup',release);handle.addEventListener('pointercancel',release);handle.addEventListener('lostpointercapture',release);handle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)toggle()}})})();
