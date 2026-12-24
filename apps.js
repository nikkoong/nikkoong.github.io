/* Nicholas Ong — the apps. Finder + Terminal (one shared file tree), Notes, Safari,
   Calendar, Music, Mail, Calculator, Activity Monitor, System Settings.
   Window markup is in index.html, text content is in assets/desktop.js. */
(() => {
"use strict";
const OS = window.OS, { $, $$, clamp, esc, load, save, REG } = OS;
const DATA = window.NIKKO_DESKTOP, FEED = window.NIKKO_SUBSTACK_FEED || [];
const gi = id => `<svg class="gi"><use href="#i-${id}"/></svg>`;
const openURL = u => window.open(u, "_blank", "noopener");
const folderIcon = `<svg viewBox="0 0 48 48"><use href="#i-folder"/></svg>`;
/* folders carry an embossed glyph, documents show their type */
const folderWith = g => `<svg viewBox="0 0 48 48"><use href="#i-folder"/><use class="f-emb" href="#i-${g}" x="16" y="19.500" width="16" height="16"/></svg>`.replace(".500",".5");
const docIcon = (name, emoji) => { const ext = /\.(\w{2,4})$/.exec(name)?.[1]; return `<span class="f-doc"><svg viewBox="0 0 48 48"><use href="#i-doc"/></svg><i>${esc(emoji)}</i>${ext ? `<b>${esc(ext)}</b>` : ""}</span>`; };

/* ══ file tree ══ built from the same content the portfolio windows render, so nothing is duplicated */
const slug = s => s.toLowerCase().normalize("NFD").replace(/[^\w]+/g,"-").replace(/^-+|-+$/g,"").slice(0,44);
const file = (name, icon, o) => ({ name, iconHTML:docIcon(name, icon), kind:"Document", ...o });
const dir = (name, items, icon) => ({ name, dir:items, iconHTML:icon || folderIcon, kind:"Folder" });
const textFile = f => file(f.name, f.icon, { text:f.text, kind:f.name.split(".").pop().toUpperCase()+" file" });
const PROJECTS = $$(".proj-card").map(c => ({ name:$("h3",c).textContent, iconHTML:$(".proj-ico",c).outerHTML, meta:$(".proj-meta",c).textContent, desc:$("p",c).textContent.trim(), url:$("a.get",c).getAttribute("href") }));
const PUBS = $$(".pub-card").map(c => ({ name:$("h3",c).textContent, desc:$("p",c).textContent.trim(), url:$("a.link",c).getAttribute("href") }));
const FS = dir("nikko", [
  dir("Applications", OS.APPS.map(a => ({ name:a.name+".app", iconHTML:OS.appIcon(a), kind:"Application", win:a.id })), folderWith("app")),
  dir("Desktop", [...DATA.files.Desktop.map(textFile), { name:"Do Not Open", iconHTML:`<svg viewBox="0 0 48 48"><use href="#i-folder-no"/></svg>`, kind:"Folder", desc:"It says do not open.", act:"donotopen" }], folderWith("display")),
  dir("Documents", [
    file("LogDecFinal.pdf","📕",{ pdf:"assets/LogDecFinal.pdf", kind:"PDF document" }),
    file("baby-first-bessel.pdf","📗",{ pdf:"assets/baby-first-bessel.pdf", kind:"PDF document" }),
    ...PUBS.filter(p => /^https/.test(p.url)).map(p => file(slug(p.name)+".webloc","🔗",{ url:p.url, desc:p.desc, kind:"Web link" })) ], folderWith("file")),
  dir("Downloads", DATA.files.Downloads.map(textFile), folderWith("down")),
  dir("Experience", [...OS.ROLES.values()].map(({ f, g }) => file(slug(f.company.split(/[·/]/)[0])+".role", f.symbol, { iconHTML:OS.roleIcon(f), role:f.id, kind:"Role", text:`${f.title}\n${f.company}\n${f.period}   (${g.title})\n\n${f.summary}\n\n${f.notes.map(n => "• "+n.replace(/\*/g,"")).join("\n")}` })), folderWith("case")),
  dir("Projects", PROJECTS.map(p => file(slug(p.name)+".app", "", { iconHTML:p.iconHTML, url:p.url, desc:`${p.meta}. ${p.desc}`, kind:"Project" })), folderWith("cube")),
  dir("Writing", FEED.map(s => file(slug(s.h)+".md", s.ico, { url:s.u, desc:s.t, kind:`Essay · ${s.d}` })), folderWith("pen"))
]);
const place = n => n === "Home" ? FS : FS.dir.find(d => d.name === n);
function openNode(n){
  if (n.act) OS.act[n.act](); else if (n.win) OS.openWin(n.win); else if (n.role) OS.selectRole(n.role); else if (n.pdf || n.text) OS.quickLook(n);
  else if (n.url) /^https/.test(n.url) ? openURL(n.url) : browse(n.url);
}

/* ══ Finder ══ */
const fItems = $("#fItems"); let cwd = FS, back = [], fwd = [], listView = false, picked = null;
$("#fSide").innerHTML = `<h4>Favorites</h4>` + [["Home","home"],["Applications","app"],["Desktop","display"],["Documents","file"],["Downloads","down"]].map(sideBtn).join("") +
  `<h4>Portfolio</h4>` + [["Experience","case"],["Projects","cube"],["Writing","pen"]].map(sideBtn).join("");
function sideBtn([n,i]){ return `<button data-loc="${n}">${gi(i)}${n === "Home" ? "nikko" : n}</button>`; }
$("#fSide").addEventListener("click", e => { const b = e.target.closest("[data-loc]"); if (b) go(place(b.dataset.loc)); });
function go(d, silent){ if (d === cwd && !silent) return; if (!silent){ back.push(cwd); fwd = []; } cwd = d; picked = null; paintFinder(); }
function paintFinder(){
  $("#fTitle").textContent = cwd.name; $("#fBack").disabled = !back.length; $("#fFwd").disabled = !fwd.length;
  $("#fGrid").setAttribute("aria-pressed",!listView); $("#fList").setAttribute("aria-pressed",listView);
  $$("#fSide [data-loc]").forEach(b => b.classList.toggle("on", place(b.dataset.loc) === cwd));
  fItems.className = "f-items" + (listView ? " list" : "");
  fItems.innerHTML = cwd.dir.map((n,i) => `<button class="f-it" role="option" aria-selected="false" data-i="${i}">${n.iconHTML}<span class="f-name">${esc(n.name)}</span>${listView ? `<small>${esc(n.kind)}</small>` : ""}</button>`).join("") || `<p class="f-none">Empty folder</p>`;
  fItems.scrollTop = 0; $("#fStatus").textContent = `${cwd.dir.length} item${cwd.dir.length === 1 ? "" : "s"}, 1.2 EB available · space to Quick Look`;
}
const nodeAt = b => cwd.dir[+b.dataset.i];
const enter = n => n.dir ? go(n) : openNode(n);
function choose(b){ $$(".f-it",fItems).forEach(x => { x.classList.toggle("on",x === b); x.setAttribute("aria-selected",x === b); }); picked = b ? nodeAt(b) : null; }
/* single click selects, double click opens (touch opens straight away) */
fItems.addEventListener("click", e => { const b = e.target.closest(".f-it"); choose(b); if (b && (e.pointerType === "touch" || OS.isPhone())) enter(nodeAt(b)); });
fItems.addEventListener("dblclick", e => { const b = e.target.closest(".f-it"); if (b && !OS.isPhone()) enter(nodeAt(b)); });
fItems.addEventListener("focusin", e => { const b = e.target.closest(".f-it"); if (b) choose(b); });
fItems.addEventListener("keydown", e => {
  const all = $$(".f-it",fItems), at = all.indexOf(document.activeElement); if (at < 0) return;
  if (e.key === "Enter"){ e.preventDefault(); return enter(nodeAt(all[at])); }
  if (e.key === " "){ e.preventDefault(); const n = nodeAt(all[at]); return OS.quickLook(n.dir ? { ...n, desc:`${n.dir.length} items` } : n); }
  const cols = listView ? 1 : all.filter(a => a.offsetTop === all[0].offsetTop).length;
  const d = { ArrowRight:1, ArrowLeft:-1, ArrowDown:cols, ArrowUp:-cols }[e.key]; if (d){ e.preventDefault(); all[at+d]?.focus(); }
});
$("#fBack").addEventListener("click", () => { fwd.push(cwd); go(back.pop(),true); }); $("#fFwd").addEventListener("click", () => { back.push(cwd); go(fwd.pop(),true); });
$("#fGrid").addEventListener("click", () => { listView = false; paintFinder(); }); $("#fList").addEventListener("click", () => { listView = true; paintFinder(); });
OS.finder = n => { OS.openWin("finder"); go(place(n)); };
OS.on("open", id => { if (id === "finder" && !fItems.children.length) paintFinder(); });

/* ══ Terminal ══ */
const out = $("#termOut"), tin = $("#termIn"), term = $("#term"); let pwd = [FS], hist = load("no-hist",[]), hi = hist.length, vim = false;
const pathStr = () => pwd.length === 1 ? "~" : "~/" + pwd.slice(1).map(d => d.name).join("/");
const prompt = () => `<b class="t-g">visitor@nikko</b> <b class="t-b">${esc(pathStr())}</b> %`;
const print = (html, cls="") => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; out.append(d); term.scrollTop = term.scrollHeight; return d; };
const say = t => print(esc(t));
function resolve(p){
  let w = !p || p[0] === "~" || p[0] === "/" ? [FS] : [...pwd];
  for (const s of (p||"").replace(/^[~/]+/,"").split("/").filter(Boolean)){ if (s === ".") continue; if (s === ".."){ if (w.length > 1) w.pop(); continue; }
    const n = w[w.length-1].dir?.find(x => x.name.toLowerCase() === s.toLowerCase()); if (!n) return null; w.push(n); } return w; }
const link = (u,t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t||u)}</a>`;
const CMDS = {
  help:["this list", () => print(Object.entries(CMDS).filter(([,c]) => c[0]).map(([n,c]) => `<b class="t-y">${n.padEnd(11)}</b>${esc(c[0])}`).join("\n") + `\n\n<span class="t-d">Tab completes, ↑ recalls. Not everything is listed.</span>`)],
  about:["who is this", () => print(`<b>Nicholas (Nikko) Ong</b>\nGroup PM, AI &amp; Data Platforms at Capital One. Mechanical engineer by training, NYC.\nTry <b class="t-y">ls Experience</b>, <b class="t-y">ls Projects</b> or <b class="t-y">contact</b>.`)],
  ls:["list files", a => { const w = resolve(a.filter(x => x[0] !== "-")[0] || "."), n = w?.[w.length-1]; if (!n) return say(`ls: ${a[0]}: No such file or directory`); print((n.dir || [n]).map(x => `<span class="${x.dir ? "t-b" : /app$/.test(x.name) ? "t-g" : ""}">${esc(x.name)}${x.dir ? "/" : ""}</span>`).join(a.some(x => /^-.*l/.test(x)) || (n.dir||[]).some(x => x.name.length > 26) ? "\n" : "   ")); }],
  cd:["change directory", a => { const w = resolve(a[0]); if (!w) return say(`cd: no such file or directory: ${a[0]}`); w[w.length-1].dir ? pwd = w : say(`cd: not a directory: ${a[0]}`); }],
  cat:["read a file", a => { const w = resolve(a[0]), n = w?.[w.length-1]; if (!a[0]) return say("meow"); if (!n) return say(`cat: ${a[0]}: No such file or directory`); if (n.dir) return say(`cat: ${n.name}: Is a directory`); print(n.text ? esc(n.text) : `${esc(n.desc || n.kind)}${n.url || n.pdf ? "\n→ "+link(n.url||n.pdf) : ""}`); }],
  open:["open a file, app or window", a => { const q = a.join(" "), app = OS.APPS.find(x => [x.id,x.name.toLowerCase()].includes(q.toLowerCase().replace(/\.app$/,"").replace(/^-a /,""))), w = resolve(q), n = w?.[w.length-1]; if (!q) return say("usage: open projects"); app ? OS.openWin(app.id) : n ? (n.dir ? (OS.openWin("finder"),go(n)) : openNode(n)) : say(`The file ~/${q} does not exist.`); }],
  neofetch:["system information", () => print(`<div class="t-neo"><pre class="t-y">     __
    /  \\__
 \\ _\\__/  \\
  (_)=||=||=&gt;
    \\_||_||
     \\/ \\/</pre><pre><b class="t-g">visitor</b>@<b class="t-g">nikko</b>
