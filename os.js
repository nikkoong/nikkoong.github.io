/* Nicholas Ong — desktop shell. Everything around the windows: menus, Control Center,
   notifications, Spotlight, Launchpad, Mission Control, desktop icons, stickies,
   lock/sleep/power, sound, secrets, and one resident bee.
   Loads after app.js (window manager) and scene.js (sky + weather). */
(() => {
"use strict";
const OS = window.OS, { $, $$, clamp, esc, reduce, REG, load, save } = OS;
const DATA = window.NIKKO_DESKTOP, desktop = $("#desktop");
const use = id => `<use href="#${id}"/>`, gi = id => `<svg class="gi">${use("i-"+id)}</svg>`;
const pick = a => a[Math.random()*a.length|0];

/* ── app registry (Launchpad, Spotlight, phone home screen, menus) ── */
const APPS = OS.APPS = [
  ["about","About","i-app-about","bio contact nicholas nikko"], ["experience","Experience","i-app-exp","jobs resume cv roles work"],
  ["projects","Projects","i-app-proj","builds apps games"], ["skills","Skills","i-app-skills","stack"],
  ["writing","Writing","i-app-writing","papers books patents"], ["activity","Feed","i-app-activity","essays substack blog"],
  ["notes","Notes","i-app-notes","text"], ["mail","Mail","i-app-mail","email contact hire message"],
  ["calendar","Calendar","i-app-calendar","events schedule date"], ["music","Music","i-app-music","bagpipe songs audio"],
  ["safari","Safari","i-app-safari","browser web"], ["terminal","Terminal","i-app-terminal","shell zsh command line"],
  ["finder","Finder","i-app-finder","files folders"], ["calculator","Calculator","i-app-calculator","math cabbages"],
  ["monitor","Activity Monitor","i-app-monitor","processes cpu force quit"], ["settings","System Settings","i-app-settings","preferences wallpaper accent"],
  ["secrets","Secrets","i-app-secrets","easter eggs achievements"], ["mac","About This Nikko","i-app-mac","version specs"]
].map(([id,name,icon,kw]) => ({ id, name, icon, kw }));
const appName = id => APPS.find(a => a.id === id)?.name;
const calIcon = () => { const d = new Date(); return `<span class="cal-ic di-app"><small>${d.toLocaleDateString("en-US",{weekday:"short"})}</small><b>${d.getDate()}</b></span>`; };
const appIcon = OS.appIcon = a => a.id === "calendar" ? calIcon() : `<svg viewBox="0 0 64 64" class="di-app">${use(a.icon)}</svg>`;

/* ── sound: one context, created on the first gesture that needs it ── */
let ac = null, master = null, volume = load("no-volume", 60);
OS.audio = () => {
  if (!ac){
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C(); master = ac.createGain(); master.gain.value = (volume/100)**2;
    const lim = ac.createDynamicsCompressor(); master.connect(lim); lim.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume();
  return { ac, out:master };
};
OS.volume = v => { if (v == null) return volume; volume = v; save("no-volume", v);
  if (master) master.gain.setTargetAtTime((v/100)**2, ac.currentTime, .02);
  $$("#ccVol,#muVol").forEach(i => { i.value = v; }); OS.fillRanges?.(); };
function tone(freq, at, dur, gain=.12, type="sine"){
  const a = OS.audio(); if (!a) return;
  const o = a.ac.createOscillator(), g = a.ac.createGain(), t = a.ac.currentTime + at;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+.008);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.connect(g).connect(a.out); o.start(t); o.stop(t+dur+.05);
}
function noise(dur, freq, gain=.2, grains=0){
  const a = OS.audio(); if (!a) return;
  const n = a.ac.sampleRate*dur|0, buf = a.ac.createBuffer(1,n,a.ac.sampleRate), d = buf.getChannelData(0);
  for (let i=0;i<n;i++) d[i] = (Math.random()*2-1)*(1-i/n)*(grains ? (Math.random() < grains ? 1 : .08) : 1);
  const s = a.ac.createBufferSource(), f = a.ac.createBiquadFilter(), g = a.ac.createGain();
  s.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = .7; g.gain.value = gain;
  s.connect(f).connect(g).connect(a.out); s.start();
}
const sfx = OS.sfx = {
  pop:() => tone(660,0,.12,.07), chime:() => [174.6,220,261.6,349.2,523.3].forEach(f => tone(f,0,2.6,.07,"triangle")),
  unlock:() => [659,784,988,1319].forEach((f,i) => tone(f,i*.07,.5,.06,"triangle")),
  beep:() => { tone(330,0,.22,.1,"triangle"); tone(247,.09,.3,.1,"triangle"); },
  crumple:() => noise(.55,2600,.55,.05), whoosh:() => noise(.5,900,.3), slam:() => { noise(.25,180,.9); tone(70,0,.35,.4); }
};

/* ── secrets ── */
let found = new Set(load("no-secrets", []));
function paintSecrets(){
  const n = DATA.secrets.filter(s => found.has(s.id)).length, all = DATA.secrets.length;
  $("#secretCount").textContent = `${n}/${all}`;
  $("#secHead").textContent = n === all ? "All of them. Email Nikko; you two should talk." : `${n} of ${all} found`;
  $("#secBar").style.width = n/all*100 + "%";
  $("#secList").innerHTML = DATA.secrets.map(s => found.has(s.id)
    ? `<li class="got"><i>${s.icon}</i><span><b>${esc(s.name)}</b><small>Found</small></span></li>`
    : `<li><i>?</i><span><b>Locked</b><small>${esc(s.hint)}</small></span></li>`).join("");
}
OS.unlock = id => {
  const s = DATA.secrets.find(x => x.id === id); if (!s || found.has(id)) return;
  found.add(id); save("no-secrets", [...found]); paintSecrets(); sfx.unlock();
  notify({ icon:s.icon, title:`Secret found: ${s.name}`, body:`${found.size} of ${DATA.secrets.length}. The rest are in Help → Secrets.`, win:"secrets" });
};
OS.on("secret", OS.unlock); paintSecrets();

/* ── notifications ── */
const history = []; let focusMode = false;
function notify(n){
  history.unshift({ ...n, at:new Date() }); history.length = Math.min(history.length, 12);
  if (focusMode) return;
  const el = document.createElement("div"); el.className = "toast"; el.innerHTML = noteHTML(n);
  const bye = () => { clearTimeout(tm); hide(el); };
  const hide = x => { x.classList.add("out"); setTimeout(() => x.remove(), reduce ? 0 : 280); };
  $("button.t-main", el).addEventListener("click", () => { bye(); runNote(n); });
  $(".t-x", el).addEventListener("click", bye);
  const tm = setTimeout(bye, n.sticky ? 14000 : 6500);
  $("#toasts").append(el); while ($("#toasts").children.length > 3) $("#toasts").firstChild.remove();
}
OS.notify = notify;
const noteHTML = n => `<button class="t-main"><i>${n.icon}</i><span><b>${esc(n.title)}</b><small>${esc(n.body)}</small></span></button><button class="t-x" aria-label="Dismiss">×</button>`;
const runNote = n => { if (n.win) OS.openWin(n.win); if (n.url) window.open(n.url, "_blank", "noopener"); n.act?.(); };

/* ── small surfaces: open one, close the rest ── */
const surfaces = {};
function surface(name, el, { open, close, trigger } = {}){
  surfaces[name] = { el, isOpen:false,
    show(){ Object.values(surfaces).forEach(s => s !== this && s.hide()); if (this.isOpen) return;
      this.isOpen = true; this.back = document.activeElement; OS.showElement(el); trigger?.setAttribute("aria-expanded","true"); open?.(); },
    hide(){ if (!this.isOpen) return; this.isOpen = false; trigger?.setAttribute("aria-expanded","false");
      if (el.contains(document.activeElement)) this.back?.focus?.({preventScroll:true}); OS.hideElement(el); close?.(); },
    toggle(){ this.isOpen ? this.hide() : this.show(); } };
  return surfaces[name];
}
/* Escape peels overlays off before the window manager sees the key */
addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  const s = Object.values(surfaces).filter(x => x.isOpen).pop(); if (!s) return;
  e.preventDefault(); e.stopImmediatePropagation(); s.hide();
}, true);
document.addEventListener("pointerdown", e => {
  Object.values(surfaces).forEach(s => { if (s.isOpen && !s.el.contains(e.target) && !e.target.closest("[data-act]")) s.hide(); });
}, true);

