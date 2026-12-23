/* Nicholas Ong — "New York, Live" wallpaper.
   A canvas skyline lit by the real sun position over NYC, plus the shared
   astronomy + weather helpers the widgets use. No assets, no libraries.
   #scene   — static layer: sky, stars, buildings, rooftop. Repainted once a minute.
   #sceneFx — animated layer: clouds, plane, steam, fan, rain/snow. ~12–24 fps. */
(() => {
"use strict";
const OS = window.OS, { $, clamp, reduce } = OS;
const NYC = { lat:40.7128, lon:-74.006 };
const RAD = Math.PI/180, TAU = Math.PI*2;
const lerp = (a,b,k) => a + (b-a)*k;
const smooth = x => { x = clamp(x,0,1); return x*x*(3-2*x); };
/* deterministic randomness, so the city is the same city every visit */
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed>>>15, 1|seed);
  t = t + Math.imul(t ^ t>>>7, 61|t) ^ t; return ((t ^ t>>>14)>>>0) / 4294967296; };

/* ── astronomy (NOAA low-precision solar position; good to a fraction of a degree) ── */
function sun(date = OS.now(), { lat, lon } = NYC){
  const d = date/864e5 + 2440587.5 - 2451545;
  const g = (357.529 + .98560028*d)*RAD, q = 280.459 + .98564736*d;
  const L = (q + 1.915*Math.sin(g) + .02*Math.sin(2*g))*RAD, e = (23.439 - 3.6e-7*d)*RAD;
  const dec = Math.asin(Math.sin(e)*Math.sin(L));
  const ra = Math.atan2(Math.cos(e)*Math.sin(L), Math.cos(L))/RAD;
  const gmst = 280.46061837 + 360.98564736629*d;
  let ha = (gmst + lon - ra) % 360; if (ha > 180) ha -= 360; if (ha < -180) ha += 360;
  const alt = Math.asin(Math.sin(lat*RAD)*Math.sin(dec) + Math.cos(lat*RAD)*Math.cos(dec)*Math.cos(ha*RAD))/RAD;
  return { alt, ha, dec:dec/RAD };
}
/* hour angle at which a body of this declination crosses the horizon */
const horizonHA = dec => Math.acos(clamp((Math.sin(-.833*RAD) - Math.sin(NYC.lat*RAD)*Math.sin(dec*RAD)) /
  (Math.cos(NYC.lat*RAD)*Math.cos(dec*RAD)), -1, 1))/RAD;
/* clear-sky global horizontal irradiance, W/m² (Haurwitz) */
const irradiance = alt => alt <= 0 ? 0 : 1098*Math.sin(alt*RAD)*Math.exp(-.057/Math.sin(alt*RAD));
const moonPhase = date => (((date - Date.UTC(2000,0,6,18,14))/864e5/29.530588853) % 1 + 1) % 1;

/* scrubbed time: the Solar widget can drag the whole city through the day */
let scrub = null;
OS.now = () => scrub ?? Date.now();
OS.scrubTo = t => { scrub = t; paint(); OS.emit("scene"); };
OS.nycHour = (t = OS.now()) => {
  const [h,m] = new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})
    .format(t).split(":"); return +h + m/60;
};
Object.assign(OS, { sun, horizonHA, irradiance, moonPhase });

/* ── weather: live from Open-Meteo (no key, no cookies); NYC monthly normals if it can't be reached ── */
const NORMALS_F = [34,36,43,54,63,72,78,76,69,58,48,39];
OS.weather = { live:false, tempF:NORMALS_F[new Date().getMonth()], code:null, wind:8 };
const WMO = c => c == null ? ["Typical for the month","🌡️"] : c === 0 ? ["Clear","☀️"] : c <= 2 ? ["Partly cloudy","⛅️"] :
  c === 3 ? ["Overcast","☁️"] : c <= 48 ? ["Fog","🌫️"] : c <= 57 ? ["Drizzle","🌦️"] : c <= 67 ? ["Rain","🌧️"] :
  c <= 77 ? ["Snow","🌨️"] : c <= 82 ? ["Showers","🌧️"] : c <= 86 ? ["Snow showers","🌨️"] : ["Thunderstorm","⛈️"];