-------------
<b class="t-y">OS</b>       nikkOS 26 “Cabbage”
<b class="t-y">Host</b>     GitHub Pages
<b class="t-y">Kernel</b>   HTML ${document.doctype ? 5 : 4}, no build step
<b class="t-y">Uptime</b>   ${uptime()}
<b class="t-y">Shell</b>    zsh-ish
<b class="t-y">Screen</b>   ${innerWidth}x${innerHeight}
<b class="t-y">Battery</b>  100%, charging
<b class="t-y">Weather</b>  ${Math.round(OS.weather.tempF)}°F, ${esc(OS.weatherText()[0].toLowerCase())}
<b class="t-y">Patents</b>  5</pre></div>`)],
  cabbage:["watts → cabbages, e.g. cabbage 800", a => { const w = parseFloat(a[0]); if (!(w >= 0)) return say("usage: cabbage <watts>"); const c = OS.cabbages(w); OS.unlock("cpw"); say(`${"🥬".repeat(clamp(Math.round(Math.log10(c.n+1)*4),1,30))}\n${OS.fmt(w)} W = ${OS.fmt(Math.round(c.n))} cabbages (${OS.fmt(Math.round(c.kg))} kg, fermenting)`); }],
  bessel:["plot J_n(x), e.g. bessel 2", a => { const n = clamp(parseInt(a[0])||0,0,9), H = 11, W = Math.min(62, Math.max(30,(term.clientWidth-40)/7.8|0)), g = Array.from({length:H},() => Array(W).fill(" ")); for (let x=0;x<W;x++){ g[5][x] = "·"; } for (let x=0;x<W;x++){ g[clamp(Math.round(5-OS.bessel(n,x/W*20)*6),0,H-1)][x] = "●"; } print(`<span class="t-c">${g.map(r => r.join("")).join("\n")}</span>\nJ<sub>${n}</sub>(x), 0 ≤ x ≤ 20. There's a children's book about this.`); }],
  calc:["arithmetic, e.g. calc j0(2.4048)", a => say(OS.fmt(OS.calc(a.join(" "))))],
  sun:["where the sun is over New York", () => { const s = OS.sun(new Date()); say(`altitude ${s.alt.toFixed(1)}°   clear-sky ${Math.round(OS.irradiance(s.alt))} W/m²\n${s.alt > 0 ? "Panels are earning." : "Panels are resting. Batteries, you're up."}`); }],
  contact:["how to reach Nikko", () => print(`email     ${link("mailto:"+OS.EMAIL,OS.EMAIL)}\nlinkedin  ${link("https://www.linkedin.com/in/ong-nicholas/")}\ngithub    ${link("https://github.com/nikkoong")}`)],
  history:["what you typed", () => say(hist.map((h,i) => `${String(i+1).padStart(4)}  ${h}`).join("\n"))],
  clear:["clear the screen", () => { out.innerHTML = ""; }],
  exit:["close Terminal", () => OS.closeWin("terminal")],
  /* unlisted */
  pwd:["", () => say("/Users/nikko" + pathStr().slice(1))], whoami:["", () => say("visitor (but we could change that)")], date:["", () => say(new Date().toString())], echo:["", a => say(a.join(" "))],
  uname:["", () => say("nikkOS 26.0 Cabbage html5 arm64-ish")], man:["", a => say(a[0] ? `No manual entry for ${a[0]}. Have you tried being curious?` : "What manual page do you want?")],
  git:["", a => a[0] === "blame" ? say("It was me. It's a solo project.") : a[0] === "push" ? say("Pushed straight to main. That's the deploy.") : print(link("https://github.com/nikkoong/nikkoong.github.io"))],
  npm:["", () => say("added 0 packages in 0s\n\n0 vulnerabilities, because there is no package.json")], brew:["", () => say("🍺 Sauerkraut is already fermenting.")],
  python:["", () => say(">>> import antigravity\nYou are now on the ceiling.")], ping:["", a => say(`PING ${a[0]||"nikko"}: 64 bytes, usually replies within a day or two`)],
  sl:["", () => say("🚂💨  you meant ls. everyone means ls.")], objection:["", () => { document.activeElement.blur(); "objection".split("").forEach(k => document.dispatchEvent(new KeyboardEvent("keydown",{key:k}))); }],
  vim:["", () => { vim = true; out.innerHTML = `<pre class="t-vim">\n${"~\n".repeat(9)}~            VIM - Vi IMpossible to leave\n~\n~            type  :q!  to get your life back\n${"~\n".repeat(3)}</pre><span class="t-d">"career.md" [noeol] 9+ years, 5 patents</span>`; }], vi:["", () => CMDS.vim[1]()], nano:["", () => say("A person of taste.")], emacs:["", () => say("Great operating system. This one's already taken.")],
  rm:["", a => /r/.test(a[0]||"") && /^(\/|~|\*|\.)/.test(a.slice(1).find(x => x[0] !== "-")||"") ? OS.panic() : say("rm: this is a portfolio. everything here is load-bearing.")],
  sudo:["", a => { const c = a.join(" ").toLowerCase(); if (/^hire/.test(c)){ print(`<span class="t-g">[sudo] permission granted.</span>\nOpening a very good decision…`); OS.unlock("hire"); setTimeout(() => OS.compose("Let's talk about a role"),900); } else if (/^rm/.test(c)) CMDS.rm[1](a.slice(1)); else if (/sandwich/.test(c)) say("Okay. 🥪"); else say("visitor is not in the sudoers file. This incident will be reported.\n(there is one thing you can sudo, if you're hiring)"); }]
};
function run(line){
  print(vim ? esc(line) : `${prompt()} ${esc(line)}`); line = line.trim();
  if (vim){ if (/^:(q!|wq|x|qa!?)$/.test(line)){ vim = false; out.innerHTML = ""; say("You made it out. Tell the others."); OS.unlock("vim"); } else say(line === ":q" ? "E37: No write since last change (add ! to override)" : "E492: Not an editor command. Did you mean to leave?"); return paintPrompt(); }
  if (!line) return; hist = [...hist.filter(h => h !== line), line].slice(-60); hi = hist.length; save("no-hist",hist);
  const [c,...a] = line.match(/"[^"]*"|'[^']*'|\S+/g).map(x => x.replace(/^["']|["']$/g,"")); const f = Object.hasOwn(CMDS,c.toLowerCase()) && CMDS[c.toLowerCase()];
  f ? f[1](a) : say(`zsh: command not found: ${c}. Try help.`); paintPrompt();
}
function paintPrompt(){ $("#termPrompt").innerHTML = vim ? "" : prompt(); term.scrollTop = term.scrollHeight; }
$("#termLine").addEventListener("keydown", e => {
  if (e.key === "Enter"){ e.preventDefault(); const v = tin.value; tin.value = ""; run(v); }
  else if (e.key === "ArrowUp" || e.key === "ArrowDown"){ e.preventDefault(); hi = clamp(hi + (e.key === "ArrowUp" ? -1 : 1),0,hist.length); tin.value = hist[hi] || ""; }
  else if (e.key === "Tab" && tin.value){ e.preventDefault(); const parts = tin.value.split(" "), last = parts.pop(), cut = last.lastIndexOf("/")+1, base = parts.length ? resolve(last.slice(0,cut) || ".") : null;
    const pool = parts.length ? (base?.[base.length-1].dir||[]).map(n => n.name+(n.dir?"/":"")) : Object.keys(CMDS).filter(k => CMDS[k][0]), stem = last.slice(cut).toLowerCase(), m = pool.filter(n => n.toLowerCase().startsWith(stem));
    if (m.length === 1) tin.value = [...parts,last.slice(0,cut)+m[0]].join(" ") + (m[0].endsWith("/") ? "" : " "); else if (m.length){ print(`${prompt()} ${esc(tin.value)}`); say(m.join("   ")); } }
  else if (e.ctrlKey && e.key === "l"){ e.preventDefault(); out.innerHTML = ""; } else if (e.ctrlKey && e.key === "c"){ print(`${vim ? "" : prompt()} ${esc(tin.value)}^C`); tin.value = ""; if (vim) say("Nice try. Type :q! and press Enter."); }
});
term.addEventListener("click", () => { if (!String(getSelection())) tin.focus(); });
say(`Last login: ${new Date().toDateString()} on ttys001`); print(`Type <b class="t-y">help</b> to look around, or <b class="t-y">neofetch</b> to show off.`); paintPrompt();
const uptime = () => { const s = performance.now()/1000|0; return `${s/3600|0}:${String((s/60|0)%60).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`; };

/* ══ Notes ══ one note. Scribble on it all you like; it comes back on reload */
const NOTE = DATA.note, noteText = (window[NOTE.from]||[]).join("\n");
$("#notesList").innerHTML = `<h4>${esc(NOTE.when)}</h4><button class="n-it on"><b>${esc(NOTE.title)}</b><small>${esc(noteText.slice(0,60))}</small></button>`;
$("#notesContent").textContent = noteText;

/* ══ Safari ══ local pages and Nikko's own apps load in place; everything else opens a real tab */
const sView = $("#sView"); let sBack = [], sFwd = [], page = null;
const EMBED = /^(?!https?:)|^https:\/\/nikkowrite\.vercel\.app/;
const SITES = $$(".desk-icons a").map(a => ({ name:$(".desk-label",a).textContent, iconHTML:$("svg",a).outerHTML, url:a.href }));
function browse(url, silent){
  OS.openWin("safari"); if (!silent && page !== url){ if (page !== null || url) sBack.push(page); sFwd = []; } page = url;
  $("#sBack").disabled = !sBack.length; $("#sFwd").disabled = !sFwd.length; $("#sOut").hidden = $("#sReload").disabled = !url;
  if (!url){ $("#sUrl").textContent = "Favorites"; sView.innerHTML = `<div class="s-start"><h2>Favorites</h2><div class="s-faves">${PROJECTS.map(fave).join("")}</div><h2>Elsewhere</h2><div class="s-faves">${SITES.map(fave).join("")}</div></div>`; return; }
  $("#sUrl").textContent = url.replace(/^https?:\/\//,"").replace(/\/$/,""); $("#sOut").href = url;
  sView.innerHTML = `<iframe src="${esc(url)}" title="${esc(url)}" referrerpolicy="no-referrer"></iframe>${/^https/.test(url) ? `<div class="s-hint">Not loading? <a class="link" href="${esc(url)}" target="_blank" rel="noopener">Open in a new tab ${gi("ext")}</a></div>` : ""}`;
}
const fave = f => `<button data-u="${esc(f.url)}"><i>${f.iconHTML}</i><span>${esc(f.name)}</span></button>`;
sView.addEventListener("click", e => { const b = e.target.closest("[data-u]"); if (b) EMBED.test(b.dataset.u) ? browse(b.dataset.u) : openURL(b.dataset.u); });
$("#sBack").addEventListener("click", () => { sFwd.push(page); browse(sBack.pop(),true); }); $("#sFwd").addEventListener("click", () => { sBack.push(page); browse(sFwd.pop(),true); }); $("#sReload").addEventListener("click", () => browse(page,true));
OS.on("open", id => { if (id === "safari" && !sView.children.length) browse(null,true); }); OS.on("close", id => { if (id === "safari"){ sView.innerHTML = ""; page = null; sBack = []; sFwd = []; } });

/* ══ Calendar ══ */
const DAYS = ["sunday","monday","tuesday","wednesday","thursday","friday","saturday"], MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];
/* deterministic English → event. Every phrase it understands is removed; what's left is the title. */
OS.parseEvent = (src, now = new Date()) => {
  let s = " " + src.trim().replace(/\s+/g," ") + " ", date = null, h = null, m = 0, dur = null, loc = "", allDay = false, saidDate = false;
  const take = (re, fn) => { const x = s.match(re); if (x && fn(x) !== false){ s = s.slice(0,x.index) + " " + s.slice(x.index+x[0].length); return true; } return false; };
  const day = n => { const d = new Date(now.getFullYear(),now.getMonth(),now.getDate()+n); saidDate = true; return d; };
  const to24 = (hr,ap,ref) => { hr = +hr; if (hr > 23) return null; ap = ap?.[0].toLowerCase(); if (ap === "p" && hr < 12) hr += 12; if (ap === "a" && hr === 12) hr = 0; if (!ap && ref == null && hr >= 1 && hr <= 7) hr += 12; return hr; };
  take(/\sfor (?:(an?|half an|[\d.]+)\s*)(hours?|hrs?|h|minutes?|mins?|m)\b/i, x => { const n = /half/i.test(x[1]) ? .5 : /^an?$/i.test(x[1]) ? 1 : +x[1]; dur = Math.round(n*(/^h/i.test(x[2]) ? 60 : 1)); });
  take(/\sin (an?|\d+)\s*(minutes?|mins?|hours?|hrs?)\b/i, x => { const n = /^a/i.test(x[1]) ? 1 : +x[1], d = new Date(+now + n*(/^h/i.test(x[2]) ? 36e5 : 6e4)); date = new Date(d.getFullYear(),d.getMonth(),d.getDate()); h = d.getHours(); m = d.getMinutes(); saidDate = true; });
  take(/\s(day after tomorrow)\b/i, () => { date = day(2); }) || take(/\s(today|tonight|tomorrow|tmrw)\b/i, x => { date = day(/^tom|^tm/i.test(x[1]) ? 1 : 0); if (/night/i.test(x[1]) && h === null) h = 19; })
  || take(/\sin (a|\d+) (days?|weeks?)\b/i, x => { date = day((x[1] === "a" ? 1 : +x[1])*(/^w/i.test(x[2]) ? 7 : 1)); })
  || take(new RegExp(`\\s(?:on )?(?:(next|this) )?(${DAYS.map(d => `${d}|${d.slice(0,3)}`).join("|")}|tues|thurs?)\\b\\.?`,"i"), x => { const w = DAYS.findIndex(d => d.startsWith(x[2].toLowerCase().slice(0,3))); let n = (w - now.getDay() + 7) % 7 || 7; if (/next/i.test(x[1]||"") && n < 7 && w > now.getDay() && now.getDay() !== 0) n += 7; date = day(n); })
  || take(new RegExp(`\\s(?:on )?(${MONTHS.map(d => `${d}|${d.slice(0,3)}`).join("|")}|sept)\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?`,"i"), x => { const mo = MONTHS.findIndex(d => d.startsWith(x[1].toLowerCase().slice(0,3))); date = new Date(x[3] ? +x[3] : now.getFullYear(),mo,+x[2]); if (!x[3] && date < day(0)) date.setFullYear(date.getFullYear()+1); saidDate = true; })
  || take(/\s(?:on )?(\d{1,2})\/(\d{1,2})\b/, x => { if (+x[1] > 12 || +x[2] > 31) return false; date = new Date(now.getFullYear(),x[1]-1,+x[2]); if (date < day(0)) date.setFullYear(date.getFullYear()+1); saidDate = true; });
  take(/\s(?:from |at )?(\d{1,2})(?::(\d\d))?\s*(am|pm|a|p)?\s*(?:-|–|to|until)\s*(\d{1,2})(?::(\d\d))?\s*(am|pm|a|p)?\b/i, x => { if (!x[3] && !x[6] && !x[2] && !/\s(from|at) /i.test(x[0])) return false; let e = to24(x[4],x[6]); h = to24(x[1],x[3]||x[6]); if (h === null || e === null) return false; m = +(x[2]||0); if (!x[3] && x[6] && h > e) h -= 12; let d = e*60 + +(x[5]||0) - h*60 - m; if (d <= 0) d += 720; dur = d; })
  || take(/\s(?:at |@ ?)?(noon|midday|midnight)\b/i, x => { h = /mid(?!d)/i.test(x[1]) ? 0 : 12; })
  || take(/\s(?:at |@ ?)?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i, x => { h = to24(x[1],x[3]); m = +(x[2]||0); if (h === null) return false; })
  || take(/\s(?:at |@ ?)?(\d{1,2}):(\d\d)\b/, x => { h = to24(x[1]); m = +x[2]; if (h === null) return false; })
  || take(/\s(?:at|@) ?(\d{1,2})\b(?! ?\w+ (?:st|street|ave))/i, x => { h = to24(x[1]); if (h === null) return false; })
  || take(/\s(?:in the )?(morning|afternoon|evening)\b/i, x => { h = { m:9, a:14, e:18 }[x[1][0].toLowerCase()]; });
  take(/\s(?:at|@|in) ([A-Za-z0-9][^@]*?)\s*$/i, x => { loc = x[1].trim(); });
  const title = s.replace(/\s+/g," ").replace(/^\s*(?:on|at|from)\s|\s(?:on|at|from|,)\s*$/gi," ").trim();
  if (!saidDate && h === null) return null;
  if (!date){ date = day(0); if (h*60+m <= now.getHours()*60+now.getMinutes()) date.setDate(date.getDate()+1); }
  if (h === null) allDay = true; const start = new Date(date); if (!allDay) start.setHours(h,m);
  return { title:title ? title[0].toUpperCase()+title.slice(1) : "New event", start:+start, end:+start + (allDay ? 864e5 : (dur||60)*6e4), loc, allDay };
};
let events = load("no-events",[]), month = new Date(); month.setDate(1);
const hm = t => new Date(t).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}).replace(":00","");
const describe = e => `${new Date(e.start).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}${e.allDay ? ", all day" : `, ${hm(e.start)} – ${hm(e.end)}`}${e.loc ? " · "+e.loc : ""}`;
const gcal = e => { const d = new Date(e.start), f = t => { const x = new Date(t), p = n => String(n).padStart(2,"0"); return `${x.getFullYear()}${p(x.getMonth()+1)}${p(x.getDate())}` + (e.allDay ? "" : `T${p(x.getHours())}${p(x.getMinutes())}00`); }; return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action:"TEMPLATE", text:e.title, dates:`${f(d)}/${f(e.end)}`, location:e.loc })}`; };
function paintCal(){
  $("#calTitle").textContent = month.toLocaleDateString("en-US",{month:"long",year:"numeric"}); const first = new Date(month); first.setDate(1-month.getDay()); const today = new Date().toDateString();
  $("#calGrid").innerHTML = DAYS.map(d => `<div class="cal-h">${d.slice(0,3)}</div>`).join("") + Array.from({length:42},(_,i) => { const d = new Date(first); d.setDate(first.getDate()+i); const ev = events.filter(e => new Date(e.start).toDateString() === d.toDateString()).sort((a,b) => a.start-b.start);
    return `<div class="cal-d${d.getMonth() !== month.getMonth() ? " dim" : ""}${d.toDateString() === today ? " today" : ""}"><span>${d.getDate()}</span>${ev.slice(0,3).map(e => `<button class="cal-e" data-id="${e.id}" title="${esc(e.title)}">${e.allDay ? "" : `<small>${hm(e.start)}</small> `}${esc(e.title)}</button>`).join("")}</div>`; }).join("");
}
$("#calInput").addEventListener("input", e => { const p = OS.parseEvent(e.target.value); $("#calParse").innerHTML = p ? `<b>${esc(p.title)}</b> · ${esc(describe(p))}` : e.target.value.trim() ? "Add a day or a time…" : ""; });
$("#calForm").addEventListener("submit", e => { e.preventDefault(); const v = $("#calInput").value || (/coffee.*$/.exec($("#calInput").placeholder)||[""])[0], p = OS.parseEvent(v); if (!p){ $("#calParse").textContent = "I need a day or a time. I'm deterministic, not psychic."; return OS.sfx.beep(); }
  p.id = "e"+Date.now(); events.push(p); save("no-events",events); month = new Date(p.start); month.setDate(1); paintCal(); $("#calInput").value = ""; OS.sfx.pop();
  $("#calParse").innerHTML = `Added <b>${esc(p.title)}</b> · ${esc(describe(p))} <a class="link" href="${esc(gcal(p))}" target="_blank" rel="noopener">Add to Google Calendar ${gi("ext")}</a>`; $(`[data-id="${p.id}"]`)?.classList.add("flash"); });