/* ── Control Center ── */
const ccPanel = $("#ccPanel");
const cc = surface("cc", ccPanel, { trigger:$("#ccBtn"), open(){
  const w = ccPanel.offsetWidth; ccPanel.style.setProperty("--pop-left", innerWidth - w - 8 + "px");
  paintAp(); } });
const paintAp = () => { $("#apLabel").textContent = document.documentElement.dataset.appearance === "light" ? "Light" : "Dark"; };
OS.on("appearance", paintAp);
const toggles = {
  wifi:on => { $("#wifiBtn").classList.toggle("off", !on); return on ? "The Hive" : (notify({ icon:"📡", title:"Wi-Fi is off", body:"Nothing happened. This site is static HTML and it's proud of it." }), "Off"); },
  bt:on => on ? "Bagpipes" : "Off",
  bee:on => { bee.set(on); return on ? "One bee" : "No bees"; },
  focus:on => { focusMode = on; $("#clock").classList.toggle("focusing", on); return on ? "Deep Work" : "Off"; }
};
$$("[data-toggle]", ccPanel).forEach(b => b.addEventListener("click", () => {
  const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
  $("small", b).textContent = toggles[b.dataset.toggle](on); sfx.pop();
}));
$("#ccBright").addEventListener("input", e => { $("#dimmer").style.opacity = (100 - e.target.value)/100; });
$("#ccVol").value = volume;
$("#ccVol").addEventListener("input", e => OS.volume(+e.target.value));
$("#ccVol").addEventListener("change", sfx.pop);

/* ── Notification Center ── */
const nc = surface("nc", $("#ncPanel"), { open(){
  const d = new Date();
  $("#ncPanel").innerHTML = `<div class="nc-date"><b>${d.toLocaleDateString("en-US",{weekday:"long"})}</b><span>${d.toLocaleDateString("en-US",{month:"long",day:"numeric"})}</span></div>` +
    (history.length ? history.map((n,i) => `<div class="toast" data-i="${i}">${noteHTML(n)}</div>`).join("") + `<button class="btn-sub" id="ncClear">Clear All</button>`
      : `<p class="nc-empty">No notifications.<br>Enjoy it. This never happens at work.</p>`) +
    `<button class="btn-sub" data-act="widgets">Edit Widgets…</button>`;
  $$(".toast", $("#ncPanel")).forEach(t => { const n = history[t.dataset.i];
    $(".t-main", t).addEventListener("click", () => { nc.hide(); runNote(n); });
    $(".t-x", t).addEventListener("click", () => { history.splice(history.indexOf(n),1); t.remove(); }); });
  $("#ncClear")?.addEventListener("click", () => { history.length = 0; nc.hide(); });
} });

/* ── the battery is a block of ice: freeze at night, melt through the afternoon peak ── */
OS.ice = () => {
  const h = OS.nycHour(), charging = h >= 22 || h < 7;
  const k = charging ? ((h + 2) % 24)/9 : 1 - (h - 7)/15;
  return { pct:Math.round(18 + 82*clamp(k,0,1)), charging };
};
function paintBattery(){ const { pct, charging } = OS.ice();
  $("#battPct").textContent = pct + "%"; $("#battFill").style.width = pct + "%"; $("#battery").classList.toggle("charging", charging); }
OS.on("scene", paintBattery); paintBattery(); setInterval(paintBattery, 60000);

/* ── menus ── */
const item = (label, attrs="", key="") => `<button class="menu-item" role="menuitem" ${attrs}>${label}${key ? `<kbd class="mi-key">${key}</kbd>` : ""}</button>`;
const sep = `<div class="menu-sep"></div>`;
OS.on("focus", id => { $("#appMenuBtn").textContent = id ? appName(id) : "Nikko Ong"; });
OS.on("menu", () => {
  const id = OS.activeId(), none = id ? "" : "disabled";
  $("#appMenu").innerHTML = id
    ? item(`About ${esc(appName(id))}`,`data-act="about-app"`) + sep + item("Settings…",`data-win="settings"`) + sep +
      item(`Hide ${esc(appName(id))}`,`data-act="min"`) + item(`Quit ${esc(appName(id))}`,`data-act="close"`)
    : item("About Nikko",`data-win="about"`) + item("Write to Nikko…",`data-win="mail"`) + sep + item("Empty Trash…",`data-act="empty-trash"`);
  $("#windowMenu").innerHTML = item("Minimize",`data-act="min" ${none}`,"Esc") + item("Zoom",`data-act="zoom" ${none}`) + item("Close",`data-act="close" ${none}`) + sep +
    item("Tile to Left",`data-act="tile-left" ${none}`) + item("Tile to Right",`data-act="tile-right" ${none}`) + item("Tile Everything",`data-act="tile-all" ${none}`) + sep +
    (Object.values(REG).filter(s => s.open).map(s => item((s.id === id ? "✓ " : s.min ? "◇ " : "&emsp;") + esc(appName(s.id)),`data-win="${s.id}"`)).join("") || item("No windows","disabled"));
});

/* ── every [data-act] in the document lands here ── */
const act = OS.act = {
  cc:() => cc.toggle(), nc:() => nc.toggle(), spotlight:() => spot.toggle(), launchpad:() => pad.toggle(), mission:() => mission(),
  battery(){ const { pct, charging } = OS.ice(), done = charging ? 7 : 22, h = OS.nycHour(), left = ((done - h + 24) % 24);
    notify({ icon:"🧊", title:`Ice battery: ${pct}%`, body:charging ? `Freezing water on cheap off-peak power. Full in about ${Math.ceil(left)}h.` : `Melting ice instead of running the AC. Lasts about ${Math.ceil(left)}h more.`, url:"https://www.icebreakerenergy.com/" }); },
  appearance:() => OS.toggleAppearance(), wallpaper:() => { cc.hide(); OS.settings?.("wallpaper"); }, widgets:() => { nc.hide(); OS.settings?.("widgets"); },
  help:() => OS.openNote?.("keys"), sticky:() => addSticky(), cleanup:cleanUp,
  fullscreen:() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}),
  saver:() => { cc.hide(); saver(); }, lock:() => lock(),
  restart:() => ask("Are you sure you want to restart?", "Your windows will be put away. The bee will be fine.", [["Restart",() => power(true)],["Cancel"]]),
  shutdown:() => ask("Are you sure you want to shut down?", "Nikko will remain available by email.", [["Shut Down",() => power(false)],["Cancel"]]),
  min:() => OS.activeId() && OS.minimizeWin(OS.activeId()), close:() => OS.activeId() && OS.closeWin(OS.activeId()),
  zoom:() => OS.activeId() && OS.zoomWin(REG[OS.activeId()].el),
  "tile-left":() => OS.activeId() && OS.tileWin(OS.activeId(),"left"), "tile-right":() => OS.activeId() && OS.tileWin(OS.activeId(),"right"),
  "tile-all"(){ const w = OS.visibleWins().slice(0,4), z = [["full"],["left","right"],["left","tr","br"],["tl","tr","bl","br"]][w.length-1];
    w.map((s,i) => [s.id,z[i]]).reverse().forEach(([id,zone]) => OS.tileWin(id,zone)); },
  "about-app"(){ const id = OS.activeId(); ask(appName(id), id === "terminal" ? "zsh, more or less. Mostly less." : "Hand-written HTML, CSS and JavaScript. No framework was harmed, or used.", [["OK"]]); },
  "finder-home":() => OS.finder?.("Home"), trash:() => OS.finder?.("Trash"), "empty-trash":() => OS.emptyTrash?.(),
  donotopen:() => ask("“Do Not Open” can’t be opened because you were told not to.", "This computer cannot verify that the folder is free of bees.", [["Move Along"],["Open Anyway",() => { OS.unlock("swarm"); swarm(); }]])
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled || b._dragged) return;
  if (b.closest(".dropdown,.popover,.nc,.ctx") || !b.closest("a")) act[b.dataset.act]?.();
});

