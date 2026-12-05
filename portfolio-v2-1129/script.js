(()=>{
'use strict';
const $=(s)=>document.querySelector(s), $$=(s)=>[...document.querySelectorAll(s)];
const loader=$('#loader'), progress=$('#progress-number'), fill=$('#progress-fill');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const safeStorage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
// Theme control is now implemented in pull-cord.js.

const menu=$('#menu-panel'),toggle=$('#menu-toggle');let prevFocus=null;
function setMenu(open){if(open)prevFocus=document.activeElement;menu.classList.toggle('open',open);menu.setAttribute('aria-hidden',String(!open));toggle.setAttribute('aria-expanded',String(open));document.body.classList.toggle('nav-open',open);if(open)$('#menu-close').focus();else prevFocus?.focus()}
// Close the mobile navigation if the viewport switches to desktop.
const desktopNavQuery=window.matchMedia('(min-width:1081px)');
function syncNavigation(e){if(e.matches && menu.classList.contains('open'))setMenu(false)}
desktopNavQuery.addEventListener?.('change',syncNavigation);
toggle.addEventListener('click',()=>setMenu(true));$('#menu-close').addEventListener('click',()=>setMenu(false));$$('.menu-links a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open'))setMenu(false);if(e.key==='Tab'&&menu.classList.contains('open')){const focusable=$$('.menu-overlay a,.menu-overlay button');const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
if('IntersectionObserver' in window){const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}}),{threshold:.08,rootMargin:'0px 0px -30px 0px'});$$('.reveal').forEach(e=>obs.observe(e))}else $$('.reveal').forEach(e=>e.classList.add('visible'));
function intro(){
 if(reduce){loader.remove();return}
 const start=performance.now(),fullDuration=1050,finishDuration=280;
 let readyAt=Infinity;
 // The responsive picture selects the centre pose on desktop and the static portrait elsewhere.
 const heroImages=[$('.name-logo'),$('.hero-mobile-portrait img')];
 Promise.all(heroImages.map(img=>img.decode())).then(()=>{readyAt=performance.now()}).catch(()=>{});
 function tick(now){
  const elapsed=(now-start)/fullDuration;
  const readyProgress=(readyAt-start)/fullDuration;
  const finish=now>=readyAt?readyProgress+(1-readyProgress)*(now-readyAt)/finishDuration:0;
  const t=Math.min(1,Math.max(elapsed,finish));
  const ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const value=Math.round(ease*100);
  progress.textContent=String(value).padStart(3,'0');
  fill.style.width=value+'%';
  if(t<1)requestAnimationFrame(tick);
  else{loader.classList.add('finished');setTimeout(()=>loader.remove(),950)}
 }
 requestAnimationFrame(tick);
}
intro();
// Desktop cursor-following character. All 152 high-quality WebP frames cropped only in empty black side margins
// are decoded once and RETAINED, eliminating repeat network/decode stalls on
// fast sweeps. Mobile, touch and reduced-motion never request these assets.
const image=$('#character-frame'),hero=$('#home'),actor=$('#hero-character');
const portraitBox=$('.hero-mobile-portrait'),portrait=portraitBox.querySelector('img');
let lastPortrait='';
function rememberPortrait(){
 if(portrait.naturalWidth&&portrait.currentSrc&&!portrait.currentSrc.includes('/character/frame-')){
  lastPortrait=portrait.currentSrc;
  portraitBox.style.backgroundImage='';
 }
}
portrait.addEventListener('load',rememberPortrait);
rememberPortrait();
image.addEventListener('load',()=>{actor.style.backgroundImage=''});
const COUNT=152,CENTER=65,WIDTH=1024,HEIGHT=1080;
const path=i=>'assets/character/frame-'+String(i).padStart(3,'0')+'.webp';
const animationMode=matchMedia('(min-width:701px) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const canvas=document.createElement('canvas');
canvas.width=WIDTH;canvas.height=HEIGHT;canvas.id='character-canvas';
canvas.setAttribute('aria-hidden','true');
const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
actor.insertBefore(canvas,actor.querySelector('.char-bottom-fade'));
Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'contain',display:'block',visibility:'hidden'});
const decoded=new Array(COUNT),loading=new Set();
let target=CENTER,current=CENTER,shown=-1,rafId=null,last=0;
let nextQueue=[],busy=0,active=false,bulkQueued=false;
function paint(i){
 const im=decoded[i];if(!im)return false;
 ctx.drawImage(im,0,0,WIDTH,HEIGHT);
 canvas.style.visibility='visible';shown=i;return true;
}
function closestReady(index){
 // Only advance through available intermediate poses during a cold sweep.
 if(shown<0)return decoded[CENTER]?CENTER:-1;
 const next=clamp(index,shown-6,shown+6);
 for(let i=next;i!==shown;i-=Math.sign(next-shown)){
  if(decoded[i])return i;
 }
 return shown;
}
function pump(){
 if(!active)return;
 while(busy<4&&nextQueue.length){
  const index=nextQueue.shift();
  if(decoded[index]||loading.has(index))continue;
  busy++;loading.add(index);
  const img=new Image();img.decoding='async';img.src=path(index);
  img.decode().then(()=>{
   if(active){decoded[index]=img;
    if(shown<0&&index===CENTER)paint(CENTER);
   }
  }).catch(()=>{}).finally(()=>{loading.delete(index);busy--;if(active)pump()});
 }
}
function requestPriority(index){
 if(!active||decoded[index])return;
 // Move the requested index and nearby frames ahead of bulk preloading.
 const desired=[];
 for(let d=0;d<=8;d++){
  for(const i of d===0?[index]:[index-d,index+d]){
   if(i>=0&&i<COUNT&&!decoded[i]&&!loading.has(i))desired.push(i);
  }
 }
 const requested=new Set(desired);
 nextQueue=desired.concat(nextQueue.filter(i=>!requested.has(i)));
 pump();
}
function queueAll(){
 // Load centre first, then progressively all remaining frames. Assets are
 // never evicted during an interactive session.
 nextQueue=[CENTER];
 // Cover the motion range before filling in adjacent frames.
 for(let d=6;d<COUNT;d+=6){
  if(CENTER-d>=0)nextQueue.push(CENTER-d);
  if(CENTER+d<COUNT)nextQueue.push(CENTER+d);
 }
 for(let d=1;d<COUNT;d++){
  if(CENTER-d>=0)nextQueue.push(CENTER-d);
  if(CENTER+d<COUNT)nextQueue.push(CENTER+d);
 }
 pump();
}
function moveCharacter(e){
 if(!active||e.pointerType==='touch')return;
 const r=hero.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
 const x=clamp((e.clientX-r.left)/r.width,0,1);
 target=x<=.5?(COUNT-1)+(CENTER-(COUNT-1))*(2*x):CENTER*(2-2*x);
 if(!bulkQueued){bulkQueued=true;queueAll()}
}
hero.addEventListener('pointermove',moveCharacter,{passive:true});
hero.addEventListener('pointerleave',()=>{target=CENTER});
window.addEventListener('blur',()=>{target=CENTER});
document.addEventListener('visibilitychange',()=>{if(document.hidden)target=CENTER});
function animate(now){
 if(!active){rafId=null;return}
 const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
 // Responsive, critically damped first-order tracking; no seek wait.
 current+=(target-current)*(1-Math.exp(-dt*21));
 if(Math.abs(current-target)<.02)current=target;
 const desired=clamp(Math.round(current),0,COUNT-1);
 if(bulkQueued&&shown>=0){
  const next=clamp(desired,shown-6,shown+6);
  if(!decoded[next])requestPriority(next);
 }
 // Never blank the character; use the nearest already decoded pose.
 const candidate=closestReady(desired);
 if(candidate>=0&&candidate!==shown)paint(candidate);
 rafId=requestAnimationFrame(animate);
}
function syncCharacter(){
 if(!animationMode.matches){
  if(active&&image.naturalWidth){
   // Keep the already loaded centre pose behind the responsive image during source selection.
   portraitBox.style.background='url("'+image.src+'") center / contain no-repeat';
  }
  active=false;bulkQueued=false;
  if(rafId!==null)cancelAnimationFrame(rafId);
  rafId=null;canvas.style.visibility='hidden';
  nextQueue=[];for(let i=0;i<COUNT;i++)decoded[i]=null;
  target=current=CENTER;shown=-1;return;
 }
 if(active)return;
 active=true;target=current=CENTER;shown=-1;
 actor.style.setProperty('--actor-shift','0%');
 if(!image.naturalWidth&&lastPortrait)actor.style.background='url("'+lastPortrait+'") center / contain no-repeat';
 if(!image.hasAttribute('src'))image.src=path(CENTER);
 nextQueue=[CENTER];pump();last=performance.now();rafId=requestAnimationFrame(animate);
}
animationMode.addEventListener?.('change',syncCharacter);
syncCharacter();
})();