$("#calGrid").addEventListener("click", e => { const b = e.target.closest(".cal-e"), ev = b && events.find(x => x.id === b.dataset.id); if (ev) OS.ask(ev.title, describe(ev), [["Done"],["Add to Google Calendar",() => openURL(gcal(ev))],["Delete",() => { events = events.filter(x => x !== ev); save("no-events",events); paintCal(); }]]); });
const shift = n => { month.setMonth(month.getMonth()+n); paintCal(); }; $("#calPrev").addEventListener("click",() => shift(-1)); $("#calNext").addEventListener("click",() => shift(1)); $("#calToday").addEventListener("click",() => { month = new Date(); month.setDate(1); paintCal(); });
OS.on("open", id => { if (id === "calendar") paintCal(); });

/* ══ Music ══ one tune on a synthesized set of Highland pipes. Notes are scheduled a little ahead */
const music = OS.music = { playing:false };
let bus = null, an = null, live = [], timer = 0, nextT = 0, step = 0;
/* Highland chanter: just-intoned over a 476 Hz low A, same figures as the bagpipe explainer */
const LOW_A = 476, CH = { G:.875, A:1, B:9/8, C:5/4, D:4/3, E:3/2, F:5/3, g:7/4, a:2 }, BEAT = 60/72;
const TUNE = "A1 D2 F.5 D.5 F2 E1 D2 B1 A2 A1 D2 F.5 D.5 F2 E1 a5 F1 a1.5 F.5 a.5 F.5 D2.5 F2 E1 D2 B1 A2 A1 D2 F.5 D.5 F2 E1 D5".split(" ").map(x => [x[0], +x.slice(1)]);
const AC = () => OS.audio()?.ac;
function osc(f,type,g,t=0,stop){ const a = AC(), o = a.createOscillator(), v = a.createGain(); if (type instanceof PeriodicWave) o.setPeriodicWave(type); else o.type = type; o.frequency.value = f; v.gain.value = g; o.connect(v); o.start(t); if (stop) o.stop(stop); return [o,v]; }
let reed = null; const reedWave = () => reed ??= AC().createPeriodicWave(new Float32Array(16), new Float32Array([0,.5,.8,1,.75,.55,.62,.36,.3,.2,.16,.12,.08,.06,.04,.03]));
function drones(g){ const a = AC(), lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500; const v = a.createGain(), n = a.currentTime; v.gain.setValueAtTime(0,n); v.gain.linearRampToValueAtTime(g,n+1.1); lp.connect(v).connect(bus); [[.25,"sawtooth",.5],[.5,"sawtooth",.34],[.5015,"sawtooth",.34]].forEach(([r,w,k]) => { const [o,x] = osc(LOW_A*r,w,k); x.connect(lp); live.push(o); }); }
let chanter = null;
function note(n){ const [p,d] = TUNE[n % TUNE.length], [o,v] = chanter, t = nextT; if (n === 0) v.gain.setTargetAtTime(.085,t,.02);
  /* a bag never stops, so repeated notes are split with a high-G grace note */
  o.frequency.setValueAtTime(LOW_A*CH.g,t); o.frequency.setValueAtTime(LOW_A*CH[p],t+(n ? .035 : 0)); return d*BEAT; }