/* ── alert ── */
const alertS = surface("alert", $("#alertWrap"));
function ask(title, body, buttons){
  $("#alT").textContent = title; $("#alP").textContent = body;
  $("#alB").innerHTML = buttons.map((b,i) => `<button class="${i ? "btn-sub" : "btn-primary"}">${esc(b[0])}</button>`).join("");
  $$("#alB button").forEach((b,i) => b.addEventListener("click", () => { alertS.hide(); buttons[i][1]?.(); }));
  alertS.show(); sfx.beep(); $("#alB button").focus();
}
OS.ask = ask;

/* ── Quick Look: text, links, PDFs ── */
const ql = surface("ql", $("#ql"), { close(){ $("#ql iframe")?.remove(); } });
OS.quickLook = f => {
  const body = f.pdf ? `<iframe src="${esc(f.pdf)}" title="${esc(f.name)}"></iframe>` : f.text ? `<pre>${esc(f.text)}</pre>`
    : `<div class="ql-card"><i>${f.iconHTML || esc(f.icon || "📄")}</i><b>${esc(f.name)}</b><p>${esc(f.desc || "")}</p></div>`;
  const url = f.pdf || f.url;
  $("#ql").innerHTML = `<div class="ql-bar"><button class="t-x" aria-label="Close">×</button><b>${esc(f.name)}</b><span class="flex-sp"></span>${url ? `<a class="btn-sub" href="${esc(url)}" target="_blank" rel="noopener">Open ${gi("ext")}</a>` : ""}</div>${body}`;
  $("#ql").classList.toggle("wide", !!f.pdf);
  $("#ql .t-x").addEventListener("click", () => ql.hide()); ql.show(); $("#ql .t-x").focus();
};
OS.quickLookOpen = () => ql.isOpen;

/* ── arithmetic + Bessel, shared by Spotlight, Calculator and Terminal. A parser, never eval. ── */
OS.bessel = (n,x) => { let s = 0; const N = 64; for (let k=0;k<N;k++){ const t = Math.PI*(k+.5)/N; s += Math.cos(n*t - x*Math.sin(t)); } return s/N; };
OS.calc = src => {
  const tk = String(src).toLowerCase().replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/,(?=\d{3})/g,"").match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]\w*|[-+*/^()%,]/g) || [];
  if (tk.join("") !== String(src).toLowerCase().replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/,(?=\d{3})/g,"").replace(/\s/g,"")) return NaN;
  let i = 0; const eat = c => tk[i] === c && ++i;
  const F = { sqrt:Math.sqrt, sin:Math.sin, cos:Math.cos, tan:Math.tan, ln:Math.log, log:Math.log10, exp:Math.exp, abs:Math.abs, j0:x => OS.bessel(0,x), j1:x => OS.bessel(1,x), j2:x => OS.bessel(2,x) };
  const atom = () => { const t = tk[i++]; if (t === undefined) return NaN;
    if (t === "("){ const v = sum(); return eat(")") ? v : NaN; } if (t === "-") return -pow(); if (t === "+") return pow();
    if (t === "pi" || t === "π") return Math.PI; if (t === "e") return Math.E;
    if (F[t]){ if (!eat("(")) return NaN; const v = sum(); return eat(")") ? F[t](v) : NaN; } return /^[\d.]/.test(t) ? +t : NaN; };
  const post = () => { let v = atom(); while (eat("%")) v /= 100; return v; };
  const pow = () => { const v = post(); return eat("^") ? v ** pow() : v; };
  const mul = () => { let v = pow(); for (;;){ if (eat("*")) v *= pow(); else if (eat("/")) v /= pow(); else return v; } };
  const sum = () => { let v = mul(); for (;;){ if (eat("+")) v += mul(); else if (eat("-")) v -= mul(); else return v; } };
  const v = sum(); return i === tk.length ? v : NaN;
};
OS.fmt = n => Number.isFinite(n) ? (Math.abs(n) >= 1e15 || (n && Math.abs(n) < 1e-6) ? n.toExponential(5) : (+n.toPrecision(12)).toLocaleString("en-US",{maximumFractionDigits:8})) : "Error";
OS.cabbages = w => { const c = w*DATA.cabbagesPerWatt; return { n:c, kg:c*DATA.kgPerCabbage }; };

