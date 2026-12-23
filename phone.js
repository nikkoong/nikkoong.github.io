/* Nicholas Ong — phone behaviour. One app at a time, a home bar instead of the Dock,
   the system back gesture, and room for the on-screen keyboard. Layout is in desktop.css. */
(() => {
"use strict";
const OS = window.OS, { $, REG, reduce } = OS, root = document.documentElement, body = document.body;
const bar = $("#homeBar"), open = () => Object.values(REG).filter(s => s.open && !s.min);

/* one app at a time: opening one puts the others away, still running */
OS.on("open", id => {
  if (OS.isPhone()) open().forEach(s => { if (s.id !== id){ s.min = true; OS.hideElement(s.el); } });
  sync();
});
["close","minimize","resize"].forEach(e => OS.on(e, sync));
addEventListener("resize", sync);

/* back gesture = go home. Not when embedded: that history belongs to the page around us */
const own = window.top === window; let pushed = false, timer = 0;
function sync(){
  clearTimeout(timer);
  timer = setTimeout(() => {
    const on = OS.isPhone() && open().length > 0;
    if (OS.covered !== on){ OS.covered = on; body.classList.toggle("in-app", on); bar.hidden = !on; OS.emit("covered", on); }
    if (!own) return;
    if (on && !pushed){ history.pushState({ app:1 }, ""); pushed = true; }
    else if (!on && pushed){ pushed = false; if (history.state?.app) history.back(); }
  }, 0);
}
addEventListener("popstate", () => { if (pushed){ pushed = false; home(); } });

function home(slow){
  const ids = open().map(s => s.id);
  if (slow && ids.length && !reduce){ OS.shiftHeld = true; OS.minimizeWin(ids[0], true); OS.shiftHeld = false; }
  else ids.forEach(id => OS.minimizeWin(id));
  document.activeElement?.blur?.(); sync();
}
OS.goHome = home;

/* tap, swipe up, or hold for the phone version of ⇧-minimize */
let y0 = null, held = 0, done = false;
bar.addEventListener("pointerdown", e => { y0 = e.clientY; done = false; bar.setPointerCapture(e.pointerId);
  held = setTimeout(() => { done = true; home(true); }, 550); });
bar.addEventListener("pointermove", e => { if (y0 !== null && !done && y0 - e.clientY > 14){ done = true; clearTimeout(held); home(); } });
["pointerup","pointercancel"].forEach(t => bar.addEventListener(t, () => { y0 = null; clearTimeout(held); }));
bar.addEventListener("click", () => { if (!done) home(); done = false; });
bar.addEventListener("contextmenu", e => e.preventDefault());

/* keep the text field above the on-screen keyboard */
const vv = window.visualViewport;
const fit = () => {
  const kb = OS.isPhone() && vv.scale < 1.05 && root.clientHeight - vv.height > 120;
  body.classList.toggle("kb", kb);
  if (kb){ root.style.setProperty("--vvh", vv.height + "px"); scrollTo(0,0); } else root.style.removeProperty("--vvh");
};
vv?.addEventListener("resize", fit);

/* sidebars become swipeable chip rows; keep the chosen chip in view */
const center = () => { if (OS.isPhone()) document.querySelectorAll(".window:not([hidden]) :is(.side,.feat-nav) :is(.on,.active)").forEach(b => {
  const p = b.closest(".side,.feat-nav"); if (p.scrollWidth > p.clientWidth) p.scrollTo({ left:b.offsetLeft - p.offsetLeft - (p.clientWidth-b.offsetWidth)/2, behavior:reduce ? "auto" : "smooth" }); }); };
document.addEventListener("click", e => { if (e.target.closest(".side,.feat-nav")) setTimeout(center, 30); });
OS.on("open", () => setTimeout(center, 60));
})();
