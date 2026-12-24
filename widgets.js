/* Nicholas Ong — the Solar widget: the sun over New York, and a handle to drag it by.
   Dragging scrubs the whole city through the day (scene.js follows OS.now()). */
(() => {
"use strict";
const OS = window.OS, { $, clamp, reduce, load, save } = OS, TAU = Math.PI*2;
const nycTime = t => new Date(t).toLocaleTimeString("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});
const SIZE = 158, el = document.createElement("div");
el.className = "widget w-solar"; el.setAttribute("role","group"); el.setAttribute("aria-label","Solar");
el.innerHTML = `<canvas></canvas><div class="w-top"><b>Solar</b><span id="sunT"></span></div><div class="w-bot"><b class="tnum" id="sunW"></b><small id="sunS"></small></div>`;
$("#widgets").append(el); const cv = $("canvas",el);

const H = 158, base = 96; let W = 158, g, hit = [79,40], dragging = false;
const fit = () => { W = el.clientWidth || 158; const d = Math.min(devicePixelRatio||1,2); cv.width = W*d; cv.height = H*d; g = cv.getContext("2d"); g.scale(d,d); };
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
cv.addEventListener("pointerdown", e => { const r = el.getBoundingClientRect(); if (e.button || Math.hypot(e.clientX-r.left-hit[0],e.clientY-r.top-hit[1]) > 26) return; e.stopPropagation(); e.preventDefault(); dragging = true; e.target.setPointerCapture(e.pointerId); el.classList.add("scrubbing"); });
/* on touch, grabbing the sun must not scroll the widget row */
cv.addEventListener("touchstart", e => { const r = el.getBoundingClientRect(), t = e.touches[0]; if (Math.hypot(t.clientX-r.left-hit[0],t.clientY-r.top-hit[1]) <= 26) e.preventDefault(); }, { passive:false });
let pend = null; cv.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); e.target.style.cursor = dragging ? "grabbing" : Math.hypot(e.clientX-r.left-hit[0],e.clientY-r.top-hit[1]) < 26 ? "grab" : ""; if (dragging){ if (!pend) requestAnimationFrame(() => { scrub(pend); pend = null; }); pend = e; } });
const end = () => { if (!dragging) return; dragging = false; el.classList.remove("scrubbing"); const from = OS.now(); if (Math.abs(from-Date.now()) > 36e5) OS.unlock("timelord"); let t0 = null; const home = n => { if (dragging) return; t0 ??= n; const k = reduce ? 1 : clamp((n-t0-900)/1100,0,1), e = k*k*(3-2*k); if (k >= 1) return OS.scrubTo(null); if (k > 0) OS.scrubTo(from+(Date.now()-from)*e); requestAnimationFrame(home); }; requestAnimationFrame(home); };
cv.addEventListener("pointerup",end); cv.addEventListener("pointercancel",end); OS.on("scene",draw);

/* ── top-left corner until dragged; the position persists. On phones it spans the home screen ── */
let pos = load("no-solar", null);
function layout(){
  el.style.cssText = OS.isPhone() ? "" : `position:fixed;left:${clamp(pos ? pos[0] : 14,0,innerWidth-SIZE)}px;top:${clamp(pos ? pos[1] : 48,38,Math.max(38,innerHeight-SIZE))}px`;
  fit(); draw();
}
OS.draggable(el, { onDrop:(x,y) => { pos = [x,y]; save("no-solar",pos); } });
OS.resetWidgets = () => { pos = null; save("no-solar",null); layout(); };
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout,100); }); OS.on("ready",layout); layout();
})();