/* ── Spotlight ── */
let index = null, results = [], sel = 0;
function buildIndex(){
  const out = APPS.map(a => ({ kind:"Apps", title:a.name, sub:"Application", iconHTML:appIcon(a), kw:a.kw, run:() => OS.openWin(a.id), w:3 }));
  OS.ROLES.forEach(({ f, g }) => out.push({ kind:"Experience", title:f.title, sub:`${f.company} · ${f.period}`, icon:f.symbol, kw:`${f.company} ${g.title} ${f.summary} ${f.notes.join(" ")}`, run:() => OS.selectRole(f.id), w:2 }));
  $$(".proj-card").forEach(c => out.push({ kind:"Projects", title:$("h3",c).textContent, sub:$(".chip",c).textContent, icon:$(".proj-ico",c).textContent, kw:$("p",c).textContent,
    run(){ OS.openWin("projects"); c.scrollIntoView({ block:"center", behavior:reduce ? "auto" : "smooth" }); c.classList.add("flash"); setTimeout(() => c.classList.remove("flash"), 1600); }, w:2 }));
  $$(".pub-card").forEach(c => out.push({ kind:"Publications", title:$("h3",c).textContent, sub:$("p",c).textContent, icon:"📄", kw:"", run(){ OS.openWin("writing"); c.scrollIntoView({ block:"center" }); }, w:1.5 }));
  (window.NIKKO_SUBSTACK_FEED||[]).forEach(s => out.push({ kind:"Essays", title:s.h, sub:`${s.c} · ${s.d}`, icon:s.ico, kw:s.t, url:s.u, w:1 }));
  $$(".pill-s").forEach(p => out.push({ kind:"Skills", title:p.textContent, sub:"Skill", icon:"⚡️", kw:"", run:() => OS.openWin("skills"), w:1.2 }));
  [["Toggle Dark Mode","🌗","appearance","light theme"],["Start Screen Saver","🍞","saver","sleep toasters"],["Lock Screen","🔒","lock",""],["Mission Control","🪟","mission","expose windows"],
   ["New Sticky Note","🟨","sticky","memo"],["Change Wallpaper","🏙️","wallpaper","background"],["Empty Trash","🗑️","empty-trash",""],["Clean Up Desktop","🧹","cleanup",""]]
    .forEach(([t,i,a,k]) => out.push({ kind:"Actions", title:t, sub:"System", icon:i, kw:k, run:act[a], w:1.4 }));
  return out;
}
function instant(q){
  const w = q.match(/^([\d.,]+)\s*(k?w|kilowatts?|watts?)(?:\s+(?:in|to|as)\s+cabbages?)?\s*$/i);
  if (w){ const watts = parseFloat(w[1].replace(/,/g,""))*(/^k/i.test(w[2]) ? 1000 : 1); if (Number.isFinite(watts)){ const c = OS.cabbages(watts);
    return { kind:"Conversion", title:`${OS.fmt(Math.round(c.n))} cabbages`, sub:`${OS.fmt(watts)} W of fermenting cabbage ≈ ${OS.fmt(Math.round(c.kg))} kg. Read the essay.`, icon:"🥬", cpw:true, url:"https://nikkoong.substack.com/p/why-you-should-want-to-use-sauerkraut" }; } }
  const c = q.match(/^([\d.,]+)\s*cabbages?$/i);
  if (c){ const v = parseFloat(c[1].replace(/,/g,"")); return { kind:"Conversion", title:`${OS.fmt(+(v/DATA.cabbagesPerWatt).toPrecision(4))} watts`, sub:`from ${OS.fmt(v)} cabbages, fermenting politely`, icon:"🥬", cpw:true, run(){} }; }
  if (/[-+*/^(%×÷]/.test(q) && /\d/.test(q)){ const v = OS.calc(q); if (Number.isFinite(v)) return { kind:"Calculator", title:OS.fmt(v), sub:q, icon:"🧮", run:() => OS.openWin("calculator") }; }
}
function search(q){
  q = q.trim(); const t = q.toLowerCase().split(/\s+/).filter(Boolean);
  index ??= buildIndex();
  if (!t.length) return index.filter(x => ["about","experience","projects","mail","terminal"].some(id => x.title === appName(id)));
  const hits = index.map(x => { const title = x.title.toLowerCase(), all = `${title} ${x.sub} ${x.kw} ${x.kind}`.toLowerCase(); let s = 0;
    for (const w of t){ if (title.startsWith(w)) s += 9; else if (title.includes(" "+w)) s += 6; else if (title.includes(w)) s += 3; else if (all.includes(" "+w)) s += 1.6; else if (w.length > 2 && all.includes(w)) s += .6; else return null; }
    return { x, s:s*x.w }; }).filter(Boolean).sort((a,b) => b.s - a.s).slice(0,9).map(h => h.x);
  const now = instant(q); if (now) return now.cpw ? [now] : [now, ...hits];
  return hits.length ? hits : [{ kind:"Web", title:`Ask Nikko about “${q}”`, sub:"Compose an email", icon:"✉️", run:() => OS.compose?.(`Question about ${q}`) }];
}
function paintSpot(){
  results = search($("#spotIn").value); sel = 0;
  const typed = $("#spotIn").value.trim(); let last = "";
  $("#spotList").innerHTML = results.map((r,i) => { const head = typed ? (i === 0 ? "Top Hit" : r.kind) : "Suggestions", h = head !== last ? `<div class="spot-h">${head}</div>` : ""; last = head;
    return `${h}<div class="spot-it" role="option" id="sp${i}" data-i="${i}" aria-selected="${!i}"><i>${r.iconHTML || esc(r.icon)}</i><span><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></span>${r.url ? gi("ext") : ""}</div>`; }).join("");
  $("#spotIn").setAttribute("aria-activedescendant","sp0");
  if (results[0]?.cpw) OS.unlock("cpw");
}
const spot = surface("spot", $("#spot"), { open(){ $("#spotIn").value = ""; paintSpot(); $("#spotIn").focus(); } });
function runSpot(i){ const r = results[i]; if (!r) return; spot.hide(); r.url ? window.open(r.url,"_blank","noopener") : r.run(); }
/* phones have no keyboard until a field is focused, so Spotlight hears the magic words too */
$("#spotIn").addEventListener("input", e => { const v = e.target.value.trim().toLowerCase(); if (Object.hasOwn(MAGIC, v) && OS.isPhone()){ spot.hide(); OS.goHome?.(); return void magic(v); } paintSpot(); });
$("#spotIn").addEventListener("keydown", e => {
  if (e.key === "Enter"){ e.preventDefault(); return runSpot(sel); }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
  $$(".spot-it").forEach((n,i) => n.setAttribute("aria-selected", i === sel)); $("#sp"+sel).scrollIntoView({ block:"nearest" });
  $("#spotIn").setAttribute("aria-activedescendant","sp"+sel);
});
$("#spotList").addEventListener("click", e => { const it = e.target.closest(".spot-it"); if (it) runSpot(+it.dataset.i); });

/* ── Launchpad, and the same grid as a phone home screen ── */
const tile = a => `<button class="lp-app" data-app="${a.id}" data-n="${esc((a.name+" "+a.kw).toLowerCase())}">${appIcon(a)}<span>${esc(a.name)}</span></button>`;
$("#launchpad").innerHTML = `<label class="lp-search">${gi("search")}<input id="lpIn" placeholder="Search" aria-label="Search apps" autocomplete="off" spellcheck="false"></label><div class="lp-grid">${APPS.map(tile).join("")}</div>`;
$("#home").innerHTML = `<div class="home-card"><span class="di-big grad-about">NO</span><div><h2>Nicholas Ong</h2><p>Group PM, AI &amp; Data Platforms at Capital One</p></div></div><div class="lp-grid">${APPS.map(tile).join("")}</div>`;
const pad = surface("launchpad", $("#launchpad"), { open(){ $("#lpIn").value = ""; $("#lpIn").dispatchEvent(new Event("input")); if (!OS.isPhone()) $("#lpIn").focus(); } });
[$("#launchpad"), $("#home")].forEach(g => g.addEventListener("click", e => {
  if (e.target.closest(".home-card")) return OS.openWin("about");
  const a = e.target.closest(".lp-app"); if (a){ pad.hide(); OS.openWin(a.dataset.app); } else if (!e.target.closest(".lp-search")) pad.hide(); }));
$("#lpIn").addEventListener("input", e => { const q = e.target.value.toLowerCase().trim(); $$("#launchpad .lp-app").forEach(a => a.hidden = !a.dataset.n.includes(q)); });
$("#lpIn").addEventListener("keydown", e => { if (e.key === "Enter") $("#launchpad .lp-app:not([hidden])")?.click(); });

/* ── Mission Control: spread every window, click one to pick it ── */
let exposed = false;
function mission(){
  if (exposed) return endMission();
  const wins = OS.visibleWins(); if (!wins.length || OS.isPhone()) return pad.show();
  Object.values(surfaces).forEach(s => s.hide()); exposed = true;
  document.body.classList.add("exposed"); $("#mission").hidden = false;
  const cols = Math.ceil(Math.sqrt(wins.length*innerWidth/innerHeight*.8)), rows = Math.ceil(wins.length/cols), cw = (innerWidth-80)/cols, ch = (innerHeight-190)/rows;
  wins.forEach((s,i) => { const el = s.el, r = i/cols|0, inRow = Math.min(cols, wins.length - r*cols), c = i%cols;
    const k = Math.min((cw-36)/el.offsetWidth, (ch-36)/el.offsetHeight, 1), cx = innerWidth/2 + (c - (inRow-1)/2)*cw, cy = 84 + ch*(r+.5);
    el.style.animation = "none"; el.style.transform = `translate(${cx - el.offsetLeft - el.offsetWidth/2}px,${cy - el.offsetTop - el.offsetHeight/2}px) scale(${k})`; });
}
function endMission(id){
  if (!exposed) return; exposed = false; document.body.classList.remove("exposed"); $("#mission").hidden = true;
  Object.values(REG).forEach(s => s.el.style.transform = ""); if (id) OS.openWin(id);
}
addEventListener("pointerdown", e => { if (!exposed || e.target.closest("[data-act=mission]")) return; e.preventDefault(); e.stopImmediatePropagation(); endMission(e.target.closest(".window")?.id.slice(4)); }, true);

/* ── global keys ── */
addEventListener("keydown", e => {
  if (exposed && e.key === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); return endMission(); }
  const typing = e.target.matches?.("input,textarea,[contenteditable]");
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" || e.key === "/" && !typing && !surfaces.launchpad.isOpen){ e.preventDefault(); spot.toggle(); }
  else if (e.key === "F3"){ e.preventDefault(); mission(); } else if (e.key === "F4" && !e.altKey){ e.preventDefault(); pad.toggle(); }
}, true);