OS.weatherText = () => WMO(OS.weather.code);
const setWeather = w => { OS.weather = { live:true, ...w }; OS.emit("weather"); paint(); };
async function loadWeather(){
  try {
    const c = JSON.parse(sessionStorage.getItem("no-weather"));
    if (c && Date.now() - c.at < 18e5) return setWeather(c.w);
  } catch {}
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.006&current=temperature_2m,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph",
      { credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout?.(8000) });
    if (!r.ok) return;
    const { current:c } = await r.json();
    if (typeof c?.temperature_2m !== "number") return;
    const w = { tempF:c.temperature_2m, code:c.weather_code, wind:c.wind_speed_10m };
    try { sessionStorage.setItem("no-weather", JSON.stringify({ at:Date.now(), w })); } catch {}
    setWeather(w);
  } catch {}
}

/* ── palette, keyed by sun altitude: [top, mid, horizon, haze/far buildings, near buildings] ── */
const SKY = [
  [-18, [5,7,20],    [12,16,42],   [34,34,72],    [22,24,52],   [8,9,20]],
  [-10, [9,14,40],   [30,36,84],   [84,62,112],   [38,38,78],   [10,12,28]],
  [ -4, [24,38,90],  [106,78,136], [240,132,104], [86,66,112],  [20,18,42]],
  [  1, [52,84,150], [190,132,150],[255,176,104], [150,108,124],[40,34,60]],
  [  8, [70,128,200],[158,186,216],[255,220,172], [150,154,176],[62,66,92]],
  [ 24, [44,116,206],[112,176,232],[206,230,244], [150,178,204],[74,92,120]],
  [ 60, [32,104,204],[96,168,234], [200,230,248], [152,184,212],[82,102,132]]
];
function palette(alt){
  let i = 0; while (i < SKY.length-2 && alt > SKY[i+1][0]) i++;
  const a = SKY[i], b = SKY[i+1], k = clamp((alt - a[0])/(b[0]-a[0]),0,1);
  let c = a.slice(1).map((v,j) => v.map((x,n) => lerp(x, b[j+1][n], k)));
  if (OS.weather.live && OS.weather.code >= 3){          /* overcast drains the colour */
    const m = OS.weather.code >= 51 ? .55 : .4;
    c = c.map(v => { const g = (v[0]+v[1]+v[2])/3*.92; return v.map(x => lerp(x,g,m)); });
  }
  return c;
}
const css = (c,a=1) => `rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const mix = (a,b,k) => a.map((v,i) => lerp(v,b[i],k));

/* ── the city ── */
const cv = $("#scene"), fx = $("#sceneFx");
const g = cv.getContext("2d"), f = fx.getContext("2d");
let W = 0, H = 0, live = false, city = null, stars = [], clouds = [], flakes = [], sceneState = {};

function build(){
  const r = rng(98), layers = [];
  const horizon = H*.855, u = H/900;                      /* u = 1 at a 900px-tall viewport */
  const row = (n, minH, maxH, minW, maxW) => {
    const out = []; let x = -20;
    while (x < W + 20){
      const w = lerp(minW,maxW,r())*u, c = 1 - Math.abs((x/W) - .5)*.7;
      out.push({ x, w, h:lerp(minH,maxH,Math.pow(r(),1.7))*u*c, top:r(), seed:r()*1e9|0 });
      x += w + (r() < .16 ? 5*u : 0);
    }
    return out;
  };
  layers.push({ depth:0, list:row(0, 120, 270, 22, 50) });
  const mid = row(1, 110, 310, 30, 66);
  layers.push({ depth:.55, list:mid });
  /* landmarks sit in the middle layer, spaced so windows never cover all of them */
  const lm = (at, w, h, kind) => ({ x:W*at - w*u/2, w:w*u, h:h*u, kind, seed:at*1e6|0 });
  layers.push({ depth:.8, list:[
    lm(.055, 44, 330, "slant"), lm(.155, 68, 455, "empire"), lm(.29, 20, 420, "pencil"), lm(.42, 58, 400, "chrysler"),
    lm(.575, 24, 400, "pencil"), lm(.70, 66, 480, "wtc"), lm(.80, 46, 330, "slant"), lm(.93, 60, 380, "empire")] });
  layers.push({ depth:1, list:row(2, 62, 178, 44, 96) });
  city = { layers, horizon, u };
  stars = Array.from({length:150}, () => ({ x:r()*W, y:Math.pow(r(),1.5)*H*.6, s:.4+r()*1.1, p:r()*TAU }));
  clouds = Array.from({length:6}, () => ({ x:r()*W, y:H*(.08+r()*.3), w:(170+r()*260)*u, v:2+r()*4,
    puffs:Array.from({length:7}, () => [r()-.5, (r()-.5)*.24, .18+r()*.2]) }));
  flakes = Array.from({length:170}, () => ({ x:r()*W, y:r()*H, z:.4+r()*.6, p:r()*TAU }));
}

/* building outline; returns the y where window rows may begin */
function outline(c, b, base, u){
  const { x, w, h, kind } = b, y = base - h, m = x + w/2;
  c.beginPath();
  if (kind === "empire"){
    c.moveTo(x,base);
    [[0,.42],[.10,.42],[.10,.68],[.20,.68],[.20,.80],[.32,.80],[.32,.86],[.42,.86],[.42,.91]].forEach(([dx,k]) => c.lineTo(x+w*dx, base-h*k));
    c.lineTo(m-1.6*u, base-h*.93); c.lineTo(m, y-14*u); c.lineTo(m+1.6*u, base-h*.93);
    [[.42,.91],[.42,.86],[.32,.86],[.32,.80],[.20,.80],[.20,.68],[.10,.68],[.10,.42],[0,.42]].forEach(([dx,k]) => c.lineTo(x+w*(1-dx), base-h*k));
    c.lineTo(x+w,base);
  } else if (kind === "chrysler"){
    c.moveTo(x,base); c.lineTo(x,base-h*.5); c.lineTo(x+w*.14,base-h*.5); c.lineTo(x+w*.14,base-h*.7);
    c.bezierCurveTo(x+w*.16,base-h*.82, m-w*.07,base-h*.85, m-1.4*u,base-h*.9);
    c.lineTo(m,y-20*u); c.lineTo(m+1.4*u,base-h*.9);
    c.bezierCurveTo(m+w*.07,base-h*.85, x+w*.84,base-h*.82, x+w*.86,base-h*.7);
    c.lineTo(x+w*.86,base-h*.5); c.lineTo(x+w,base-h*.5); c.lineTo(x+w,base);
  } else if (kind === "wtc"){
    c.moveTo(x,base); c.lineTo(x+w*.2,base-h*.84); c.lineTo(m-1.8*u,base-h*.84); c.lineTo(m-.6*u,y);
    c.lineTo(m+.6*u,y); c.lineTo(m+1.8*u,base-h*.84); c.lineTo(x+w*.8,base-h*.84); c.lineTo(x+w,base);
  } else if (kind === "slant"){
    c.moveTo(x,base); c.lineTo(x,base-h*.86); c.lineTo(x+w,y); c.lineTo(x+w,base);
  } else {
    c.moveTo(x,base); c.lineTo(x,y);
    if (b.top > .82){ c.lineTo(m-w*.2,y); c.lineTo(m-w*.2,y-9*u); c.lineTo(m+w*.2,y-9*u); c.lineTo(m+w*.2,y); }
    else if (b.top > .72){ c.lineTo(m-.8*u,y); c.lineTo(m-.8*u,y-24*u); c.lineTo(m+.8*u,y-24*u); c.lineTo(m+.8*u,y); }
    c.lineTo(x+w,y); c.lineTo(x+w,base);
  }
  c.closePath();
}
/* share of lit windows over a New York evening — the city does, in fact, sleep a little */
function litShare(alt, hour){
  const dark = smooth((4 - alt)/12);
  const late = hour < 5 ? .34 : hour < 7 ? .5 : hour >= 23 ? .6 : 1;
  return dark*late*.5;
}

function paintStatic(){
  const t = OS.now(), s = sun(new Date(t)), alt = s.alt, hour = OS.nycHour(t);
  const [top, mid, hor, far, near] = palette(alt), night = smooth((-2 - alt)/10);
  const { horizon, u, layers } = city, lit = litShare(alt, hour);
  const cloudy = OS.weather.live && OS.weather.code >= 3;
  sceneState = { alt, night, hor, near, hour, cloudy };

  const sky = g.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,css(top)); sky.addColorStop(.55,css(mid)); sky.addColorStop(1,css(hor));
  g.fillStyle = sky; g.fillRect(0,0,W,H);

  /* sun and moon travel east (left) → west (right): we're looking south */
  const place = (ha, a) => [W*(.5 + ha/210), horizon - (Math.sin(clamp(a,-20,72)*RAD)/Math.sin(72*RAD))*horizon*.86];
  const [sx, sy] = place(s.ha, alt);
  if (alt > -9){
    const warm = mix([255,150,80],[255,244,214],smooth(alt/22));
    const glow = g.createRadialGradient(sx,sy,0,sx,sy,H*.62);
    glow.addColorStop(0,css(warm,cloudy?.3:.75)); glow.addColorStop(.12,css(warm,cloudy?.2:.35)); glow.addColorStop(1,css(warm,0));
    g.fillStyle = glow; g.fillRect(0,0,W,H);
    if (!cloudy){ g.fillStyle = css(mix(warm,[255,255,255],.55)); g.beginPath(); g.arc(sx,sy,lerp(27,19,smooth(alt/30))*u,0,TAU); g.fill(); }
  }
  if (night > .05 && !cloudy){
    stars.forEach(st => { g.globalAlpha = night*(.35+.65*Math.abs(Math.sin(st.p))); g.fillStyle = "#fff";
      g.fillRect(st.x,st.y,st.s,st.s); });
    g.globalAlpha = 1;
  }
  /* the moon trails the sun by its phase */
  const ph = moonPhase(t); let mha = s.ha - ph*360; while (mha < -180) mha += 360;
  const malt = 52*Math.cos(mha*RAD*.95), [mx,my] = place(mha, malt);
  if (malt > 2 && alt < 6 && !cloudy){
    const R = 19*u, a = smooth((6-alt)/10);
    const halo = g.createRadialGradient(mx,my,R*.6,mx,my,R*7);
    halo.addColorStop(0,`rgba(200,214,255,${.26*a})`); halo.addColorStop(1,"rgba(200,214,255,0)");
    g.fillStyle = halo; g.fillRect(mx-R*7,my-R*7,R*14,R*14);
    g.save(); g.globalAlpha = a; g.beginPath(); g.arc(mx,my,R,0,TAU); g.clip();
    g.fillStyle = css(mix(top,[70,76,110],.45)); g.fillRect(mx-R,my-R,2*R,2*R);
    g.fillStyle = "#f3f0e2"; g.beginPath();
    const wax = ph < .5, k = Math.cos(ph*TAU);              /* +1 new … −1 full */
    g.arc(mx,my,R,-Math.PI/2,Math.PI/2,!wax);
    g.ellipse(mx,my,Math.abs(k)*R,R,0,Math.PI/2,-Math.PI/2, wax ? k > 0 : k < 0);
    g.fill(); g.restore();
  }

  layers.forEach(layer => {
    const body = mix(mix(hor,far,.62), near, layer.depth);
    layer.list.forEach(b => {
      const r = rng(b.seed), shade = mix(body, r() < .5 ? [0,0,0] : far, .05 + r()*.1);
      const base = horizon + 30*u;
      outline(g, b, base, u);
      const face = g.createLinearGradient(0,base-b.h,0,base);
      face.addColorStop(0,css(shade)); face.addColorStop(1,css(mix(shade,hor,.32*(1-layer.depth*.55))));
      g.fillStyle = face; g.fill();
      /* the side facing the sun catches light */
      if (alt > -3 && alt < 40 && !cloudy && layer.depth > .3){
        const east = sx < b.x + b.w/2, e = g.createLinearGradient(b.x,0,b.x+b.w,0), a = .3*smooth((alt+3)/8)*(1-alt/60);
        e.addColorStop(east?0:1,css([255,206,150],a)); e.addColorStop(east?.5:.5,css([255,206,150],0));
        g.fillStyle = e; g.fill();
      }
      if (layer.depth < .3 && lit < .05) return;
      g.save(); g.clip();
      /* windows are batched by colour: one fill per tone instead of one per window */
      const tones = Array.from({length:9}, () => new Path2D());
      const px = lerp(3.4,5,layer.depth)*u, py = lerp(5,8,layer.depth)*u, ww = px*.5, wh = py*.46;
      for (let y = base - b.h + 6*u; y < base; y += py) for (let x = b.x + px*.6; x < b.x + b.w - ww; x += px){
        const v = r(), tone = r();
        if (v < lit*(layer.depth < .3 ? .5 : 1)) tones[tone*8|0].rect(x,y,ww,wh);
        else if (layer.depth >= .55 && alt > -4) tones[8].rect(x,y,ww,wh);
      }
      tones.forEach((path,i) => { const k = (i+.5)/8;
        g.fillStyle = i === 8 ? css(mix(shade,[0,0,0],.3),.32) :
          i < 6 ? `rgba(255,${200+k*40|0},${120+k*60|0},${.45+k*.5})` : `rgba(196,222,255,${.4+k*.3})`;
        g.fill(path); });
      g.restore();
      const cx = b.x + b.w/2, on = smooth((2-alt)/8);
      if (b.kind === "empire" && on){                       /* crown lights */
        g.save(); outline(g,b,base,u); g.clip();
        const l = g.createLinearGradient(0,base-b.h*.93,0,base-b.h*.66), [c1,c2] = crownColors(t);
        l.addColorStop(0,css(c1,.95*on)); l.addColorStop(.6,css(c2,.65*on)); l.addColorStop(1,css(c2,0));
        g.fillStyle = l; g.fillRect(b.x,base-b.h*1.05,b.w,b.h*.42); g.restore();
      } else if (b.kind === "chrysler" && on){
        g.strokeStyle = `rgba(255,240,205,${.85*on})`; g.lineWidth = 1.3*u;
        for (let i=0;i<4;i++){ g.beginPath(); g.arc(cx, base-b.h*(.705+i*.036), b.w*(.27-i*.058), Math.PI*1.08, Math.PI*1.92); g.stroke(); }
      } else if (b.kind === "wtc" && !cloudy){
        g.fillStyle = css([255,255,255],.10); g.beginPath();
        g.moveTo(cx,base-b.h*.84); g.lineTo(b.x+b.w*.2,base-b.h*.84); g.lineTo(cx,base); g.closePath(); g.fill();
      }
    });
    /* atmospheric haze between layers */
    const hz = g.createLinearGradient(0,horizon-150*u,0,horizon+40*u);
    hz.addColorStop(0,css(hor,0)); hz.addColorStop(1,css(hor,.34*(1-layer.depth)+.04));
    g.fillStyle = hz; g.fillRect(0,horizon-150*u,W,190*u);
  });
  rooftop(g, u, near, alt, night);
}
/* the Empire State really does change colours; so does this one */
function crownColors(t){
  const d = new Date(t), m = d.getMonth(), day = d.getDate();
  if (m === 11 && day > 17) return [[255,70,70],[90,255,120]];
  if (m === 6 && day < 6)   return [[255,80,80],[90,140,255]];
  if (m === 9 && day > 24)  return [[255,150,40],[255,110,20]];
  if (m === 3 && day === 22) return [[90,255,140],[60,210,110]];
  if (m === 1 && day === 14) return [[255,110,150],[255,60,100]];
  return [[255,250,235],[255,226,170]];
}

/* foreground: one rooftop with everything Nikko writes about on it */
function rooftop(c, u, near, alt, night){
  const y = H*.885, ink = mix(near,[0,0,0],.45), edge = mix(ink,[255,235,210],.16 + .12*smooth(alt/15));
  c.fillStyle = css(ink); c.fillRect(0,y,W,H-y);
  c.fillStyle = css(edge); c.fillRect(0,y,W,2.5*u);
  c.fillStyle = css(mix(ink,[255,255,255],.05)); for (let x=0;x<W;x+=26*u) c.fillRect(x,y+12*u,24*u,1);

  /* water tower */
  const tx = W*.905, ty = y; c.fillStyle = css(ink); c.strokeStyle = css(ink); c.lineWidth = 3.4*u;
  c.beginPath(); [[-27,-6],[27,6],[-9,-2],[9,2]].forEach(([a,b]) => { c.moveTo(tx+a*u,ty); c.lineTo(tx+(a-b)*u,ty-74*u); });
  c.moveTo(tx-27*u,ty-8*u); c.lineTo(tx+22*u,ty-66*u); c.moveTo(tx+27*u,ty-8*u); c.lineTo(tx-22*u,ty-66*u); c.stroke();
  const tank = c.createLinearGradient(tx-32*u,0,tx+32*u,0), wood = mix(ink,[150,98,62],.36);
  tank.addColorStop(0,css(mix(wood,[255,214,160],.22))); tank.addColorStop(.35,css(wood)); tank.addColorStop(1,css(ink));
  c.fillStyle = tank; c.fillRect(tx-31*u,ty-146*u,62*u,74*u);
  c.fillStyle = css(ink); c.beginPath(); c.moveTo(tx-36*u,ty-145*u); c.lineTo(tx,ty-176*u); c.lineTo(tx+36*u,ty-145*u); c.fill();
  c.fillStyle = css(ink,.75); [-132,-114,-92].forEach(d => c.fillRect(tx-31*u,ty+d*u,62*u,1.8*u));

  /* solar panels */
  for (let i=0;i<3;i++){
    const px = W*.022 + i*78*u;
    c.fillStyle = css(ink); c.fillRect(px+34*u,y-24*u,4*u,24*u);
    c.beginPath(); c.moveTo(px,y-10*u); c.lineTo(px+18*u,y-46*u); c.lineTo(px+84*u,y-46*u); c.lineTo(px+66*u,y-10*u); c.closePath();
    const pv = c.createLinearGradient(px,y-46*u,px+70*u,y);
    pv.addColorStop(0,css(mix([26,46,104],[190,220,255],.5*smooth(alt/25)))); pv.addColorStop(1,css(mix([12,20,52],ink,.3)));
    c.fillStyle = pv; c.fill(); c.strokeStyle = css(mix(ink,[200,215,240],.35)); c.lineWidth = u;
    c.stroke(); c.beginPath();
    for (let k=1;k<4;k++){ c.moveTo(px+16.5*k*u,y-10*u); c.lineTo(px+(18+16.5*k)*u,y-46*u); }
    c.moveTo(px+9*u,y-28*u); c.lineTo(px+75*u,y-28*u); c.stroke();
  }
  /* heat pump (its fan spins on the fx layer) */
  const hx = W*.022 + 262*u, body = mix(ink,[205,212,222],.34);
  c.fillStyle = css(body); c.beginPath(); c.roundRect(hx,y-52*u,70*u,50*u,4*u); c.fill();
  c.fillStyle = css(mix(ink,[0,0,0],.3)); c.beginPath(); c.arc(hx+25*u,y-27*u,19*u,0,TAU); c.fill();
  for (let k=0;k<6;k++) c.fillRect(hx+50*u,y-(44-k*7)*u,14*u,2*u);
  sceneState.fan = [hx+25*u, y-27*u, 17*u, body]; sceneState.vent = [hx+35*u, y-54*u];

  /* beehive: stacked Langstroth boxes, one lit window at night */
  const bx = W*.815; const honey = mix(ink,[236,190,96],.46);
  [[0,30],[1,30],[2,24]].forEach(([k,h]) => { c.fillStyle = css(mix(honey,ink,k*.12));
    c.fillRect(bx,y-(8+30*(k+1)-(30-h))*u,46*u,(h-2)*u); });
  c.fillStyle = css(ink); c.fillRect(bx+6*u,y-9*u,5*u,9*u); c.fillRect(bx+35*u,y-9*u,5*u,9*u);
  c.fillRect(bx+13*u,y-14*u,20*u,4*u);
  c.fillStyle = css(mix(ink,[230,235,240],.4)); c.fillRect(bx-4*u,y-97*u,54*u,5*u);
  sceneState.hive = [bx+23*u, y-12*u];
  /* cabbages, naturally */
  const gx = W*.735; c.fillStyle = css(mix(ink,[150,98,62],.32)); c.fillRect(gx,y-17*u,82*u,17*u);
  for (let k=0;k<4;k++){ const X = gx+(12+k*19.5)*u, Y = y-21*u;
    [[0,10,.42],[-3,7.5,.55],[3,6,.66]].forEach(([dx,R,m]) => { c.fillStyle = css(mix(ink,[132,204,112],m*(.62+.38*smooth((alt+6)/14))));
      c.beginPath(); c.arc(X+dx*u,Y-dx*.3*u,R*u,0,TAU); c.fill(); }); }
}

/* ── animated layer ── */
/* a cloud is painted once at half size (it's all blur) and repainted only when the light changes */
function cloudSprite(c, col, a){
  const q8 = col.map(v => v>>3<<3), key = q8+"|"+a+"|"+c.w; if (c.key === key) return c.sprite;
  const x0 = Math.min(...c.puffs.map(([dx,,s]) => dx-1.5*s))*c.w, x1 = Math.max(...c.puffs.map(([dx,,s]) => dx+1.5*s))*c.w,
    y0 = Math.min(...c.puffs.map(([,dy,s]) => dy-.5*s))*c.w, y1 = Math.max(...c.puffs.map(([,dy,s]) => dy+.5*s))*c.w;
  const m = c.sprite ?? document.createElement("canvas"); m.width = Math.max(1,Math.ceil((x1-x0)/2)); m.height = Math.max(1,Math.ceil((y1-y0)/2)); m.ox = x0; m.oy = y0;
  const k = m.getContext("2d"); k.scale(.5,.5); k.translate(-x0,-y0);
  c.puffs.forEach(([dx,dy,s]) => { const R = s*c.w, q = k.createRadialGradient(0,0,0,0,0,R); q.addColorStop(0,css(q8,a)); q.addColorStop(1,css(q8,0));
    k.save(); k.translate(dx*c.w,dy*c.w); k.scale(1.5,.5); k.fillStyle = q; k.fillRect(-R,-R,2*R,2*R); k.restore(); });
  c.key = key; return c.sprite = m;
}
let last = 0, plane = null, clock = 0;
function paintFx(now){
  const dt = Math.min(.2,(now-last)/1000); clock += dt;
  const { alt, night, hor, cloudy } = sceneState, { u } = city, code = OS.weather.live ? OS.weather.code : 0;
  f.clearRect(0,0,W,H);
  const cc = mix(mix([255,255,255],hor,.35),[20,24,48],night*.86), density = cloudy ? .5 : .24;
  clouds.forEach((c,i) => {
    if (!cloudy && i > 3) return;
    c.x += c.v*dt*(.6 + OS.weather.wind/12); if (c.x - c.w > W) c.x = -c.w;
    const m = cloudSprite(c, cc, density*.6); f.drawImage(m, c.x+m.ox, c.y+m.oy, m.width*2, m.height*2);
  });
  if (night > .3 && !cloudy) for (let i=0;i<26;i++){ const s = stars[i], a = .5+.5*Math.sin(clock*1.6+s.p*5);
    f.fillStyle = `rgba(255,255,255,${a*night})`; f.fillRect(s.x-.4,s.y-.4,s.s+.9,s.s+.9); }
  /* LaGuardia, probably */
  if (!plane && Math.random() < dt/22) plane = Math.random() < .5 ? { x:-30, v:26, y:H*(.1+Math.random()*.2) } : { x:W+30, v:-26, y:H*(.1+Math.random()*.2) };
  if (plane){
    plane.x += plane.v*dt; plane.y -= dt*1.2;
    f.fillStyle = css(mix([60,70,96],[225,230,245],night*.4),.8); f.fillRect(plane.x-6*u,plane.y,12*u,1.6*u); f.fillRect(plane.x-u,plane.y-3*u,2*u,7*u);
    if (clock%1.2 < .14){ f.fillStyle = "rgba(255,90,90,.95)"; f.beginPath(); f.arc(plane.x,plane.y+2*u,2.4*u,0,TAU); f.fill(); }
    if (plane.x < -40 || plane.x > W+40) plane = null;
  }
  /* mast beacons */
  city.layers[2].list.forEach((b,i) => { if (alt < 4 && (b.kind === "wtc" || b.kind === "empire")){
    const a = .5+.5*Math.sin(clock*2.2+i); f.fillStyle = `rgba(255,70,60,${a})`; f.beginPath();
    f.arc(b.x+b.w/2, city.horizon+30*u-b.h-(b.kind==="wtc"?0:13*u), 2*u, 0, TAU); f.fill(); } });
  /* heat pump: harder work when it's cold out */
  const [fxx,fyy,fr,col] = sceneState.fan, spin = clock*(3 + clamp((62-OS.weather.tempF)/8,0,6));
  f.strokeStyle = css(mix(col,[255,255,255],.12)); f.lineWidth = 5*u; f.lineCap = "round"; f.beginPath();
  for (let k=0;k<3;k++){ f.moveTo(fxx,fyy); f.lineTo(fxx+Math.cos(spin+k*TAU/3)*fr*.82, fyy+Math.sin(spin+k*TAU/3)*fr*.82); } f.stroke();
  const [vx,vy] = sceneState.vent;
  for (let k=0;k<5;k++){ const a = ((clock*.22+k/5)%1), R = (4+a*17)*u, q = f.createRadialGradient(vx+a*24*u,vy-a*62*u,0,vx+a*24*u,vy-a*62*u,R);
    q.addColorStop(0,`rgba(235,240,250,${.2*(1-a)})`); q.addColorStop(1,"rgba(235,240,250,0)"); f.fillStyle = q; f.fillRect(vx-60*u,vy-110*u,170*u,140*u); }
  /* hive traffic, daylight only */
  if (alt > 2 && code < 51){ const [ax,ay] = sceneState.hive; f.fillStyle = "rgba(255,196,40,.95)";
    for (let k=0;k<7;k++){ const a = clock*(1.1+k*.13)+k*2, R = (12+k*7)*u;
      f.beginPath(); f.arc(ax+Math.cos(a)*R*1.5, ay-20*u+Math.sin(a*1.7)*R*.7, 1.5*u, 0, TAU); f.fill(); } }
  /* precipitation */
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86, rain = code >= 51 && !snow;
  if (snow || OS.forceSnow){ f.fillStyle = "rgba(255,255,255,.85)";
    flakes.forEach(p => { p.y += (28+46*p.z)*dt; p.x += (Math.sin(clock+p.p)*12 + OS.weather.wind)*dt;
      if (p.y > H){ p.y = -4; p.x = Math.random()*W; } if (p.x > W) p.x = 0;
      f.beginPath(); f.arc(p.x,p.y,2.1*p.z*u,0,TAU); f.fill(); });
  } else if (rain){ f.strokeStyle = "rgba(190,212,240,.34)"; f.lineWidth = 1; f.beginPath();
    flakes.forEach(p => { p.y += (560+260*p.z)*dt; p.x += 60*dt; if (p.y > H){ p.y = -20; p.x = Math.random()*W; } if (p.x > W) p.x = 0;
      f.moveTo(p.x,p.y); f.lineTo(p.x-1.6,p.y-15*p.z); }); f.stroke(); }
  sceneState.wet = snow || rain || OS.forceSnow;
}

function paint(){ if (!live || !W) return; paintStatic(); if (reduce){ last = 0; paintFx(1); } }
function size(){
  if (!live) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), fd = OS.isPhone() ? 1 : Math.min(dpr, 1.25);
  W = innerWidth; H = innerHeight;
  cv.width = W*dpr; cv.height = H*dpr; g.setTransform(dpr,0,0,dpr,0,0);
  fx.width = W*fd; fx.height = H*fd; f.setTransform(fd,0,0,fd,0,0);
  build(); paint();
}
let raf = 0;
function loop(now){
  raf = 0; if (!live || document.hidden || reduce || OS.covered) return;   /* covered: a phone app is on top */
  if (now - last > (sceneState.wet ? 40 : OS.isPhone() ? 125 : 78)){ paintFx(now); last = now; }
  raf = requestAnimationFrame(loop);
}
const kick = () => { if (!raf && live && !document.hidden && !reduce && !OS.covered) raf = requestAnimationFrame(loop); };
OS.on("wallpaper", w => {
  live = !!w.live; cv.hidden = fx.hidden = !live;
  if (live){ size(); kick(); }
});
OS.on("covered", kick);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(size, 120); });
document.addEventListener("visibilitychange", () => { if (!document.hidden){ paint(); kick(); } });
setInterval(() => { if (scrub === null && !document.hidden) { paint(); OS.emit("scene"); } }, 60000);
OS.on("ready", loadWeather); setInterval(() => { if (!document.hidden) loadWeather(); }, 18e5);
})();