function stopMusic(){ clearInterval(timer); if (bus){ const b = bus, l = live, n = AC().currentTime; b.gain.setTargetAtTime(0,n,.06); setTimeout(() => { l.forEach(o => { try { o.stop(); } catch {} }); b.disconnect(); },400); } bus = null; live = []; }
function playMusic(){ const a = OS.audio(); if (!a) return; stopMusic(); bus = a.ac.createGain(); an = a.ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = .8; bus.connect(an); an.connect(a.out);
  step = 0; drones(.13); const [o,v] = osc(LOW_A,reedWave(),0); v.connect(bus); chanter = [o,v]; live.push(o); nextT = a.ac.currentTime + 1.3;   /* strike in the drones first */ const tick = () => { while (bus && nextT < a.ac.currentTime+(document.hidden ? 1.5 : .3)) nextT += note(step++); }; tick(); timer = setInterval(tick,70); }
music.toggle = () => { music.playing = !music.playing; music.playing ? playMusic() : stopMusic(); OS.emit("music"); if (music.playing) viz(); };
music.levels = n => { if (!music.playing || !an) return Array(n).fill(.03); const d = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(d); return Array.from({length:n},(_,i) => { const k = Math.floor(2*Math.pow(60,i/n)); return Math.max(.03,d[k+1]/255); }); };
const mv = $("#muViz"), mg = mv.getContext("2d"); let vraf = 0;
function viz(){ cancelAnimationFrame(vraf); const L = music.levels(48), w = mv.width/48; mg.clearRect(0,0,mv.width,mv.height); mg.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent"); L.forEach((v,i) => { const h = v*mv.height; mg.globalAlpha = .35+v*.65; mg.beginPath(); mg.roundRect(i*w+2,(mv.height-h)/2,w-4,h,3); mg.fill(); }); if (music.playing && REG.music.open && !REG.music.min) vraf = requestAnimationFrame(viz); }
function paintMusic(){ const p = music.playing;
  [$("#muArt"),$("#ccArt")].forEach(a => a.classList.toggle("on",p));
  [$("#muPlay"),$("#ccPlay")].forEach(b => { b.innerHTML = gi(p ? "pause" : "play"); b.setAttribute("aria-label",p ? "Pause" : "Play"); }); }
$("#muTitle").textContent = $("#ccTitle").textContent = DATA.track.title; $("#muBy").textContent = $("#ccBy").textContent = DATA.track.by;
$("#muPlay").addEventListener("click",music.toggle); $("#ccPlay").addEventListener("click",music.toggle);
$("#muVol").value = OS.volume(); $("#muVol").addEventListener("input", e => OS.volume(+e.target.value));
OS.on("music",paintMusic); OS.on("open", id => { if (id === "music") viz(); }); paintMusic();

/* ══ Mail ══ hands a real draft to the visitor's own mail app */
const TPL = { role:["Let's talk about a role","Hi Nikko,\n\nI found your desktop. We're working on [what] at [where], and I think you'd be great for [role].\n\nFree for a call this week?\n\n"], collab:["An idea for a project","Hi Nikko,\n\nI'm building [thing]. It reminded me of your [project], and I'd love your take on [question].\n\n"], cabbage:["Urgent: cabbages","Hi Nikko,\n\nMy apartment is [size] and I can fit roughly [number] cabbages in it.\n\nPlease advise.\n\n"] };
const mailURL = g => { const s = $("#mailSubj").value || "Hello from your desktop", b = $("#mailBody").value; return g ? `https://mail.google.com/mail/?${new URLSearchParams({ view:"cm", to:OS.EMAIL, su:s, body:b })}` : `mailto:${OS.EMAIL}?subject=${encodeURIComponent(s)}&body=${encodeURIComponent(b)}`; };
$$("[data-tpl]").forEach(b => b.addEventListener("click", () => { [$("#mailSubj").value,$("#mailBody").value] = TPL[b.dataset.tpl]; $("#mailBody").focus(); }));
$("#mailGmail").addEventListener("pointerdown", e => { e.currentTarget.href = mailURL(true); }); $("#mailGmail").addEventListener("focus", e => { e.currentTarget.href = mailURL(true); }); $("#mailGmail").addEventListener("click", e => { e.currentTarget.href = mailURL(true); });
$("#mailForm").addEventListener("submit", e => { e.preventDefault(); OS.sfx.whoosh(); location.href = mailURL(); $("#mailMsg").textContent = `Draft handed to your mail app. If nothing opened: ${OS.EMAIL}`; });
OS.compose = subj => { OS.openWin("mail"); if (/role/.test(subj)) $('[data-tpl="role"]').click(); else { $("#mailSubj").value = subj; $("#mailBody").focus(); } };

/* ══ Calculator ══ */
let expr = "", fresh = false; const KEYS = ["AC","🥬","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","⌫","="];
$("#calcKeys").innerHTML = KEYS.map(k => `<button class="${/[÷×−+=]/.test(k) ? "op" : /[\d.]/.test(k) ? "" : "fn"}" data-k="${k}"${k === "🥬" ? ' title="Watts to cabbages" aria-label="Watts to cabbages"' : k === "⌫" ? ' aria-label="Delete"' : ""}>${k}</button>`).join("");
function calcKey(k){ const sub = $("#calcSub"); sub.textContent = "";
  if (k === "AC") expr = ""; else if (k === "⌫") expr = fresh ? "" : expr.slice(0,-1);
  else if (k === "="){ const v = OS.calc(expr); if (expr){ sub.textContent = expr + " ="; expr = Number.isFinite(v) ? String(+v.toPrecision(12)) : "Error"; fresh = true; } return paintCalc(); }
  else if (k === "🥬"){ const v = OS.calc(expr||"0"), c = OS.cabbages(v); if (Number.isFinite(v)){ sub.textContent = `${OS.fmt(v)} W in cabbages`; expr = String(Math.round(c.n)); fresh = true; if (v) OS.unlock("cpw"); } return paintCalc(); }
  else { if (expr === "Error" || fresh && /[\d.]/.test(k)) expr = ""; if (/[÷×−+]/.test(k) && /[÷×−+]$/.test(expr)) expr = expr.slice(0,-1); if (expr.length < 24) expr += k; } fresh = false; paintCalc(); }
const paintCalc = () => { const o = $("#calcOut"), t = (expr||"0").replace(/\d+(?:\.\d*)?(?!e)/g, n => { const [i,f] = n.split("."); return (+i).toLocaleString("en-US") + (f !== undefined ? "."+f : ""); }); o.textContent = /e/i.test(expr) ? expr : t; o.style.fontSize = clamp(330/Math.max(8,o.textContent.length),15,40) + "px"; };
$("#calcKeys").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (b) calcKey(b.dataset.k); });
document.addEventListener("keydown", e => { if (OS.activeId() !== "calculator" || e.metaKey || e.ctrlKey || e.target.matches?.("input,textarea,[contenteditable]")) return; const k = { "/":"÷","*":"×","-":"−",Enter:"=",Backspace:"⌫",c:"AC" }[e.key] || e.key; if (KEYS.includes(k)){ e.preventDefault(); e.stopPropagation(); calcKey(k); } });