/* ── context menus ── */
const ctx = surface("ctx", $("#ctx"));
function menuAt(x, y, items){
  $("#ctx").innerHTML = items.map(i => i ? `<button class="menu-item" role="menuitem">${esc(i[0])}</button>` : sep).join("");
  const fns = items.filter(Boolean); $$("#ctx .menu-item").forEach((b,i) => b.addEventListener("click", () => { ctx.hide(); fns[i][1](); }));
  ctx.isOpen = false; ctx.show(); const m = $("#ctx");
  m.style.left = clamp(x, 6, innerWidth - m.offsetWidth - 6) + "px"; m.style.top = clamp(y, 40, innerHeight - m.offsetHeight - 6) + "px";
}
OS.menuAt = menuAt;
desktop.addEventListener("contextmenu", e => {
  if (e.target.closest("input,textarea,[contenteditable],iframe") || String(getSelection())) return;
  const d = e.target.closest(".dock-item"), w = e.target.closest(".widget"), ic = e.target.closest(".desk-icon"), a = e.target.closest("a[href]");
  if (e.target.closest(".window") && !e.target.closest(".win-titlebar") || a && !ic && !d) return;
  e.preventDefault();
  if (d?.dataset.win){ const id = d.dataset.win, s = REG[id];
    return menuAt(e.clientX, e.clientY - 150, [[s.open && !s.min ? "Show" : "Open",() => OS.openWin(id)], ["Show All Windows",mission], null, ["Dock Settings…",() => OS.settings("dock")], ...(s.open ? [null,["Quit",() => OS.closeWin(id)]] : [])]); }
  if (d?.id === "dockTrash") return menuAt(e.clientX, e.clientY - 80, [["Open",act.trash], ["Empty Trash…",act["empty-trash"]]]);
  if (d) return menuAt(e.clientX, e.clientY - 60, [["Open",() => d.click()], ["Dock Settings…",() => OS.settings("dock")]]);
  if (w) return menuAt(e.clientX, e.clientY, [[`Remove “${w.getAttribute("aria-label")}”`,() => OS.toggleWidget(w.dataset.w,false)], null, ["Edit Widgets…",act.widgets], ["Reset Widget Layout",() => OS.resetWidgets()]]);
  if (ic) return menuAt(e.clientX, e.clientY, [["Open",() => ic.click()], ["Get Info",() => OS.quickLook({ name:$(".desk-label",ic).textContent, iconHTML:$("svg",ic).outerHTML, desc:ic.href || (ic.dataset.act === "donotopen" ? "Size: 1 swarm. Kind: Folder (buzzing)." : "Kind: Volume. Capacity: 1.2 EB."), url:ic.href })], null, ["Clean Up",cleanUp]]);
  menuAt(e.clientX, e.clientY, [["New Sticky Note",() => addSticky(e.clientX, e.clientY)], ["New Email to Nikko",() => OS.openWin("mail")], null, ["Change Wallpaper…",act.wallpaper], ["Edit Widgets…",act.widgets], ["Clean Up",cleanUp], null, ["Toggle Dark Mode",OS.toggleAppearance], ["Release a Cabbage",() => rain(["🥬"],1)]]);
});

/* ── drag helper shared by icons, stickies and widgets ── */
OS.draggable = (el, { handle=el, onDrop, grid=0 } = {}) => handle.addEventListener("pointerdown", e => {
  if (e.button || OS.isPhone() || e.target.closest("input,textarea,button:not(.desk-icon),[data-nodrag]")) return;
  const r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY; let moved = false;
  const move = v => { if (!moved && Math.hypot(v.clientX-sx, v.clientY-sy) < 5) return;
    if (!moved){ moved = el._dragged = true; el.classList.add("lifted"); el.style.cssText += `;position:fixed;right:auto;bottom:auto;width:${r.width}px`; }
    el.style.left = clamp(r.left+v.clientX-sx, 0, innerWidth-r.width) + "px"; el.style.top = clamp(r.top+v.clientY-sy, 38, innerHeight-r.height) + "px"; };
  const up = () => { removeEventListener("pointermove",move); removeEventListener("pointerup",up); removeEventListener("pointercancel",up); el.classList.remove("lifted"); if (!moved) return;
    if (grid){ el.style.left = Math.round((parseFloat(el.style.left)-14)/grid)*grid+14 + "px"; el.style.top = Math.round((parseFloat(el.style.top)-48)/grid)*grid+48 + "px"; }
    setTimeout(() => { el._dragged = false; }, 0); onDrop?.(parseFloat(el.style.left), parseFloat(el.style.top)); };
  addEventListener("pointermove",move); addEventListener("pointerup",up); addEventListener("pointercancel",up);
});

/* sliders paint their filled side from --v */
const fill = i => i.style.setProperty("--v", (i.value-i.min)/(i.max-i.min)*100 + "%");
document.addEventListener("input", e => { if (e.target.type === "range") fill(e.target); });
OS.fillRanges = () => $$("input[type=range]").forEach(fill); OS.on("ready", OS.fillRanges);

