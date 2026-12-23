/* Nicholas Ong — desktop widgets. Each is { id, name, about, html, start(el) }.
   They read live state from scene.js (sun, weather) and apps.js (music). */
(() => {
"use strict";
const OS = window.OS, { $, $$, clamp, esc, reduce, load, save } = OS, TAU = Math.PI*2;
const canvas = (el, w, h) => { const c = $("canvas",el), d = Math.min(devicePixelRatio||1,2); c.width = w*d; c.height = h*d; const g = c.getContext("2d"); g.scale(d,d); return g; };
/* widgets scrolled out of the phone's row don't animate */
const offscreen = new WeakSet(), seenNow = el => !offscreen.has(el);
const io = window.IntersectionObserver && new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? offscreen.delete(e.target) : offscreen.add(e.target)));
const deskVisible = () => !document.hidden && !OS.covered && !document.body.classList.contains("exposed");
const nycTime = t => new Date(t).toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});

const WIDGETS = OS.WIDGETS = [
{ id:"solar", name:"Solar", about:"The sun over New York. Drag it.", html:`<canvas></canvas><div class="w-top"><b>Solar</b><span id="sunT"></span></div><div class="w-bot"><b class="tnum" id="sunW"></b><small id="sunS"></small></div>`,
  start(el){
    const W = 158, H = 158, g = canvas(el,W,H), base = 96, R = 60; let hit = [79,40], dragging = false;
    const xy = (ha,alt) => [W/2 + ha/180*(W/2-6), base - alt/90*78];
    const draw = () => {
      const t = OS.now(), s = OS.sun(new Date(t)), up = s.alt > 0; g.clearRect(0,0,W,H);
      const sky = g.createLinearGradient(0,0,0,H), day = clamp((s.alt+8)/24,0,1), m = (a,b) => a.map((v,i) => v+(b[i]-v)*day|0).join();
      sky.addColorStop(0,`rgb(${m([13,17,48],[28,108,206])})`); sky.addColorStop(.62,`rgb(${m([44,38,86],[118,186,238])})`); sky.addColorStop(.63,`rgb(${m([10,12,28],[22,62,110])})`); sky.addColorStop(1,`rgb(${m([10,12,28],[18,48,90])})`);
      g.fillStyle = sky; g.fillRect(0,0,W,H);
      /* today's path, from the real declination */
      g.beginPath(); for (let ha=-180;ha<=180;ha+=6){ const r = Math.PI/180, lat = 40.7128*r, d = s.dec*r, a = Math.asin(Math.sin(lat)*Math.sin(d)+Math.cos(lat)*Math.cos(d)*Math.cos(ha*r))/r, [x,y] = xy(ha,a); ha === -180 ? g.moveTo(x,y) : g.lineTo(x,y); }
      g.lineWidth = 2; [[0,base,.42],[base,H-base,.1]].forEach(([y,h,a]) => { g.save(); const p = new Path2D(); p.rect(0,y,W,h); g.clip(p); g.strokeStyle = `rgba(255,255,255,${a})`; g.stroke(); g.restore(); }); g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0,base,W,1);
      hit = xy(s.ha,s.alt); const [x,y] = hit, q = g.createRadialGradient(x,y,0,x,y,26); q.addColorStop(0,up ? "rgba(255,226,130,.95)" : "rgba(190,200,240,.4)"); q.addColorStop(1,"rgba(255,210,110,0)"); g.fillStyle = q; g.fillRect(x-26,y-26,52,52);
      g.beginPath(); g.arc(x,y,7.5,0,TAU); g.fillStyle = up ? "#fff6d2" : "#8d97c4"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke();
      $("#sunT").textContent = nycTime(t); $("#sunW").textContent = `${Math.round(OS.irradiance(s.alt))} W/m²`;
      const noon = t - s.ha/15*36e5, half = OS.horizonHA(s.dec)/15*36e5, next = t < noon-half ? ["Sunrise",noon-half] : t < noon+half ? ["Sunset",noon+half] : ["Sunrise",noon-half+864e5]; $("#sunS").textContent = `${next[0]} ${nycTime(next[1])}`;
    };
    const scrub = e => { const r = el.getBoundingClientRect(), now = Date.now(), ha0 = OS.sun(new Date(now)).ha; const ha = clamp((e.clientX-r.left-W/2)/(W/2-6)*180,-179,179); OS.scrubTo(now + (ha-ha0)/15*36e5); };
    /* scrub the whole city through the day; let go and it eases back to now */
    $("canvas",el).addEventListener("pointerdown", e => { const r = el.getBoundingClientRect(); if (e.button || Math.hypot(e.clientX-r.left-hit[0],e.clientY-r.top-hit[1]) > 26) return; e.stopPropagation(); e.preventDefault(); dragging = true; e.target.setPointerCapture(e.pointerId); el.classList.add("scrubbing"); });
    /* on touch, grabbing the sun must not scroll the widget row */
    $("canvas",el).addEventListener("touchstart", e => { const r = el.getBoundingClientRect(), t = e.touches[0]; if (Math.hypot(t.clientX-r.left-hit[0],t.clientY-r.top-hit[1]) <= 26) e.preventDefault(); }, { passive:false });
    let pend = null; $("canvas",el).addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); e.target.style.cursor = dragging ? "grabbing" : Math.hypot(e.clientX-r.left-hit[0],e.clientY-r.top-hit[1]) < 26 ? "grab" : ""; if (dragging){ if (!pend) requestAnimationFrame(() => { scrub(pend); pend = null; }); pend = e; } });
    const end = () => { if (!dragging) return; dragging = false; el.classList.remove("scrubbing"); const from = OS.now(); if (Math.abs(from-Date.now()) > 36e5) OS.unlock("timelord"); let t0 = null; const home = n => { if (dragging) return; t0 ??= n; const k = reduce ? 1 : clamp((n-t0-900)/1100,0,1), e = k*k*(3-2*k); if (k >= 1) return OS.scrubTo(null); if (k > 0) OS.scrubTo(from+(Date.now()-from)*e); requestAnimationFrame(home); }; requestAnimationFrame(home); };
    $("canvas",el).addEventListener("pointerup",end); $("canvas",el).addEventListener("pointercancel",end); OS.on("scene",draw); draw();
  } },
{ id:"weather", name:"Weather", about:"New York now, plus what it means for a heat pump and for cabbages.", html:`<div class="w-top"><b>New York</b><span id="wxI"></span></div><div class="wx-t tnum" id="wxT"></div><div class="wx-c" id="wxC"></div><div class="w-bot"><small id="wxH"></small><small id="wxK"></small></div>`,
  start(el){ const draw = () => { const w = OS.weather, F = w.tempF, C = (F-32)/1.8, [txt,ico] = OS.weatherText(); $("#wxT").textContent = Math.round(F)+"°"; $("#wxI").textContent = ico; $("#wxC").textContent = txt; el.dataset.sky = !w.live ? "" : w.code >= 51 ? "wet" : w.code >= 3 ? "grey" : "clear";
      /* 45% of the Carnot limit into a 40 °C supply; room loses ~40 W per °C below 20 °C */
      const heat = C < 18, cop = heat ? .45*313.15/Math.max(8,40-C) : null, need = Math.max(0,20-C)*40;
      $("#wxH").textContent = heat ? `Heat pump COP ≈ ${Math.min(7,cop).toFixed(1)}` : "Heat pump: off duty"; $("#wxK").textContent = heat ? `or ${Math.round(OS.cabbages(need).n/1000)}k cabbages` : "0 cabbages required"; el.title = heat ? `Estimates. COP at 45% of Carnot into 40 °C; cabbages to hold one leaky room at 20 °C.` : ""; };
    OS.on("weather",draw); draw(); el.addEventListener("click", () => { if (!el._dragged) OS.notify({ icon:"🥬", title:"About those cabbages", body:"800 W of space heater ≈ 56,000 fermenting cabbages. There's an essay.", url:"https://nikkoong.substack.com/p/why-you-should-want-to-use-sauerkraut" }); }); } },
{ id:"drum", name:"Bessel Drum", about:"A circular membrane, solved live. Click to strike the next mode.", html:`<canvas></canvas><div class="w-top"><b>Bessel</b><span class="tnum" id="drM"></span></div>`,
  start(el){
    /* mode (m,n), zero of J_m */
    const MODES = [[0,1,2.4048],[1,1,3.8317],[2,1,5.1356],[0,2,5.5201],[3,1,6.3802],[1,2,7.0156]], W = 158, H = 158, g = canvas(el,W,H), RINGS = 13, SEG = 36, seen = new Set(); let k = 5, amp = 0, t0 = 0, raf = 0, prof = [];
    const set = i => { k = i; const [m,n,z] = MODES[i]; prof = Array.from({length:RINGS+1},(_,r) => OS.bessel(m,z*r/RINGS)); const peak = Math.max(...prof.map(Math.abs)); prof = prof.map(v => v/peak); $("#drM").textContent = `(${m},${n}) ×${(z/2.4048).toFixed(3)}`; };
    const draw = now => { const T = (now-t0)/1000, [m,,z] = MODES[k], a = amp*Math.cos(T*z*2.6);
      g.clearRect(0,0,W,H); const pt = (r,s) => { const th = s/SEG*TAU, rr = r/RINGS; const h = a*prof[r]*Math.cos(m*th); return [79+rr*63*Math.cos(th), 98+rr*28*Math.sin(th)-h*26, h]; };
      for (let s=SEG*.5;s<SEG*1.5;s++) for (let r=RINGS-1;r>=0;r--){ const A = pt(r,s), B = pt(r+1,s), C = pt(r+1,s+1), D = pt(r,s+1), h = (A[2]+B[2]+C[2]+D[2])/4; g.beginPath(); g.moveTo(A[0],A[1]); g.lineTo(B[0],B[1]); g.lineTo(C[0],C[1]); g.lineTo(D[0],D[1]); g.closePath(); g.fillStyle = `hsl(${215-h*150},${70+Math.abs(h)*25}%,${46+h*20}%)`; g.fill(); g.strokeStyle = "rgba(255,255,255,.13)"; g.lineWidth = .5; g.stroke(); }
      g.beginPath(); g.ellipse(79,98,63.5,28.5,0,0,TAU); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; g.stroke(); };
    let drawn = 0; const loop = now => { raf = 0; amp *= .9935; if (now - drawn > 30 && deskVisible() && seenNow(el)){ drawn = now; draw(now); } if (amp > .05) raf = requestAnimationFrame(loop); else { amp = .05; } };
    const strike = quiet => { set((k+1)%MODES.length); amp = 1; t0 = performance.now(); if (!raf && !reduce) raf = requestAnimationFrame(loop); if (reduce) draw(t0); if (quiet) return;
      const a = OS.audio(), z = MODES[k][2]; if (a) [[1,.4,.9],[1.59,.12,.4],[2.14,.07,.25]].forEach(([r,v,d]) => { const o = a.ac.createOscillator(), q = a.ac.createGain(), n = a.ac.currentTime; o.frequency.setValueAtTime(92*z/2.4048*r*1.06,n); o.frequency.exponentialRampToValueAtTime(92*z/2.4048*r,n+.06); q.gain.setValueAtTime(v*.5,n); q.gain.exponentialRampToValueAtTime(.0001,n+d); o.connect(q).connect(a.out); o.start(); o.stop(n+d+.05); });
      seen.add(k); if (seen.size === MODES.length) OS.unlock("drum"); };
    el.addEventListener("click", () => { if (!el._dragged) strike(); }); strike(true); } },
{ id:"numbers", name:"By the Numbers", about:"The short version of the résumé.", html:`<div class="w-top"><b>By the Numbers</b></div><div class="nm-v tnum" id="nmV"></div><div class="nm-l" id="nmL"></div><div class="nm-d" id="nmD"></div>`,
  start(el){ const N = [["820K","engineering hours saved by AI tooling","capone"],["1.2 EB","migrated to AI-ready cloud storage","capone"],["18K+","engineers served by coding agents","capone"],["5","patents: devices, robots, ML",null],["$4M","a year saved on turbine upkeep","pratt"],["56,000","cabbages per space heater",null]]; let i = 0;
    const draw = () => { $("#nmV").textContent = N[i][0]; $("#nmL").textContent = N[i][1]; $("#nmD").innerHTML = N.map((_,j) => `<i class="${j === i ? "on" : ""}"></i>`).join(""); if (!reduce){ el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick"); } }; draw(); if (!reduce) setInterval(() => { if (deskVisible() && !el.matches(":hover")){ i = (i+1)%N.length; draw(); } },4600);
    el.addEventListener("click", () => { if (el._dragged) return; N[i][2] ? OS.selectRole(N[i][2]) : i === 5 ? OS.openNote("cabbage") : OS.openWin("writing"); }); } },
{ id:"ice", name:"Ice Battery", about:"Freezes water off-peak, cools buildings on-peak.", html:`<canvas></canvas><div class="w-top"><b>Ice Battery</b><span class="tnum" id="icP"></span></div><div class="w-bot"><small id="icS"></small></div>`,
  start(el){ const W = 158, H = 158, g = canvas(el,W,H), draw = t => { const { pct, charging } = OS.ice(); g.clearRect(0,0,W,H); const x = 30, y = 38, w = 98, h = 84, lvl = y+h-h*pct/100;
      g.fillStyle = "rgba(120,190,255,.28)"; g.beginPath(); g.roundRect(x,y,w,h,10); g.fill(); g.save(); g.clip(); g.fillStyle = "rgba(60,140,240,.55)"; g.fillRect(x,y+8,w,h); const q = g.createLinearGradient(0,lvl,0,y+h); q.addColorStop(0,"#f4fbff"); q.addColorStop(1,"#a9d8ff"); g.fillStyle = q; g.beginPath(); g.moveTo(x,y+h); g.lineTo(x,lvl); for (let i=0;i<=8;i++) g.lineTo(x+w*i/8,lvl+((i*37)%5)-2); g.lineTo(x+w,y+h); g.fill();
      g.strokeStyle = "rgba(90,150,215,.5)"; g.lineWidth = 3; g.beginPath(); for (let i=0;i<4;i++){ const Y = y+17+i*18; g.moveTo(x+12,Y); g.lineTo(x+w-12,Y); if (i < 3) g.arc(i%2 ? x+12 : x+w-12,Y+9,9,-Math.PI/2,Math.PI/2,!!(i%2)); } g.stroke();
      g.fillStyle = charging ? "#dff3ff" : "#ff9f5a"; for (let i=0;i<9;i++){ const p = ((t/3800+i/9)%1)*3.6, r = Math.min(3,p|0), f = p-r; g.globalAlpha = .95; g.beginPath(); g.arc(r%2 ? x+w-12-(w-24)*Math.min(1,f) : x+12+(w-24)*Math.min(1,f), y+17+r*18, 2.1, 0, TAU); g.fill(); } g.globalAlpha = 1; g.restore(); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 2; g.beginPath(); g.roundRect(x,y,w,h,10); g.stroke();
      $("#icP").textContent = pct+"%"; $("#icS").textContent = charging ? "Off-peak: freezing" : "On-peak: melting"; };
    draw(0); if (!reduce) setInterval(() => { if (deskVisible() && !el.hidden && seenNow(el)) draw(performance.now()); },100); el.addEventListener("click", () => { if (!el._dragged) OS.act.battery(); }); } },
{ id:"music", name:"Now Playing", about:"Bagpipes, or a refrigerator.", html:`<div class="mw-art mu-art" id="mwA"></div><b class="mw-t" id="mwT"></b><small class="mw-b" id="mwB"></small><button class="mw-p" id="mwP" aria-label="Play"></button>`,
  start(el){ const draw = () => { const t = OS.music.track, p = OS.music.playing; $("#mwA").textContent = t.art; $("#mwA").className = `mw-art mu-art grad-${t.tint}${p ? " on" : ""}`; $("#mwT").textContent = t.title; $("#mwB").textContent = t.by; $("#mwP").innerHTML = `<svg class="gi"><use href="#i-${p ? "pause" : "play"}"/></svg>`; $("#mwP").setAttribute("aria-label",p ? "Pause" : "Play"); }; OS.on("music",draw); draw(); $("#mwP").addEventListener("click", e => { e.stopPropagation(); OS.music.toggle(); }); el.addEventListener("click", () => { if (!el._dragged) OS.openWin("music"); }); } },
{ id:"calendar", name:"Calendar", about:"This month.", html:`<div class="cw-h" id="cwH"></div><div class="cw-g" id="cwG"></div>`,
  start(el){ let shown = ""; const draw = () => { const d = new Date(); if (shown === d.toDateString()) return; shown = d.toDateString(); const f = new Date(d.getFullYear(),d.getMonth(),1).getDay(), n = new Date(d.getFullYear(),d.getMonth()+1,0).getDate(); $("#cwH").textContent = d.toLocaleDateString("en-US",{month:"long"}); $("#cwG").innerHTML = "SMTWTFS".split("").map(x => `<i>${x}</i>`).join("") + "<span></span>".repeat(f) + Array.from({length:n},(_,i) => `<span class="${i+1 === d.getDate() ? "on" : ""}">${i+1}</span>`).join(""); }; draw(); setInterval(draw,60000); el.addEventListener("click", () => { if (!el._dragged) OS.openWin("calendar"); }); } }
];

/* ── layout: columns down the left edge until dragged; positions persist ── */
const host = $("#widgets"), SIZE = 158, STEP = 172; let st = { off:[], pos:{}, ...load("no-widgets",{}) };
const keep = () => save("no-widgets",st); OS.widgetOn = id => !st.off.includes(id);
function layout(){
  const phone = OS.isPhone(), dockH = $("#dock").offsetHeight + 16, rows = Math.max(1,Math.floor((innerHeight-46-dockH+14)/STEP)); let i = 0;
  $$(".widget",host).forEach(el => { const id = el.dataset.w, p = st.pos[id]; el.hidden = !OS.widgetOn(id); if (el.hidden) return; if (phone) return void (el.style.cssText = "");
    const x = p ? p[0] : 14+(i/rows|0)*STEP, y = p ? p[1] : 48+(i%rows)*STEP; if (!p) i++; el.style.cssText = `position:fixed;left:${clamp(x,0,innerWidth-SIZE)}px;top:${clamp(y,38,Math.max(38,innerHeight-SIZE))}px`; });
}
WIDGETS.forEach(w => { const el = document.createElement("div"); el.className = `widget w-${w.id}`; el.dataset.w = w.id; el.setAttribute("role","group"); el.setAttribute("aria-label",w.name); el.innerHTML = w.html; host.append(el); w.start(el); io?.observe(el); OS.draggable(el,{ grid:STEP/4, onDrop:(x,y) => { st.pos[w.id] = [x,y]; keep(); } }); });
OS.toggleWidget = (id,on) => { st.off = st.off.filter(x => x !== id); if (!on) st.off.push(id); keep(); layout(); }; OS.resetWidgets = () => { st.pos = {}; keep(); layout(); };
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout,100); }); OS.on("ready",layout); layout();
})();