/* ══ Activity Monitor ══ */
let procs = DATA.processes.map(([name,user,cpu,mem,quit],i) => ({ i,name,user,base:cpu,cpu,mem,quit })), chosen = null, monT = 0; const load5 = Array(60).fill(20);
function paintMon(){ procs.forEach(p => { p.cpu = Math.max(0,p.base*(.75+Math.random()*.5)); }); load5.push(clamp(procs.reduce((a,p) => a+p.cpu,0)*.8,4,100)); load5.shift();
  $("#monBody").innerHTML = [...procs].sort((a,b) => b.cpu-a.cpu).map(p => `<tr data-p="${p.i}" class="${chosen === p.i ? "on" : ""}"><td>${esc(p.name)}</td><td class="tnum">${p.cpu.toFixed(1)}</td><td class="tnum">${esc(p.mem)}</td><td>${esc(p.user)}</td></tr>`).join(""); $("#monQuit").disabled = !procs.some(p => p.i === chosen);
  const c = $("#monGraph"), g = c.getContext("2d"), w = c.width/59; g.clearRect(0,0,c.width,c.height); g.beginPath(); load5.forEach((v,i) => g.lineTo(i*w,c.height-v/100*c.height)); g.strokeStyle = "#32d74b"; g.lineWidth = 3; g.stroke(); g.lineTo(c.width,c.height); g.lineTo(0,c.height); g.fillStyle = "rgba(50,215,75,.18)"; g.fill(); }