/* ── desktop icons ── */
let iconPos = load("no-icons", {});
$$(".desk-icon").forEach(ic => {
  ic.draggable = false; ic.addEventListener("dragstart", e => e.preventDefault());
  ic.addEventListener("click", e => { if (ic._dragged) e.preventDefault(); });
  const p = iconPos[ic.dataset.icon]; if (p && !OS.isPhone()) ic.style.cssText = `position:fixed;left:${clamp(p[0],0,innerWidth-92)}px;top:${clamp(p[1],38,innerHeight-90)}px`;
  OS.draggable(ic, { onDrop:(x,y) => { iconPos[ic.dataset.icon] = [x,y]; save("no-icons", iconPos); } });
});
function cleanUp(){ iconPos = {}; save("no-icons", {}); $$(".desk-icon").forEach(i => i.style.cssText = ""); OS.resetWidgets?.(); }
/* rubber-band selection */
$("#desktop").addEventListener("pointerdown", e => {
  if (!e.target.matches("#wallpaper,#scene,#sceneFx,#desktop,#widgets")) return;
  $$(".desk-icon.sel").forEach(i => i.classList.remove("sel")); if (e.button || OS.isPhone()) return;
  const m = $("#marquee"), sx = e.clientX, sy = e.clientY;
  const move = v => { const l = Math.min(sx,v.clientX), t = Math.min(sy,v.clientY), w = Math.abs(v.clientX-sx), h = Math.abs(v.clientY-sy); m.hidden = false; m.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px`;
    $$(".desk-icon").forEach(i => { const r = i.getBoundingClientRect(); i.classList.toggle("sel", r.left < l+w && r.right > l && r.top < t+h && r.bottom > t); }); };
  const up = () => { m.hidden = true; removeEventListener("pointermove",move); removeEventListener("pointerup",up); };
  addEventListener("pointermove",move); addEventListener("pointerup",up);
});

/* ── stickies ── */
const COLORS = ["#fdf09a","#ffc9d9","#c3ecff","#cdf3c4"];
let notes = load("no-stickies", null) || [{ t:"things to try\n· ⌘K then “60 W”\n· drag the sun\n· right-click stuff\n· be slow near the bee", c:0 }];
const saveNotes = () => save("no-stickies", notes);
function drawStickies(){
  $("#stickies").innerHTML = "";
  notes.forEach(n => { const el = document.createElement("div"); el.className = "sticky"; el.style.background = COLORS[n.c];
    el.style.cssText += n.x != null ? `;left:${clamp(n.x,0,innerWidth-170)}px;top:${clamp(n.y,38,innerHeight-120)}px` : ";left:384px;bottom:112px";
    el.innerHTML = `<div class="st-bar"><button aria-label="Delete note">×</button><button aria-label="Change color">◐</button></div><div class="st-txt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Sticky note" spellcheck="false" data-nodrag></div>`;
    $(".st-txt",el).textContent = n.t; $(".st-txt",el).addEventListener("input", e => { n.t = e.target.innerText; saveNotes(); });
    const [x,c] = $$("button",el); x.addEventListener("click", () => { notes = notes.filter(k => k !== n); saveNotes(); drawStickies(); sfx.crumple(); });
    c.addEventListener("click", () => { n.c = (n.c+1)%COLORS.length; el.style.background = COLORS[n.c]; saveNotes(); });
    OS.draggable(el, { handle:$(".st-bar",el), onDrop:(X,Y) => { n.x = X; n.y = Y; saveNotes(); } }); $("#stickies").append(el); n.el = null; });
}
function addSticky(x = innerWidth/2 - 80, y = innerHeight/2 - 80){ notes.push({ t:"", c:notes.length%COLORS.length, x, y }); saveNotes(); drawStickies(); $("#stickies").lastChild.querySelector(".st-txt").focus(); }
drawStickies();

/* ── things that fall from the sky ── */
let fxCanvas = null;
function particles(step, ms){
  if (reduce) return; fxCanvas?.remove(); const c = fxCanvas = document.createElement("canvas"); c.className = "party"; c.width = innerWidth; c.height = innerHeight; document.body.append(c);
  const g = c.getContext("2d"), t0 = performance.now(); let last = t0;
  (function go(now){ if (!c.isConnected) return; const dt = Math.min(.04,(now-last)/1000), k = (now-t0)/ms; last = now; g.clearRect(0,0,c.width,c.height); c.style.opacity = k > .85 ? (1-k)/.15 : 1; if (k >= 1) return c.remove(); step(g, dt, now/1000, k); requestAnimationFrame(go); })(t0);
}
function rain(emoji, n){
  /* cabbages have mass, and land on your windows */
  const floors = OS.visibleWins().map(s => s.el.getBoundingClientRect()).concat($("#dock").getBoundingClientRect());
  const ps = Array.from({length:n}, () => ({ e:pick(emoji), x:Math.random()*innerWidth, y:-40-Math.random()*innerHeight*(n > 1 ? 1 : 0), vx:(Math.random()-.5)*90, vy:0, r:0, w:(Math.random()-.5)*5, s:n > 1 ? 22+Math.random()*26 : 54 }));
  if (n === 1) ps[0].x = innerWidth*(.3+Math.random()*.4);
  particles((g,dt) => ps.forEach(p => { const y0 = p.y + p.s*.4; p.vy += 1500*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.r += p.w*dt; const y1 = p.y + p.s*.4;
    for (const f of floors) if (p.vy > 0 && y0 <= f.top+4 && y1 >= f.top && p.x > f.left && p.x < f.right){ p.y = f.top - p.s*.4; if (p.vy > 700 && n === 1) sfx.slam(); p.vy *= -.42; p.vx += (Math.random()-.5)*160; p.w = p.vx/40; }
    g.save(); g.translate(p.x,p.y); g.rotate(p.r); g.font = `${p.s}px serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.e,0,0); g.restore(); }), n > 1 ? 7000 : 4200);
}
function swarm(){
  const t = { x:innerWidth/2, y:innerHeight/2 }, mv = e => { t.x = e.clientX; t.y = e.clientY; }; addEventListener("pointermove",mv); setTimeout(() => removeEventListener("pointermove",mv),9000);
  const ps = Array.from({length:70}, () => ({ x:innerWidth-60, y:320, vx:(Math.random()-.5)*600, vy:(Math.random()-.5)*600, p:Math.random()*9 }));
  const a = OS.audio(); if (a){ const o = a.ac.createOscillator(), l = a.ac.createOscillator(), lg = a.ac.createGain(), g = a.ac.createGain(); o.type = "sawtooth"; o.frequency.value = 190; l.frequency.value = 7; lg.gain.value = 16; l.connect(lg).connect(o.frequency); const n = a.ac.currentTime; g.gain.setValueAtTime(0,n); g.gain.linearRampToValueAtTime(.05,n+.6); g.gain.linearRampToValueAtTime(0,n+8); o.connect(g).connect(a.out); o.start(); l.start(); o.stop(n+8.2); l.stop(n+8.2); }
  particles((g,dt,T,k) => { g.font = "20px serif"; ps.forEach(p => { const away = k > .7 ? -1 : 1, dx = t.x-p.x, dy = t.y-p.y, d = Math.hypot(dx,dy)+30; p.vx += (dx/d*900*away + Math.sin(T*7+p.p*9)*900)*dt; p.vy += (dy/d*900*away + Math.cos(T*6+p.p*7)*900)*dt; const v = Math.hypot(p.vx,p.vy), m = 420; if (v > m){ p.vx *= m/v; p.vy *= m/v; }
    p.x += p.vx*dt; p.y += p.vy*dt; g.save(); g.translate(p.x,p.y); if (p.vx > 0) g.scale(-1,1); g.fillText("🐝",-10,7); g.restore(); }); }, 9000);
  notify({ icon:"🐝", title:"70 bees have joined your network", body:"You were told. They'll leave when they're done with you." });
}
Object.assign(OS, { rain, swarm });

