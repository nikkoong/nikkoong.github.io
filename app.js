(() => {
"use strict";

/* ── helpers ── */
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
const esc = s => String(s ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
/* *metric* → <b> after escaping */
const rich = s => esc(s).replace(/\*(.+?)\*/g, "<b>$1</b>");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const MOTION_EXIT_MS = 280;
let zTop = 25;
let cascade = 0;

/* ── OS bus: the small public surface shared with os.js / apps.js / widgets.js ── */
const listeners = {};
const phoneMQ = matchMedia("(max-width:739px), (max-height:500px) and (pointer:coarse)");
const OS = window.OS = {
  $, $$, clamp, esc, rich, reduce,
  on(ev, fn){ (listeners[ev] ||= []).push(fn); },
  emit(ev, detail){ (listeners[ev] || []).forEach(fn => fn(detail)); },
  /* must match the phone @media query in styles.css and desktop.css (includes big phones held sideways) */
  isPhone: () => phoneMQ.matches,
  /* storage never throws (private mode, blocked cookies, corrupt JSON) */
  load(key, fallback){ try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  save(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
};

function hideElement(el, done){
  el._cancelHide?.();
  if (reduce){ el.hidden = true; el.classList.remove("closing"); done?.(); return; }
  el.classList.add("closing");
  let fin = false;
  const finish = () => { if (fin) return; fin = true; stop();
    el.hidden = true; el.classList.remove("closing"); done?.(); };
  const onEnd = e => { if (e.target === el) finish(); };   /* ignore animations bubbling up from children */
  const timer = setTimeout(finish, MOTION_EXIT_MS);
  const stop = () => { clearTimeout(timer); el.removeEventListener("animationend", onEnd); el._cancelHide = null; };
  el.addEventListener("animationend", onEnd);
  /* re-opening mid-exit must cancel the pending hide */
  el._cancelHide = () => { if (fin) return; fin = true; stop(); el.classList.remove("closing"); };
}
function showElement(el){ el._cancelHide?.(); el.hidden = false; }
Object.assign(OS, { hideElement, showElement });
function flashBusy(btn){  btn.classList.remove("is-running"); void btn.offsetWidth;
  btn.classList.add("is-running");
  btn.addEventListener("animationend", () => btn.classList.remove("is-running"), { once:true });
}

/* ── appearance (light/dark) — initial value applied pre-paint in <head> ── */
const apRoot = document.documentElement;
const apBtn = $("#appearanceToggle");
const AP_META = document.querySelector('meta[name="theme-color"]');
function paintAppearance(){
  const light = apRoot.dataset.appearance === "light";
  apBtn?.setAttribute("aria-pressed", String(light));
  $(".ap-sun", apBtn)?.toggleAttribute("hidden", !light);
  $(".ap-moon", apBtn)?.toggleAttribute("hidden", light);
}
function applyAppearance(mode, persist){
  apRoot.dataset.appearance = mode;
  if (persist){ try { localStorage.setItem("no-appearance", mode); } catch {} }
  if (AP_META) AP_META.content = mode === "light" ? "#eef0f6" : "#0b0a18";
  paintAppearance();
  OS.emit("appearance", mode);
}
OS.applyAppearance = applyAppearance;
OS.toggleAppearance = () => applyAppearance(apRoot.dataset.appearance === "light" ? "dark" : "light", true);
apBtn?.addEventListener("click", OS.toggleAppearance);
paintAppearance();

/* ── clock ── */
const clockEl = $("#clock");
function tickClock(){
  const d = new Date();
  const wd = d.toLocaleDateString("en-US",{weekday:"short"});
  const mo = d.toLocaleDateString("en-US",{month:"short"});
  const time = d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
  clockEl.textContent = OS.isPhone() ? time : `${wd} ${mo} ${d.getDate()}  ${time}`;
}
tickClock(); setInterval(tickClock, 15000);

/* ── menu bar dropdowns ── */
const menuWraps = $$(".menu-wrap");
let openMenu = null;

function showMenu(wrap){
  if (openMenu === wrap) return hideMenu();
  if (openMenu) hideMenu(true);
  const dd = $(".dropdown", wrap), btn = $("button", wrap);
  OS.emit("menu", wrap);          /* lets os.js refresh dynamic items first */
  showElement(dd);
  /* CSS anchors the menu to its trigger (.dropdown{left:0} inside .menu-wrap).
     Never write viewport coordinates here — it would shift the panel. */
  dd.style.left = "";
  btn.setAttribute("aria-expanded","true");
  openMenu = wrap;
}
function hideMenu(keepFocus){
  if (!openMenu) return;
  const wrap = openMenu; openMenu = null;
  const dd = $(".dropdown", wrap), btn = $("button", wrap);
  btn.setAttribute("aria-expanded","false");
  if (!keepFocus) btn.focus();
  hideElement(dd);
}
menuWraps.forEach(wrap => {
  const btn = $("button", wrap);
  btn.addEventListener("click", e => {
    e.stopPropagation();
    if (openMenu === wrap){ hideMenu(); btn.focus(); }
    else showMenu(wrap);
  });
  wrap.addEventListener("keydown", e => {
    const wraps = menuWraps.filter(w => w.offsetParent);
    if (e.key === "ArrowRight" || e.key === "ArrowLeft"){
      e.preventDefault();
      const n = wraps[(wraps.indexOf(wrap) + (e.key === "ArrowRight" ? 1 : -1) + wraps.length) % wraps.length];
      if (openMenu) showMenu(n);
      $("button", n).focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp"){
      e.preventDefault();
      if (openMenu !== wrap) showMenu(wrap);
      const items = $$(".menu-item:not([disabled])", wrap);
      const at = items.indexOf(document.activeElement);
      items[(at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + items.length) % items.length]?.focus();
    }
  });
  btn.addEventListener("pointerenter", () => { if (openMenu && openMenu !== wrap) showMenu(wrap); });
});
/* delegated, because the Window menu rebuilds its items every time it opens */
menuWraps.forEach(wrap => wrap.addEventListener("click", e => {
  const it = e.target.closest(".menu-item");
  if (!it || it.disabled) return;
  if (it.dataset.win) openWin(it.dataset.win, $("button", wrap));
  hideMenu(true);
}));
document.addEventListener("click", e => {
  if (openMenu && !e.target.closest(".menu-wrap")) hideMenu(true);
});

/* ── popover panel (activity menu extra) ── */
const popTrigger = $("#popTrigger"), popPanel = $("#popPanel");
let popOpen = false;
function positionPopover(){
  const r = popTrigger.getBoundingClientRect(), w = popPanel.offsetWidth || 340;
  const center = r.left + r.width / 2;
  const left = clamp(center - w * 0.82, 8, innerWidth - w - 8);
  popPanel.style.setProperty("--pop-left", left + "px");
  popPanel.style.setProperty("--notch-x", clamp(center - left, 16, w - 16) + "px");
}
function openPop(){
  popOpen = true; showElement(popPanel);
  positionPopover();
  popTrigger.setAttribute("aria-expanded","true");
  $("#tabFeed").focus();
}
function closePop(){
  if (!popOpen) return;
  popOpen = false;
  popTrigger.setAttribute("aria-expanded","false");
  hideElement(popPanel);
}
popTrigger.addEventListener("click", e => {
  e.stopPropagation(); popOpen ? closePop() : openPop();
});
document.addEventListener("click", e => {
  if (popOpen && !popPanel.contains(e.target) && !popTrigger.contains(e.target)) closePop();
});
addEventListener("resize", () => { if (popOpen) positionPopover(); });

/* popover tabs with roving tabindex */
const ptabBtns = [$("#tabFeed"), $("#tabStats")];
function selectTab(i, focus){
  ptabBtns.forEach((b,j) => {
    b.setAttribute("aria-selected", String(i===j));
    b.tabIndex = i===j ? 0 : -1;
    $("#" + b.getAttribute("aria-controls")).hidden = i!==j;
  });
  if (focus) ptabBtns[i].focus();
}
ptabBtns.forEach((b,i) => {
  b.addEventListener("click", () => selectTab(i,false));
  b.addEventListener("keydown", e => {
    const k = e.key; let n = null;
    if (k==="ArrowRight"||k==="ArrowDown") n=(i+1)%2;
    else if (k==="ArrowLeft"||k==="ArrowUp") n=(i+1)%2;
    else if (k==="Home") n=0; else if (k==="End") n=ptabBtns.length-1;
    if (n!==null){ e.preventDefault(); selectTab(n,true); }
  });
});

/* ── window manager ── */
const REG = {};
const TITLEBAR_H = 38, MENUBAR_H = 36, GAP = 8;
$$(".window").forEach(el => {
  const id = el.id.replace("win-","");
  REG[id] = { id, el, open:false, min:false, trigger:null, prev:null, title:$(".win-title", el).textContent };
});
const stackOf = st => +st.el.style.zIndex || 0;
const visibleWins = () => Object.values(REG).filter(s => s.open && !s.min).sort((a,b) => stackOf(b) - stackOf(a));
let activeId = null;
function setActive(id){
  activeId = id;
  Object.values(REG).forEach(s => s.el.classList.toggle("is-active", s.id === id));
  OS.emit("focus", id);
}
function raiseWin(el){
  const id = el.id.replace("win-","");
  if (activeId === id && stackOf(REG[id]) === zTop) return;
  el.style.zIndex = ++zTop;
  /* windows live between the desktop (5) and the menu bar (500): re-pack before we hit it */
  if (zTop > 400){
    zTop = 25;
    Object.values(REG).sort((a,b) => stackOf(a) - stackOf(b)).forEach(s => { s.el.style.zIndex = ++zTop; });
  }
  setActive(id);
}
function activateNext(){ const n = visibleWins()[0]; setActive(n ? n.id : null); }
function focusWin(st){ st.el.focus({ preventScroll:true }); }
/* floating space available to windows, above the dock */
function workArea(){
  return { x:GAP, y:MENUBAR_H + GAP, w:innerWidth - GAP*2,
    h:innerHeight - MENUBAR_H - GAP*2 - ($("#dock").offsetHeight + 12) };
}

function placeWindow(id){
  const st = REG[id], el = st.el;
  if (OS.isPhone()) return;                    /* phones: CSS makes windows full-screen sheets */
  const vw = innerWidth, vh = innerHeight;
  const w = el.offsetWidth, h = el.offsetHeight || 480;
  const widgetCol = vw > 1100 ? 190 : 14;      /* keep the first widget column visible */
  const anchors = {
    about:      [widgetCol, 92],
    experience: [Math.min(vw-w-118, vw*0.42), 62],
    projects:   [vw*0.30 - w*0.20, 84],
    skills:     [vw*0.50, 152],
    writing:    [vw-w-130, 92],
    activity:   [Math.max(widgetCol, vw*0.16), 78],
    notes:      [vw*0.44, 120],
    finder:     [vw*0.24, 96],
    terminal:   [vw*0.36, 170],
    calendar:   [vw*0.28, 88],
    music:      [vw*0.40, 130],
    safari:     [vw*0.16, 58],
    calculator: [vw*0.62, 150],
    monitor:    [vw*0.34, 120],
    settings:   [vw*0.30, 90],
    mac:        [(vw-w)/2, 130],
    mail:       [vw*0.34, 110],
    secrets:    [vw*0.36, 96]
  };
  const [ax, ay] = anchors[id] || [(vw-w)/2, 100];
  const wa = workArea();
  el.style.left = clamp(ax + cascade*18, 8, Math.max(8, vw-w-8)) + "px";
  el.style.top  = clamp(ay, wa.y, Math.max(wa.y, wa.y + wa.h - h)) + "px";
  cascade = (cascade + 1) % 4;
}
function syncDock(){
  $$(".dock-item[data-win]").forEach(it =>
    it.classList.toggle("is-running", REG[it.dataset.win]?.open === true));
}

/* ── genie: slice a clone of the window into strips and pour them into the dock ── */
const GENIE_STRIPS = 30;
function genie(st, reverse, done){
  const el = st.el;
  const target = $(`.dock-item[data-win="${st.id}"]`) || $("#dockLaunchpad") || $("#dock");
  const r = el.getBoundingClientRect(), t = target.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "genie-layer"; layer.setAttribute("aria-hidden","true"); layer.inert = true;
  const proto = el.cloneNode(true);
  proto.removeAttribute("id"); proto.hidden = false;
  $$("iframe", proto).forEach(f => f.remove());
  $$("[id]", proto).forEach(n => n.removeAttribute("id"));
  proto.className = "window is-active genie-strip";
  proto.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;transform:none;animation:none;visibility:visible`;
  /* canvases don't clone their pixels, and scroll offsets don't clone either */
  const srcCanvas = $$("canvas", el), H = r.height / GENIE_STRIPS;
  const strips = Array.from({ length:GENIE_STRIPS }, (_, i) => {
    const c = i ? proto.cloneNode(true) : proto;
    c.style.clipPath = `inset(${i*H}px 0 ${Math.max(0, r.height - (i+1)*H - 1)}px 0)`;
    layer.appendChild(c); return c;
  });
  document.body.appendChild(layer);
  const scrolled = $$("*", el).map((n,i) => n.scrollTop ? [i, n.scrollTop] : null).filter(Boolean);
  strips.forEach(c => {
    if (scrolled.length){ const all = $$("*", c); scrolled.forEach(([i,y]) => { if (all[i]) all[i].scrollTop = y; }); }
    $$("canvas", c).forEach((cv,i) => { try { cv.getContext("2d").drawImage(srcCanvas[i],0,0); } catch {} });
  });
  const endY = t.top + t.height*.3, tl = t.left + t.width*.18, tr = t.right - t.width*.18;
  const smooth = x => { x = clamp(x,0,1); return x*x*(3-2*x); };
  const lerp = (a,b,k) => a + (b-a)*k;
  const paint = p => {
    const bend = smooth(p / .45), slide = Math.pow(clamp((p - .18) / .82, 0, 1), 1.7);
    strips.forEach((c, i) => {
      const map = y => lerp(r.top + y, endY, clamp(slide * (1 + .25 * y / r.height), 0, 1));
      const Y0 = map(i*H), Y1 = map((i+1)*H);
      const k = bend * smooth((((Y0+Y1)/2) - r.top) / Math.max(1, endY - r.top));
      const L = lerp(r.left, tl, k), R = lerp(r.right, tr, k);
      const sy = (Y1 - Y0) / H, sx = (R - L) / r.width;
      c.style.transform = `translate(${L - r.left}px,${Y0 - r.top - i*H*sy}px) scale(${sx},${sy})`;
      c.style.opacity = sy < .004 ? 0 : 1;
    });
  };
  const dur = OS.shiftHeld ? 3600 : 430;        /* hold ⇧ — the oldest trick in the Dock */
  if (OS.shiftHeld) OS.emit("secret", "slowmo");
  let t0 = null;
  paint(reverse ? 1 : 0);
  const finish = () => { if (!layer.isConnected) return; layer.remove(); done?.(); };
  const step = now => {
    t0 ??= now;
    const p = clamp((now - t0) / dur, 0, 1);
    paint(reverse ? 1 - p : p);
    p < 1 ? requestAnimationFrame(step) : finish();
  };
  requestAnimationFrame(step);
  setTimeout(finish, dur + 600);                /* rAF is throttled in background tabs */
}
addEventListener("keydown", e => { if (e.key === "Shift") OS.shiftHeld = true; });
addEventListener("keyup",   e => { if (e.key === "Shift") OS.shiftHeld = false; });
addEventListener("blur",    () => { OS.shiftHeld = false; });

function openWin(id, trigger){
  const st = REG[id]; if (!st) return;
  if (trigger) st.trigger = trigger;
  if (st.open && !st.min){ raiseWin(st.el); focusWin(st); return; }
  const restoring = st.min;
  showElement(st.el);
  if (!restoring) placeWindow(id);
  st.open = true; st.min = false;
  raiseWin(st.el);
  syncDock();
  if (restoring && !reduce && !OS.isPhone()){
    st.el.style.animation = "none"; st.el.style.visibility = "hidden";
    genie(st, true, () => { st.el.style.visibility = ""; if (!st.min && st.open) focusWin(st); });
  } else { st.el.style.animation = ""; focusWin(st); }
  if (id === "activity") renderFeed();   /* re-stream the essay cascade on each open */
  OS.emit("open", id);
}
function minimizeWin(id, slow){
  const st = REG[id]; if (!st || !st.open || st.min) return;
  if (!reduce && (slow || !OS.isPhone())){
    genie(st, false, syncDock);
    st.min = true; st.el.hidden = true;
  } else { st.min = true; hideElement(st.el, syncDock); }
  activateNext();
  st.trigger?.focus?.({ preventScroll:true });
  OS.emit("minimize", id);
}
function closeWin(id){
  const st = REG[id]; if (!st || !st.open) return;
  st.open = false;
  st.el.style.animation = "";
  if (st.min) st.min = false; else hideElement(st.el);
  syncDock(); activateNext();
  st.trigger?.focus?.({ preventScroll:true });
  if (id === "about") resetAboutEmail();
  OS.emit("close", id);
}
function toggleWin(id, trigger){
  const st = REG[id]; if (!st) return;
  if (!st.open || st.min) openWin(id, trigger);
  else if (activeId !== id){ raiseWin(st.el); focusWin(st); }   /* like macOS: first click brings it forward */
  else minimizeWin(id);
}

/* ── tiling: drag to an edge, or use the Window menu ── */
const tileGhost = $("#tileGhost");
function tileRect(zone){
  const a = workArea(), hw = (a.w - GAP)/2, hh = (a.h - GAP)/2;
  const right = a.x + hw + GAP, low = a.y + hh + GAP;
  return { full:[a.x,a.y,a.w,a.h], left:[a.x,a.y,hw,a.h], right:[right,a.y,hw,a.h],
    tl:[a.x,a.y,hw,hh], bl:[a.x,low,hw,hh], tr:[right,a.y,hw,hh], br:[right,low,hw,hh] }[zone];
}
function zoneAt(x, y){
  const h = innerHeight;
  if (x <= 5) return y < h*.25 ? "tl" : y > h*.75 ? "bl" : "left";
  if (x >= innerWidth - 5) return y < h*.25 ? "tr" : y > h*.75 ? "br" : "right";
  return y <= MENUBAR_H - 8 ? "full" : null;
}
function animateGeometry(el){
  if (reduce) return;
  el.classList.add("win-anim");
  clearTimeout(el._geo);
  el._geo = setTimeout(() => el.classList.remove("win-anim"), 340);
}
function pinHeight(st){          /* auto-height windows need a real height before they can be sized */
  if (!st.el.hasAttribute("data-auto")) return;
  st.el.style.setProperty("--fh", $(".win-body", st.el).offsetHeight + "px");
  st.el.removeAttribute("data-auto");
}
function tileWin(id, zone){
  const st = REG[id]; if (!st || OS.isPhone()) return;
  const el = st.el;
  if (!st.prev) st.prev = { l:el.style.left, t:el.style.top, w:el.offsetWidth,
    h:$(".win-body", el).offsetHeight, auto:el.hasAttribute("data-auto") };
  pinHeight(st);
  const [x,y,w,h] = tileRect(zone);
  animateGeometry(el);
  el.style.left = x + "px"; el.style.top = y + "px";
  el.style.setProperty("--fw", w + "px");
  el.style.setProperty("--fh", h - TITLEBAR_H + "px");
  raiseWin(el);
}
function untile(st, keepPos){
  const { el, prev } = st; if (!prev) return;
  if (!keepPos){ animateGeometry(el); el.style.left = prev.l; el.style.top = prev.t; }
  el.style.setProperty("--fw", prev.w + "px");
  el.style.setProperty("--fh", prev.h + "px");
  if (prev.auto) el.setAttribute("data-auto","");
  st.prev = null;
}
function zoomWin(el){
  const st = REG[el.id.replace("win-","")];
  st.prev ? untile(st) : tileWin(st.id, "full");
  raiseWin(el);
}
addEventListener("resize", () => {
  if (OS.isPhone()) return;
  /* never strand a title bar outside the viewport */
  visibleWins().forEach(({ el }) => {
    el.style.left = clamp(parseFloat(el.style.left) || 0, 90 - el.offsetWidth, innerWidth - 90) + "px";
    el.style.top  = clamp(parseFloat(el.style.top) || 0, MENUBAR_H, Math.max(MENUBAR_H, innerHeight - 90)) + "px";
  });
});

Object.values(REG).forEach(st => {
  const el = st.el;
  el.addEventListener("pointerdown", () => raiseWin(el), true);

  $("[data-drag]", el).addEventListener("pointerdown", e => {
    if (e.button !== 0 || OS.isPhone() || e.target.closest("button,a,input")) return;
    el.style.animation = "none";
    el.classList.remove("win-anim");
    const sx = e.clientX, sy = e.clientY;
    let startL = el.offsetLeft, startT = el.offsetTop, moved = false, zone = null, x = sx, y = sy;
    const move = ev => {
      x = ev.clientX; y = ev.clientY;
      if (!moved){
        if (Math.hypot(x - sx, y - sy) < 4) return;
        moved = true;
        if (st.prev){               /* tear off a tiled window: keep the cursor on the title bar */
          const ratio = (sx - startL) / el.offsetWidth;
          untile(st, true);
          startL = sx - ratio * el.offsetWidth;
        }
        document.body.classList.add("dragging-win");
      }
      el.style.left = startL + x - sx + "px";
      el.style.top  = Math.max(MENUBAR_H, startT + y - sy) + "px";
      zone = zoneAt(x, y);
      tileGhost.hidden = !zone;
      if (zone){
        const [gx,gy,gw,gh] = tileRect(zone);
        tileGhost.style.cssText = `left:${gx}px;top:${gy}px;width:${gw}px;height:${gh}px`;
      }
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      document.body.classList.remove("dragging-win");
      tileGhost.hidden = true;
      if (!moved) return;
      if (zone) return tileWin(st.id, zone);
      el.style.left = clamp(startL + x - sx, 90 - el.offsetWidth, innerWidth - 90) + "px";
      el.style.top  = clamp(startT + y - sy, MENUBAR_H, innerHeight - 90) + "px";
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });

  $("[data-drag]", el).addEventListener("dblclick", e => {
    if (e.target.closest("button,a,input")) return;
    zoomWin(el);
  });
  $("[data-close]", el).addEventListener("click", () => closeWin(st.id));
  $("[data-min]", el).addEventListener("click", () => minimizeWin(st.id));
  $("[data-zoom]", el).addEventListener("click", ev => { flashBusy(ev.currentTarget); zoomWin(el); });

  /* every edge and corner resizes */
  ["n","s","e","w","ne","nw","sw"].forEach(dir => {
    const h = document.createElement("div");
    h.className = `rz rz-${dir}`; h.dataset.dir = dir; h.setAttribute("aria-hidden","true");
    el.appendChild(h);
  });
  $(".resizer", el).dataset.dir = "se";
  $$(".rz,.resizer", el).forEach(rz => rz.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    raiseWin(el); pinHeight(st); st.prev = null;
    el.style.animation = "none"; el.classList.remove("win-anim");
    rz.setPointerCapture(e.pointerId);
    const dir = rz.dataset.dir, sx = e.clientX, sy = e.clientY;
    const sl = el.offsetLeft, stp = el.offsetTop, sw = el.offsetWidth, sh = $(".win-body", el).offsetHeight;
    const minW = Math.min(320, sw), minH = Math.min(200, sh);
    const move = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (dir.includes("e")) el.style.setProperty("--fw", clamp(sw + dx, minW, innerWidth - 20) + "px");
      if (dir.includes("s")) el.style.setProperty("--fh", clamp(sh + dy, minH, innerHeight - 110) + "px");
      if (dir.includes("w")){ const w = Math.max(minW, sw - dx);
        el.style.setProperty("--fw", w + "px"); el.style.left = sl + sw - w + "px"; }
      if (dir.includes("n")){ const h = clamp(sh - dy, minH, sh + stp - MENUBAR_H);
        el.style.setProperty("--fh", h + "px"); el.style.top = stp + sh - h + "px"; }
      OS.emit("resize", st.id);
    };
    const up = () => { rz.removeEventListener("pointermove", move); rz.removeEventListener("pointerup", up); };
    rz.addEventListener("pointermove", move); rz.addEventListener("pointerup", up);
  }));
});
/* clicking the bare desktop hands focus back to the Finder */
$("#desktop").addEventListener("pointerdown", e => { if (e.target.matches("#wallpaper,#desktop,#scene,#sceneFx")) setActive(null); });
Object.assign(OS, { REG, openWin, closeWin, minimizeWin, toggleWin, zoomWin, tileWin, raiseWin, visibleWins, activeId:() => activeId });

/* escape closes the topmost surface */
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (e.defaultPrevented) return;            /* an overlay in os.js already handled it */
  if (openMenu) return hideMenu();
  if (popOpen)  return closePop();
  if (emailOpen) return closeEmailPanel();
  if (e.target.matches?.("input,textarea,[contenteditable]")) return e.target.blur();
  const top = visibleWins()[0];
  if (top){
    minimizeWin(top.id);
    $(`.dock-item[data-win="${top.id}"]`)?.focus();
  }
});

/* ⌘1…⌘7 open windows directly */
const CMD_IDS = ["about","experience","projects","skills","writing","activity","notes"];
document.addEventListener("keydown", e => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
  const idx = "1234567".indexOf(e.key);
  if (idx === -1) return;
  if (document.activeElement?.matches("input,textarea,[contenteditable]")) return;
  e.preventDefault();
  openWin(CMD_IDS[idx], $(`.dock-item[data-win="${CMD_IDS[idx]}"]`));
});

/* dock + desktop icon triggers */
$$("[data-open]").forEach(b =>
  b.addEventListener("click", () => openWin(b.dataset.open, b)));
$$(".dock-item[data-win], .popover [data-win]").forEach(b => {
  if (b.closest(".dock")){
    b.addEventListener("click", () => {
      toggleWin(b.dataset.win, b);
      if (!reduce){
        b.classList.add("bounce");
        b.addEventListener("animationend", () => b.classList.remove("bounce"), { once:true });
        setTimeout(() => b.classList.remove("bounce"), 1400);
      }
    });
  } else {
    b.addEventListener("click", () => openWin(b.dataset.win, b));
  }
});

/* gaussian dock magnification — grows width so flexbox separates neighbors */
if (!reduce){
  const dock = $("#dock");
  const items = $$(".dock-item", dock);
  let centers = [];
  const capture = () => { centers = items.map(it => {
    const r = it.getBoundingClientRect(); return r.left + r.width/2; }); };
  dock.addEventListener("pointerenter", capture);
  dock.addEventListener("pointermove", e => {
    if (!centers.length) capture();
    items.forEach((it,i) => {
      const d = e.clientX - (centers[i] ?? e.clientX);
      const s = 1 + (OS.magnify ?? .5) * Math.exp(-(d*d)/(2*80*80));
      it.style.setProperty("--m", s.toFixed(3));               // drives tooltip offset
      $(".di-app", it)?.style.setProperty("--m", s.toFixed(3)); // the icon itself
    });
  });
  dock.addEventListener("pointerleave", () => {
    items.forEach(it => {
      it.style.setProperty("--m", 1);
      $(".di-app", it)?.style.setProperty("--m", 1);
    });
    centers = [];
  });
}

/* ── catalog-driven experience explorer ── */
const CATALOG = window.NIKKO_PORTFOLIO_CATALOG.locales["en-US"];
const ROLES = new Map();
CATALOG.groups.forEach(g => g.features.forEach(f => ROLES.set(f.id, { f, g })));

const roleNav=$("#roleNav"), roleSearch=$("#roleSearch"), roleCount=$("#roleCount");
const roleEyebrow=$("#roleEyebrow"), roleTitle=$("#roleTitle"), roleDesc=$("#roleDesc");
const roleChips=$("#roleChips"), roleBlocks=$("#roleBlocks");
const roleArt=$("#roleArt"), roleEmoji=$("#roleEmoji"), roleCap=$("#roleCap");

function buildRoles(){
  roleNav.innerHTML = CATALOG.groups.map(g => `
    <div class="feat-group" data-group="${esc(g.id)}">
      <div class="feat-group-label">${esc(g.title)}</div>
      ${g.features.map(f => `
        <button class="feat-item" data-feat="${esc(f.id)}"
          data-search="${esc((f.title+" "+f.company+" "+f.period+" "+f.summary+" "+f.notes.join(" ")+" "+g.title).toLowerCase())}">${esc(f.title)}</button>`).join("")}
    </div>`).join("") + `<div class="feat-empty" hidden>No roles match.</div>`;
  $$(".feat-item", roleNav).forEach(b =>
    b.addEventListener("click", () => selectRole(b.dataset.feat)));
  roleCount.textContent = `${ROLES.size}/${ROLES.size}`;
}
function selectRole(id){
  const hit = ROLES.get(id); if (!hit) return;
  const { f, g } = hit;
  roleEyebrow.textContent = g.title;
  roleTitle.textContent = f.title;
  roleDesc.textContent = f.summary;
  roleChips.innerHTML =
    `<span class="chip hot">${esc(f.energy)}</span>` +
    `<span class="chip">${esc(f.company)}</span>` +
    `<span class="chip tnum">${esc(f.period)}</span>` +
    (f.badge ? `<span class="chip live">${esc(f.badge)}</span>` : "");
  roleBlocks.innerHTML =
    `<ul class="checklist">${f.notes.map(n =>
      `<li><svg class="gi"><use href="#i-check"/></svg><span>${rich(n)}</span></li>`).join("")}</ul>`;
  roleArt.className = `feat-art grad-${f.tint}`;
  if (f.logo) roleEmoji.innerHTML = `<img src="${esc(f.logo)}" alt="${esc(f.company)} logo">`;
  else roleEmoji.textContent = f.symbol;
  roleCap.textContent = `${f.company} · ${f.period}`;
  $$(".feat-item", roleNav).forEach(b => {
    const on = b.dataset.feat === id;
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current","true"); else b.removeAttribute("aria-current");
  });
}
OS.ROLES = ROLES; OS.selectRole = id => { openWin("experience"); selectRole(id); };
const normalizeSearch = v => String(v||"").normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").toLowerCase();
roleSearch.addEventListener("input", () => {
  const q = normalizeSearch(roleSearch.value.trim());
  let visible = 0;
  $$(".feat-group", roleNav).forEach(grp => {
    let gv = 0;
    $$(".feat-item", grp).forEach(it => {
      const show = !q || normalizeSearch(it.dataset.search).includes(q);
      it.hidden = !show; if (show) gv++;
    });
    grp.hidden = gv === 0; visible += gv;
  });
  $(".feat-empty", roleNav).hidden = visible !== 0;
  roleCount.textContent = `${visible}/${ROLES.size}`;
});

/* ── substack essay feed ── */
const FEED = (window.NIKKO_SUBSTACK_FEED || []);
let streamOn = true;
let feedIdx = 0;          // rotating index for the mini feed + featured card

/* 5s total for all 20 essays = 250ms stagger per row */
const FEED_STAGGER_MS = 240;
const msList=$("#msList"), popMs=$("#popMs"), popFeatured=$("#popFeatured");
function feedRowHTML(s, i){
  return `
    <li class="feed-row row-new" style="animation-delay:${i*FEED_STAGGER_MS}ms">
      <span class="ms-ico" aria-hidden="true">${s.ico}</span>
      <div class="ms-main">
        <div class="ms-head">${esc(s.h)}</div>
        <div class="ms-text">${esc(s.t)}</div>
        <div class="ms-meta">${esc(s.c)} · ${esc(s.d)}</div>
      </div>
      <a class="ms-go" href="${esc(s.u)}" target="_blank" rel="noopener" aria-label="Read: ${esc(s.h)}">
        <svg class="gi"><use href="#i-ext"/></svg></a>
    </li>`;
}
function renderFeed(){
  msList.innerHTML = FEED.map(feedRowHTML).join("");
  if (!streamOn) $$(".feed-row", msList).forEach(r => r.style.animation = "none");
}
function renderMini(){
  popMs.innerHTML = Array.from({length:4},(_,k)=>{
    const s = FEED[(feedIdx + k) % FEED.length];
    return `<li><a href="${esc(s.u)}" target="_blank" rel="noopener" title="${esc(s.h)}">
      <span class="mc-i">${s.ico}</span>
      <span class="mc-t"><b>${esc(s.h)}</b></span></a></li>`;
  }).join("");
}
function renderFeatured(){
  const s = FEED[feedIdx % FEED.length];
  popFeatured.innerHTML =
    `<span class="eyebrow">Featured</span>
     <div class="feat-h">${esc(s.h)}</div>
     <div class="feat-t">${esc(s.t)}</div>
     <a class="link feat-link" href="${esc(s.u)}" target="_blank" rel="noopener">Read the essay <svg class="gi"><use href="#i-ext"/></svg></a>`;
}
renderFeed();
renderMini();
renderFeatured();

/* streaming switch ⇄ live pill ⇄ rotation */
const streamSw=$("#streamSw"), streamLbl=$("#streamLbl"), livePill=$("#livePill");
streamSw.addEventListener("change", () => {
  streamOn = streamSw.checked;
  streamLbl.textContent = streamOn ? "Streaming" : "Paused";
  livePill.textContent = streamOn ? "● Live" : "◌ Paused";
  livePill.classList.toggle("warn", !streamOn);
  livePill.classList.toggle("on", streamOn);
  renderFeed();
});
if (!reduce){
  setInterval(() => {
    if (!streamOn) return;
    feedIdx = (feedIdx + 1) % FEED.length;
    renderMini();
    renderFeatured();
  }, 2600);
}

/* shuffle reorders the feed and replays the cascade */
$("#resetFeed").addEventListener("click", e => {
  flashBusy(e.currentTarget);
  setTimeout(() => {
    for (let i = FEED.length - 1; i > 0; i--){
      const j = (Math.random() * (i + 1)) | 0;
      [FEED[i], FEED[j]] = [FEED[j], FEED[i]];
    }
    renderFeed();
  }, reduce ? 30 : 300);
});

/* ── notes app ── */
/* content + sidebar live in apps.js; assets/notes.js and assets/desktop.js hold the text */

/* ── email panel (copy email instead of opening the mail app) ── */
const emailPanel=$("#emailPanel"), emailCopyBtn=$("#copyEmail"), copyMsg=$("#copyMsg");
const aboutEmailBox=$("#aboutEmail"), aboutCopyBtn=$("#aboutCopyEmail"), aboutCopyMsg=$("#aboutCopyMsg");
const aboutEmailBtn = $("[data-email-about]");
const EMAIL_TXT = "nikko.ong.roth@gmail.com";
let emailOpen = false;
async function copyText(text, btn, okMsg){
  try { await navigator.clipboard.writeText(text); }
  catch (err) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  flashBusy(btn);
  if (okMsg) okMsg.textContent = "Copied — see you in your inbox!";
}
function positionEmail(el){
  const r = el.getBoundingClientRect(), w = emailPanel.offsetWidth || 380;
  const left = clamp(r.left + r.width/2 - w/2, 8, innerWidth - w - 8);
  emailPanel.style.setProperty("--pop-left", left + "px");
  emailPanel.style.setProperty("--notch-x", clamp(r.left + r.width/2 - left, 16, w - 16) + "px");
}
function openEmailPanel(trigger){
  emailOpen = true; showElement(emailPanel);
  positionEmail(trigger);
  copyMsg.textContent = "Usually replies within a day or two.";
  emailCopyBtn.classList.remove("copied");
  emailCopyBtn.querySelector(".gi use").setAttribute("href", "#i-copy");
}
function closeEmailPanel(){
  if (!emailOpen) return;
  emailOpen = false;
  hideElement(emailPanel);
}
function resetAboutEmail(){
  aboutEmailBtn.hidden = false;
  aboutEmailBox.hidden = true;
  aboutCopyMsg.textContent = "Usually replies within a day or two.";
}
/* floating popover trigger: Links menu */
$$("[data-email]").forEach(b => {
  b.addEventListener("click", e => {
    e.preventDefault();
    openEmailPanel(b);
  });
});
/* About panel: expand inline instead of floating */
if (aboutEmailBtn){
  aboutEmailBtn.addEventListener("click", () => {
    aboutEmailBtn.hidden = true;
    aboutEmailBox.hidden = false;
  });
}
aboutCopyBtn.addEventListener("click", e => {
  copyText($("#aboutEmailAddr").textContent, e.currentTarget, aboutCopyMsg);
});
emailCopyBtn.addEventListener("click", e => {
  copyText($("#emailAddr").textContent, e.currentTarget, copyMsg);
});
document.addEventListener("click", e => {
  if (emailOpen && !emailPanel.contains(e.target) && !e.target.closest("[data-email]"))
    closeEmailPanel();
});
addEventListener("resize", () => { if (emailOpen) closeEmailPanel(); });
OS.EMAIL = EMAIL_TXT;

/* ── wallpaper (picker UI lives in System Settings) ── */
const WALLPAPERS = [
  { id:"nyc",     name:"New York, Live", live:true },      /* drawn by scene.js */
  { id:"aurora",  name:"Aurora",  file:"wallpapers/aurora.svg"  },
  { id:"orbits",  name:"Orbits",  file:"wallpapers/orbits.svg"  },
  { id:"flow",    name:"Flow",    file:"wallpapers/flow.svg"    },
  { id:"liquid",  name:"Liquid",  file:"wallpapers/liquid.svg"  },
  { id:"planets", name:"Planets", file:"wallpapers/planets.svg" }
];
const wallpaperEl = $("#wallpaper");
let wallpaperId = null;
function applyWallpaper(id, persist){
  const w = WALLPAPERS.find(x => x.id === id) || WALLPAPERS[0];
  wallpaperId = w.id;
  wallpaperEl.style.backgroundImage = w.file ? `url("${w.file}")` : "";
  if (persist){ try { localStorage.setItem("no-wallpaper", w.id); } catch {} }
  OS.emit("wallpaper", w);
}
let savedWallpaper = null;
try { savedWallpaper = localStorage.getItem("no-wallpaper"); } catch {}
Object.assign(OS, { WALLPAPERS, applyWallpaper, wallpaperId:() => wallpaperId });

/* ── boot reveal ── */
buildRoles();
selectRole(CATALOG.groups[0].features[0].id);

function boot(){
  let done = false;
  applyWallpaper(savedWallpaper || "nyc");
  const go = () => {
    if (done) return; done = true;
    document.body.classList.remove("booting");
    OS.emit("ready");
    /* nikkoong.github.io/#projects deep-links straight to a window */
    const deep = location.hash.slice(1);
    if (REG[deep]) return openWin(deep, $(`.dock-item[data-win="${deep}"]`));
    if (OS.isPhone()) return;              /* phones land on the home screen */
    openWin("about", $("#brandBtn"));
    if (reduce) openWin("experience", $('[data-tip="Experience"]'));
    else setTimeout(() => openWin("experience", $('[data-tip="Experience"]')), 260);
  };
  /* first visit of a session gets the boot screen; it is skippable and never blocks for long */
  const screen = $("#bootScreen");
  if (reduce || !screen || document.documentElement.classList.contains("skip-boot")){
    screen?.remove();
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 300); /* fallback: never leave windows at opacity:0 if rAF is throttled */
    return;
  }
  const reveal = () => {
    if (done) return;
    try { sessionStorage.setItem("no-booted","1"); } catch {}
    screen.classList.add("done"); setTimeout(() => screen.remove(), 500);
    go();
  };
  screen.addEventListener("pointerdown", reveal);
  addEventListener("keydown", reveal, { once:true });
  setTimeout(reveal, 1500);
}
document.readyState === "loading"
  ? addEventListener("DOMContentLoaded", boot, { once:true })
  : boot();
})();