$("#monBody").addEventListener("click", e => { const r = e.target.closest("[data-p]"); if (r){ chosen = +r.dataset.p; $$("#monBody tr").forEach(x => x.classList.toggle("on",x === r)); $("#monQuit").disabled = false; } });
$("#monQuit").addEventListener("click", () => { const p = procs.find(x => x.i === chosen); if (!p) return; $("#monMsg").textContent = p.quit; if (/^(kernel|WindowS|exabyte|ice)/.test(p.name)) return OS.sfx.beep(); procs = procs.filter(x => x !== p); chosen = null; paintMon(); });
OS.on("open", id => { if (id !== "monitor") return; clearInterval(monT); paintMon(); monT = setInterval(() => { if (REG.monitor.open && !REG.monitor.min && !document.hidden) paintMon(); },1600); }); OS.on("close", id => { if (id === "monitor") clearInterval(monT); });

/* ══ System Settings ══ */
const root = document.documentElement, ACCENTS = { Blue:"#0A84FF", Purple:"#A550EB", Pink:"#F74F9E", Red:"#FF5257", Orange:"#F7821B", Honey:"#E9A800", Cabbage:"#4FA83D", Graphite:"#8C8C92" };
let prefs = { accent:"Blue", dock:50, mag:50, ...load("no-prefs",{}) };
function applyPrefs(){ root.style.setProperty("--acc",ACCENTS[prefs.accent]||ACCENTS.Blue); root.toggleAttribute("data-accent",prefs.accent !== "Blue"); root.style.setProperty("--dock-want",prefs.dock+"px"); OS.magnify = prefs.mag/100; save("no-prefs",prefs); if (REG.music.open) viz(); }
const rng = (id,label,min,max,v) => `<label class="set-row"><span>${label}</span><input type="range" data-rng="${id}" min="${min}" max="${max}" value="${v}"></label>`;
const apMode = () => { try { return localStorage.getItem("no-appearance") || "auto"; } catch { return "auto"; } };
const PANES = {
  wallpaper:["Wallpaper",["image","cyan"],() => `<p class="muted">New York, Live follows the real sun, moon and weather over the city, including the Empire State Building's holiday lights.</p><div class="wp-grid">${OS.WALLPAPERS.map(w => `<button class="wp-thumb${w.id === OS.wallpaperId() ? " active" : ""}${w.live ? " wp-live" : ""}" data-wp="${w.id}" ${w.file ? `style="background-image:url('${w.file}')"` : ""} aria-label="Set ${w.name} wallpaper"><span>${w.name}</span></button>`).join("")}</div>`],
  appearance:["Appearance",["half","gray"],() => `<div class="seg" role="group" aria-label="Appearance">${["light","dark","auto"].map(m => `<button data-ap="${m}" aria-pressed="${apMode() === m}">${m[0].toUpperCase()+m.slice(1)}</button>`).join("")}</div><h4>Accent color</h4><div class="swatches">${Object.entries(ACCENTS).map(([n,c]) => `<button data-ac="${n}" aria-pressed="${prefs.accent === n}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join("")}</div>`],
  dock:["Desktop & Dock",["dock","blue"],() => rng("dock","Dock size",34,64,prefs.dock) + rng("mag","Magnification",0,100,prefs.mag) + `<div class="set-row"><span>Desktop icons and Solar widget</span><button class="btn-sub" data-act="cleanup">Clean Up</button></div>`],
  sound:["Sound",["vol","pink"],() => rng("vol","Output volume",0,100,OS.volume()) + `<div class="set-row"><span>Alert sound</span><button class="btn-sub" data-snd>Play</button></div>`],
  privacy:["Privacy & Reset",["lock","purple"],() => `<p>Notes, events, stickies and settings live in this browser and are never sent anywhere. The wallpaper asks Open-Meteo for New York's weather; it doesn't ask for your location.</p><div class="set-row"><span>Forget everything<small>Secrets, stickies, events, layout</small></span><button class="btn-sub" data-reset>Reset…</button></div>`]
};
let pane = "wallpaper";
function paintSet(){ $("#setSide").innerHTML = Object.entries(PANES).map(([k,[n,i]]) => `<button data-pane="${k}" class="${k === pane ? "on" : ""}"><i class="tl-ic t-${i[1]}">${gi(i[0])}</i>${esc(n)}</button>`).join(""); $("#setPane").innerHTML = `<h3>${esc(PANES[pane][0])}</h3>${PANES[pane][2]()}`; OS.fillRanges();
  const live = $(".wp-live"), src = $("#scene"); if (live && !src.hidden && src.width){ const t = document.createElement("canvas"); t.width = 360; t.height = 225; t.getContext("2d").drawImage(src,0,0,src.width,src.height,0,0,360,225); live.style.backgroundImage = `url(${t.toDataURL("image/jpeg",.7)})`; } }
OS.settings = p => { pane = PANES[p] ? p : pane; paintSet(); OS.openWin("settings"); }; OS.on("open", id => { if (id === "settings") paintSet(); });
$("#setSide").addEventListener("click", e => { const b = e.target.closest("[data-pane]"); if (b){ pane = b.dataset.pane; paintSet(); } });
$("#setPane").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.wp){ OS.applyWallpaper(d.wp,true); paintSet(); } else if (d.ac){ prefs.accent = d.ac; applyPrefs(); paintSet(); } else if ("snd" in d) OS.sfx.beep();
  else if (d.ap){ if (d.ap === "auto"){ try { localStorage.removeItem("no-appearance"); } catch {} OS.applyAppearance(matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"); } else OS.applyAppearance(d.ap,true); paintSet(); }
  else if ("reset" in d) OS.ask("Forget everything?","Settings, stickies, events and found secrets will be erased from this browser.",[["Reset",() => { try { Object.keys(localStorage).filter(k => k.startsWith("no-")).forEach(k => localStorage.removeItem(k)); sessionStorage.clear(); } catch {} location.reload(); }],["Cancel"]]); });
$("#setPane").addEventListener("input", e => { const d = e.target.dataset, v = +e.target.value; if (d.rng === "vol") OS.volume(v); else if (d.rng){ prefs[d.rng] = v; applyPrefs(); } });
matchMedia("(prefers-color-scheme: light)").addEventListener("change", e => { if (apMode() === "auto") OS.applyAppearance(e.matches ? "light" : "dark"); });
applyPrefs();
})();