/* ── OBJECTION! ── */
function objection(){
  sfx.slam(); const el = document.createElement("div"); el.className = "objection"; const pts = Array.from({length:36},(_,i) => { const a = i/36*Math.PI*2, r = i%2 ? 41+((i*7)%5) : 50; return `${50+r*Math.cos(a)}% ${50+r*Math.sin(a)}%`; }).join(",");
  el.innerHTML = `<div style="clip-path:polygon(${pts})"><b style="clip-path:polygon(${pts})">OBJECTION!</b></div>`; document.body.append(el); if (!reduce) desktop.classList.add("shake");
  setTimeout(() => { el.remove(); desktop.classList.remove("shake"); }, 1300); OS.unlock("objection");
  setTimeout(() => notify({ icon:"⚖️", title:"Sustained.", body:"Now do it with friends: play Objection! The Game.", url:"https://objectionthegame.onrender.com/" }), 1400);
}
/* ── typed anywhere outside a text field ── */
let typed = "", keys = [];
const MAGIC = { objection:() => objection(), cabbage:() => { rain(["🥬","🥬","🥬","🥗"],90); OS.unlock("cabbage"); }, uuddlrlrba:() => turbine() };
const magic = s => { const w = Object.keys(MAGIC).find(w => s.endsWith(w)); if (w) MAGIC[w](); return !!w; };
const KONAMI = "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a";
document.addEventListener("keydown", e => {
  if (e.target.matches?.("input,textarea,[contenteditable]") || e.metaKey || e.ctrlKey) return;
  keys = [...keys, e.key].slice(-10); if (keys.join(" ").toLowerCase() === KONAMI.toLowerCase()) turbine();
  if (e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-12);
  if (magic(typed)) typed = "";
});
function turbine(){
  document.body.classList.add("turbine"); OS.unlock("konami"); const a = OS.audio();
  if (a){ const o = a.ac.createOscillator(), g = a.ac.createGain(), n = a.ac.currentTime; o.type = "sawtooth"; o.frequency.setValueAtTime(60,n); o.frequency.exponentialRampToValueAtTime(900,n+3); o.frequency.exponentialRampToValueAtTime(50,n+7); g.gain.setValueAtTime(0,n); g.gain.linearRampToValueAtTime(.035,n+2.5); g.gain.linearRampToValueAtTime(0,n+7); o.connect(g).connect(a.out); o.start(); o.stop(n+7.1); }
  setTimeout(() => document.body.classList.remove("turbine"), 7000);
}

/* ── lose the pointer? shake it ── */
let sx = 0, dir = 0, flips = [], big = null;
addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || reduce) return;
  if (big){ big.style.left = e.clientX + "px"; big.style.top = e.clientY + "px"; }
  const d = e.clientX - sx; if (Math.abs(d) < 24) return; sx = e.clientX; const nd = Math.sign(d), now = e.timeStamp;
  if (nd !== dir){ dir = nd; flips = [...flips.filter(t => now - t < 650), now]; }
  if (flips.length >= 6 && !e.buttons){ if (!big){ big = document.createElement("div"); big.className = "big-cursor"; big.innerHTML = `<svg viewBox="0 0 24 36"><path d="M2 2v26l6-5.5 4.5 10.5 5-2.2L13 20.5h8.5z" fill="#000" stroke="#fff" stroke-width="2"/></svg>`; document.body.append(big); big.style.left = e.clientX+"px"; big.style.top = e.clientY+"px"; document.body.classList.add("no-cursor"); }
    clearTimeout(big._t); big._t = setTimeout(() => { big?.remove(); big = null; document.body.classList.remove("no-cursor"); }, 600); }
}, { passive:true });

