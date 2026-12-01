(() => {
  'use strict';
  // Kept intentionally separate from the WebGL hero animation.
  // No mobile listeners or work. Reduced-motion users retain the plain email button.
  const desktop = window.matchMedia('(min-width:1081px) and (pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference)');
  if (!desktop.matches) return;
  const footer = document.getElementById('contact');
  const button = footer?.querySelector('.footer-top > .pill-primary[href^="mailto:"]');
  if (!footer || !button) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'footer-silk-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) { canvas.remove(); return; }

  let visible = false, raf = 0, lastTime = 0;
  let x = -1000, y = -1000, intensity = 0, tipX = -1000, tipY = -1000;
  let vw = 0, vh = 0, dpr = 1;
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const distance = (ax, ay, bx, by) => Math.hypot(ax-bx, ay-by);

  function resize() {
    vw = innerWidth; vh = innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function clear() { ctx.clearRect(0, 0, vw, vh); }
  function cancel() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; intensity = 0; lastTime = 0;
    clear();
  }

  function draw(now) {
    raf = 0;
    if (!visible || !desktop.matches || document.hidden) { cancel(); return; }
    const dt = Math.min((now - (lastTime || now))/1000, .05);
    lastTime = now;
    const rect = button.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > vh || rect.width === 0) { cancel(); return; }
    const closestX = clamp(x, rect.left, rect.right);
    const closestY = clamp(y, rect.top, rect.bottom);
    const dist = distance(x, y, closestX, closestY);
    const desired = dist < 355 ? clamp((355-dist)/240, 0, 1) : 0;
    const blend = 1-Math.exp(-dt*(desired > intensity ? 8 : 5));
    intensity = lerp(intensity, desired, blend);
    tipX = lerp(tipX, x, 1-Math.exp(-dt*13));
    tipY = lerp(tipY, y, 1-Math.exp(-dt*13));

    clear();
    if (intensity > .009) {
      const leftOfButton = tipX < rect.left + rect.width/2;
      const edgeX = leftOfButton ? rect.left + 10 : rect.right - 10;
      const edgeY = clamp(tipY, rect.top+12, rect.bottom-12);
      const dx = tipX-edgeX, dy = tipY-edgeY;
      const length = Math.hypot(dx,dy);
      const fade = intensity * clamp((440-length)/120, 0, 1);
      if (length > 18 && fade > .005) {
        const nx = -dy/length, ny = dx/length;
        const t = now*.001;
        for (let k = 0; k < 3; k++) {
          const offset = (k-1)*8;
          const sway = Math.sin(t*2.6+k*2.2)*Math.min(13,length*.055)*fade;
          const sx = edgeX + nx*offset;
          const sy = edgeY + ny*offset;
          const ex = tipX + nx*((k-1)*2.5);
          const ey = tipY + ny*((k-1)*2.5);
          const cp1x = lerp(sx,ex,.32) + nx*(sway+offset*.5);
          const cp1y = lerp(sy,ey,.32) + ny*(sway+offset*.5);
          const cp2x = lerp(sx,ex,.69) + nx*(sway*.5);
          const cp2y = lerp(sy,ey,.69) + ny*(sway*.5);
          const gradient = ctx.createLinearGradient(sx,sy,ex,ey);
          const a = fade*(k===1 ? .88 : .50);
          gradient.addColorStop(0,'rgba(255,255,255,'+a.toFixed(3)+')');
          gradient.addColorStop(.55,'rgba(226,212,216,'+(a*.85).toFixed(3)+')');
          gradient.addColorStop(1,'rgba(255,255,255,'+(a*.12).toFixed(3)+')');
          ctx.beginPath();
          ctx.moveTo(sx,sy);
          ctx.bezierCurveTo(cp1x,cp1y,cp2x,cp2y,ex,ey);
          ctx.strokeStyle = gradient;
          ctx.lineWidth = k===1 ? 1.3 : .8;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(tipX,tipY,Math.max(.6,1.4*fade),0,Math.PI*2);
        ctx.fillStyle='rgba(255,255,255,'+(fade*.75).toFixed(3)+')';
        ctx.fill();
      }
    }
    // Stop all animation once the strands finish retracting.
    if (intensity > .01 || desired > 0) raf = requestAnimationFrame(draw);
    else { intensity = 0; clear(); lastTime = 0; }
  }
  function tick() { if (visible && !raf && !document.hidden) raf = requestAnimationFrame(draw); }
  function pointer(event) {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    x = event.clientX; y = event.clientY;
    if (!visible) return;
    const r = button.getBoundingClientRect();
    if (distance(x,y,clamp(x,r.left,r.right),clamp(y,r.top,r.bottom)) <= 380 || intensity > .01) tick();
  }
  const observer = new IntersectionObserver(entries => {
    visible = Boolean(entries[0]?.isIntersecting);
    if (visible) { resize(); tick(); }
    else cancel();
  }, { threshold: 0 });
  observer.observe(footer);
  resize();
  window.addEventListener('pointermove',pointer,{passive:true});
  window.addEventListener('resize',()=>{resize();tick();},{passive:true});
  window.addEventListener('scroll',()=>{if(visible && intensity > 0) tick();},{passive:true});
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  window.addEventListener('pagehide',()=>{cancel();observer.disconnect();canvas.remove();},{once:true});
})();