/* ── lock, sleep, power ── */
const lockEl = $("#lock"); let lockTick;
function lock(){
  Object.values(surfaces).forEach(s => s.hide());
  lockEl.innerHTML = `<div class="lk-time"><span></span><b class="tnum"></b></div><form><span class="di-big grad-about">NO</span><b>Nikko’s Computer</b><input type="text" autocomplete="off" placeholder="Enter Password" aria-label="Password: anything works"><small>Hint: anything. It's a website.</small></form>`;
  const t = () => { const d = new Date(); $(".lk-time span",lockEl).textContent = d.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"}); $(".lk-time b",lockEl).textContent = d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}).replace(/ [AP]M/,""); };
  t(); clearInterval(lockTick); lockTick = setInterval(t,1000); OS.showElement(lockEl); desktop.inert = true; $("input",lockEl).focus();
  $("form",lockEl).addEventListener("submit", e => { e.preventDefault(); clearInterval(lockTick); desktop.inert = false; OS.hideElement(lockEl); });
}
/* #lock and #full live inside #desktop in the markup; lift them out so inert doesn't trap them */
document.body.append(lockEl, $("#full"));
const full = $("#full");
function takeover(html, cls, onKey){
  full.className = "full " + cls; full.innerHTML = html; OS.showElement(full); desktop.inert = true;
  const end = e => { if (e?.type === "pointermove" && !end.far(e)) return; if (e?.type === "keydown"){ e.preventDefault(); e.stopImmediatePropagation(); } ["keydown","pointerdown","pointermove"].forEach(t => removeEventListener(t,end,true)); desktop.inert = false; OS.hideElement(full); onKey?.(); };
  let p = null; end.far = e => { p ??= [e.clientX,e.clientY]; return cls === "saver" && Math.hypot(e.clientX-p[0],e.clientY-p[1]) > 24; };
  setTimeout(() => { if (cls !== "boot") ["keydown","pointerdown","pointermove"].forEach(t => addEventListener(t,end,true)); }, 500); return end;
}
function power(on){
  Object.values(REG).forEach(s => s.open && OS.closeWin(s.id));
  const boot = () => { takeover(`<svg viewBox="0 0 24 24">${use("i-mark")}</svg><div class="boot-bar"><i></i></div>`,"boot"); sfx.chime(); setTimeout(() => { desktop.inert = false; OS.hideElement(full); OS.openWin("about"); }, 2200); };
  on ? boot() : takeover("<p>It is now safe to turn off your Nikko.</p><small>Press any key to start up</small>","off",boot);
}
OS.panic = () => { OS.unlock("panic"); sfx.slam();
  takeover(`<pre>panic(cpu 0 caller 0xCABBA6E): "deleted / while standing on it"
Debugger message: panic
OS version: nikkOS 26 "Cabbage"
Kernel version: static HTML; no build step; no tests; no fear

Backtrace (CPU 0):
  0xffffff80  you_were_warned + 0x1
  0xffffff80  sudo_make_me_a_sandwich + 0x2a
  0xffffff80  bee_should_not_be_able_to_fly + 0x118000
  0xffffff80  rm_dash_rf_slash + 0x0

BSD process name corresponding to current thread: visitor
System uptime in nanoseconds: not enough

** Don't worry. Everything is still in git.
** Press any key to restart.</pre>`,"panic",() => power(true)); };

/* ── screen saver: flying cabbages and toast, in memory of After Dark ── */
function saver(){
  if (!full.hidden || !lockEl.hidden) return;
  takeover(`<canvas></canvas><time></time>`,"saver"); const c = $("canvas",full), g = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
  const fly = Array.from({length:Math.max(12,innerWidth/70|0)}, () => ({ x:Math.random()*(c.width+500), y:Math.random()*c.height*1.4-c.height*.4, s:.6+Math.random()*.8, e:pick(["🥬","🥬","🍞"]), p:Math.random()*6 })).sort((a,b) => a.s-b.s);
  const stars = Array.from({length:140}, () => [Math.random()*c.width,Math.random()*c.height,Math.random()]); let last = performance.now();
  const wing = (s,f) => { g.save(); g.scale(s,1); g.rotate(-.5+f*.75); g.fillStyle = "#f7f7fb"; g.strokeStyle = "#9aa2b8"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(8,2); g.bezierCurveTo(22,-26,46,-24,54,-14); g.bezierCurveTo(48,-12,48,-8,46,-5); g.bezierCurveTo(40,-5,38,0,34,2); g.bezierCurveTo(26,2,18,8,8,8); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  (function go(now){ if (full.hidden || !c.isConnected) return; const dt = Math.min(.05,(now-last)/1000), T = now/1000; last = now; g.fillStyle = "#05060c"; g.fillRect(0,0,c.width,c.height);
    stars.forEach(([x,y,a]) => { g.fillStyle = `rgba(255,255,255,${.15+a*.6*Math.abs(Math.sin(T*.6+a*20))})`; g.fillRect(x,y,1.5,1.5); });
    fly.forEach(t => { if (!reduce){ t.x -= 95*t.s*dt; t.y += 44*t.s*dt; } if (t.x < -80 || t.y > c.height+80){ t.x = c.width+60+Math.random()*300; t.y = Math.random()*c.height-c.height*.35; }
      const f = Math.sin(T*9+t.p); g.save(); g.translate(t.x,t.y); g.scale(t.s,t.s); wing(-1,f); wing(1,f); g.fillStyle = "#fff"; g.font = "46px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t.e,0,4); g.restore(); });
    $("time",full).textContent = new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}); requestAnimationFrame(go); })(last);
}
let idle; const wake = () => { clearTimeout(idle); idle = setTimeout(() => { if (!document.hidden && !$("iframe",desktop)){ saver(); OS.unlock("toast"); } }, 180000); };
["pointermove","pointerdown","keydown","wheel"].forEach(t => addEventListener(t,wake,{passive:true})); if (!reduce) wake();

/* ── the bee: flies between perches, startles at fast cursors, naps at night ── */
const bee = OS.bee = (() => {
  const el = document.createElement("button"); el.className = "bee"; el.setAttribute("aria-label","A bee"); el.tabIndex = -1;
  el.innerHTML = `<svg viewBox="0 0 40 32"><g class="wings"><ellipse cx="17" cy="8" rx="5.5" ry="8" fill="#dff1ff" opacity=".85" transform="rotate(-18 17 12)"/><ellipse cx="24" cy="8" rx="5" ry="7.5" fill="#dff1ff" opacity=".7" transform="rotate(16 24 12)"/></g><path d="M33 20l5 1.5-4.5 2z" fill="#22201a"/><ellipse cx="21" cy="20" rx="13" ry="8.5" fill="#ffc93a"/><path d="M18.5 11.8c2.4 5 2.4 11.5 0 16.5h4.2c2.4-5 2.4-11.5 0-16.6zM26.5 12.6c2 4.6 2 10.3 0 14.9l3-1.8c1.4-3.6 1.4-7.6 0-11.2z" fill="#22201a"/><circle cx="9.5" cy="19" r="5.5" fill="#22201a"/><circle cx="7.6" cy="18" r="1.5" fill="#fff"/><path d="M7 14.5L4 9.5M10 13.8L9.5 8.5" stroke="#22201a" stroke-width="1.3" stroke-linecap="round" fill="none"/></svg><span class="bee-say" hidden></span>`;
  let on = false, x = -40, y = 200, vx = 0, vy = 0, target = null, state = "off", timer, raf = 0, last = 0, mx = -999, my = 0, mt = 0, ms = 0;
  const perch = () => {
    const spots = [...OS.visibleWins().slice(0,3).map(s => s.el), ...$$(".widget").slice(0,4), $("#dock"), $("#dock")].map(n => { const r = n.getBoundingClientRect(); return r.width ? { n, dx:Math.random()*Math.max(10,r.width-60)+20, r } : null; }).filter(Boolean);
    if (Math.random() < .3 || !spots.length) return { x:40+Math.random()*(innerWidth-80), y:70+Math.random()*innerHeight*.5 };
    const s = pick(spots); return { n:s.n, dx:s.dx, get x(){ return s.n.getBoundingClientRect().left+s.dx; }, get y(){ return s.n.getBoundingClientRect().top-11; }, top:s.r.top, left:s.r.left };
  };
  const put = () => { el.style.transform = `translate(${x-17}px,${y-14}px)`; el.firstChild.style.transform = `scaleX(${vx > 0 ? -1 : 1}) rotate(${clamp(vy/40,-12,12)}deg)`; };
  const fly = () => { clearTimeout(timer); target = perch(); state = "fly"; el.className = "bee flying"; last = performance.now(); if (!raf) raf = requestAnimationFrame(tick); };
  function tick(now){ raf = 0; if (!on || state !== "fly") return; const dt = Math.min(.05,(now-last)/1000), T = now/1000; last = now; const tx = target.x, ty = target.y, d = Math.hypot(tx-x,ty-y), sp = Math.min(230, 40+d*1.6);
    vx += ((tx-x)/(d||1)*sp - vx)*3*dt + Math.sin(T*3.1)*90*dt*(d > 40); vy += ((ty-y)/(d||1)*sp - vy)*3*dt + Math.cos(T*4.3)*150*dt*(d > 40); x += vx*dt; y += vy*dt; put();
    if (d < 6) return land(); raf = requestAnimationFrame(tick); }
  function land(){ const night = OS.nycHour() >= 22 || OS.nycHour() < 6; vy = 0; state = "rest"; if (target.n){ x = target.x; y = target.y; } put(); el.className = "bee" + (target.n ? (night ? " asleep" : "") : " flying"); const until = Date.now() + (target.n ? (night ? 25000 : 6000) : 700) + Math.random()*8000;
    (function sit(){ timer = setTimeout(() => { const r = target.n?.getBoundingClientRect(); if (Date.now() > until || target.n && (!r.width || Math.abs(r.top-target.top) > 2 || Math.abs(r.left-target.left) > 2)) return fly(); sit(); }, 350); })(); }
  addEventListener("pointermove", e => { const dt = Math.max(1,e.timeStamp-mt); ms = .6*ms + .4*Math.hypot(e.clientX-mx,e.clientY-my)/dt; mx = e.clientX; my = e.clientY; mt = e.timeStamp; if (on && state === "rest" && ms > 1.1 && Math.hypot(mx-x,my-y) < 80) fly(); }, { passive:true });
  const say = t => { const b = $(".bee-say",el); b.textContent = t; b.hidden = false; b.classList.toggle("left", x > innerWidth-240); clearTimeout(b._t); b._t = setTimeout(() => { b.hidden = true; }, 5200); };
  let line = 0;
  el.addEventListener("click", () => { say(DATA.bee[line++ % DATA.bee.length]); tone(420,0,.07,.05,"sawtooth"); tone(510,.08,.09,.05,"sawtooth"); OS.unlock("bee"); clearTimeout(timer); if (state === "rest") timer = setTimeout(fly, 5200); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && on && state === "fly"){ last = performance.now(); if (!raf) raf = requestAnimationFrame(tick); } });
  return { set(v){ on = v && !reduce; if (on){ desktop.append(el); fly(); } else { clearTimeout(timer); state = "off"; el.remove(); } }, get pos(){ return [x,y,state]; } };
})();

/* ── the Dock ── */
const cal = $(".dock .cal-ic"), paintCal = () => { const d = new Date(); $("small",cal).textContent = d.toLocaleDateString("en-US",{weekday:"short"}); $("b",cal).textContent = d.getDate(); };
paintCal(); setInterval(paintCal, 60000);
$$(".dock-item:not([data-win])").forEach(b => b.addEventListener("click", () => { if (reduce || b.id === "dockTrash") return; b.classList.add("bounce"); setTimeout(() => b.classList.remove("bounce"), 1300); }));

/* ── first run ── */
OS.on("ready", () => {
  setTimeout(() => bee.set(true), 3500);
  if (load("no-seen", false)) return; save("no-seen", true);
  if (OS.isPhone()) return void setTimeout(() => { if (!OS.covered) notify({ icon:"👋", title:"This is a working computer", body:"It just fits in your pocket. Tap the bee, or drag the sun in the Solar widget." }); }, 3500);
  setTimeout(() => notify({ icon:"👋", title:"This is a working computer", body:"⌘K searches everything. Or drag the sun in the Solar widget.", sticky:true, act:() => OS.openNote?.("keys") }), 5000);
});
/* say hi to anyone who opens devtools */
console.log("%c🥬 nikkOS%c\nNo framework, no build step. View source is the documentation.\nOS.rain(['🥬'], 200) if you must. Hiring? nikko.ong.roth@gmail.com", "font:700 18px system-ui", "font:12px system-ui");
})();
