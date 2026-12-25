const DURATION = 24;
const FPS_NOTE = 24;
window.DURATION = DURATION;

const limit = x => Math.max(0, Math.min(1, x));
const ease = x => { x = limit(x); return x * x * (3 - 2 * x); };
const smooth = (t, a, b) => ease((t - a) / (b - a));
function rng(seed){ return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296); }
function fibre(seed){
  const next = rng(seed), map = Float32Array.from({length: 65536}, () => next() - .5);
  return (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), i = x0 & 255, j = y0 & 255, k = (i + 1) & 255, l = (j + 1) & 255;
    const u = ease(x - x0), v = ease(y - y0);
    return (map[i + j * 256] * (1 - u) + map[k + j * 256] * u) * (1 - v) + (map[i + l * 256] * (1 - u) + map[k + l * 256] * u) * v;
  };
}
const makeCanvas = (w, h = w) => Object.assign(document.createElement("canvas"), {width: w, height: h});

const makeup = [
  [.48, .54, .48, .36, 1.44, 26, 1.0],
  [.53, .48, .45, .5, 1.13, 10, 1],
  [.54, .42, .52, .31, 1.12, 49, .71],
  [.47, .55, .43, .42, 1.38, 35, 1.0]
];
const delays = [0.15, 0, 0.24, 0.34];

function pigment(image, slot, size){
  const sheet = makeCanvas(size), c = sheet.getContext("2d", {willReadFrequently: true});
  const [ox, oy, rx, ry, gain, black, power] = makeup[slot];
  c.imageSmoothingQuality = "high";
  c.drawImage(image, 0, 0, size, size);
  const raw = c.getImageData(0, 0, size, size).data;
  const base = c.createImageData(size, size), edge = c.createImageData(size, size);
  const seed = 1351 + slot, noise = fibre(seed), random = rng(seed);
  const m = 224, map = new Float32Array(m * m), wet = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++){
    const x = i / m, y = j / m, a = noise(x * 4, y * 5), b = noise(x * 10 + 2 * a, y * 14 + a), d = noise(x * 30 + 4 * b, y * 35 + b);
    const ripple = noise(x * 78 + d * 4, y * 76 + d * 4);
    const k = i + j * m;
    map[k] = a * .4 + b * .23 + d * .125 + ripple * .068;
    wet[k] = Math.hypot((x - ox) / rx, (y - oy) / ry) + map[k] * .78;
  }
  const body = base.data, rim = edge.data;
  for (let i = 0; i < size * size; i++){
    const x = i % size, y = (i - x) / size, u = x / size, v = y / size;
    const k = Math.floor(u * m) + Math.floor(v * m) * m;
    const radius = wet[k] + .031 * (random() - .5), fade = ease((radius - .47) / .48);
    const dx = Math.round(map[k] * fade * size * .10), dy = Math.round(map[k] * fade * size * .18);
    const p = 4 * (Math.max(0, Math.min(x + dx, size - 1)) + size * Math.max(0, Math.min(y + dy, size - 1)));
    const light = raw[p] * .29 + raw[p + 1] * .59 + raw[p + 2] * .12;
    const tone = (light - black) * gain;
    const grit = (random() + random() - 1) * (19 + Math.max(0, tone) * .36);
    const cut = ease(Math.min(x, y, size - x, size - y) / (.096 * size));
    const pool = ease((1.04 - radius) / .53) * .85 + ease((.94 - radius) / .055) * .15;
    const paint = Math.max(0, tone + grit) * power;
    const trace = Math.max(0, 1 - Math.abs(radius - .915) * 46) + .53 * Math.max(0, 1 - Math.abs(radius - 1.075) * 74);
    const j = i * 4;
    for (let channel = 0; channel < 3; channel++) body[j + channel] = paint + (raw[p + channel] - light) * power;
    body[j + 3] = 255 * pool * cut;
    for (let channel = 0; channel < 3; channel++) rim[j + channel] = Math.max(0, body[j + channel] + 27 + grit) + trace * 65;
    rim[j + 3] = 255 * cut * ease((1.22 - radius) / .28) * fade * (.55 + trace * .28);
  }
  c.putImageData(base, 0, 0);
  const stain = makeCanvas(size);
  stain.getContext("2d").putImageData(edge, 0, 0);
  return {sheet, stain, wet, m, size};
}

function washPrint(image, peaks){
  const n = 420, noise = fibre(17), random = rng(75041);
  const wet = new Float32Array(n * n);
  const w = 1220, src = makeCanvas(w), ctx = src.getContext("2d", {willReadFrequently: true});
  const drawRandom = rng(7822);
  if (image){
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, w, w);
  } else {
    ctx.fillStyle = "#060606";
    ctx.fillRect(0, 0, w, w);
  }
  const ref = ctx.getImageData(0, 0, w, w).data, output = ctx.createImageData(w, w), dst = output.data;
  const bins = new Uint32Array(256);
  for (let i = 0; i < ref.length; i += 32) bins[Math.round(.299 * ref[i] + .587 * ref[i + 1] + .114 * ref[i + 2])]++;
  let count = 0, white = 0;
  while (count < w * w * .116 && white < 255) count += bins[white++];
  const contrast = image ? Math.min(1.52, 222 / Math.max(white - 12, 1)) : 1;
  const bleed = new Float32Array(n * n), displace = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++){
    const x = (i % n) / n - .5, y = Math.floor(i / n) / n - .5;
    const a = noise(x * 5 + 30, y * 5 + 100), b = noise(x * 10 + a * 2, y * 11 + a * 2), c = noise(x * 24 + b, y * 28 + a);
    const d = noise(x * 60 + b * 3, y * 60 + c * 3), e = noise(x * 118 + d * 3, y * 144 + c * 6);
    const edges = a * .13 + b * .105 + c * .068 + d * .039 + e * .027 + (random() - .5) * .015;
    const radius = Math.sqrt(x * x * 1.1 + y * y * .95);
    const sound = (peaks[Math.floor((.5 + x) * peaks.length)] || 0) / 100;
    const ink = .376 - radius + edges - .092 * x + .031 * sound;
    bleed[i] = ease((ink + .01) / .128) + .24 * ease((ink + .093) / .08) + .12 * ease((ink + .13) / .033);
    displace[i] = edges * ease((.24 - ink) / .18);
    wet[i] = Math.hypot(x + .055, y + .045) * 1.65 + edges * 1.32 + .085 * Math.sin(12 * x + 9 * y) * c - .05 * sound;
  }
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++){
    const x = i / w, y = j / w;
    const map = Math.floor(y * n) * n + Math.floor(x * n);
    const v = displace[map], far = Math.max(Math.abs(x - .5), Math.abs(y - .5));
    const xx = (.5 + (x - .5) * 1.21 + v * .52), yy = (.5 + (y - .5) * 1.21 + v * .23);
    const u = Math.floor((w - 1) * (1 - Math.abs(1 - Math.abs(xx)))), t = Math.floor((w - 1) * (1 - Math.abs(1 - Math.abs(yy))));
    const p = 4 * (u + w * t), q = 4 * (j * w + i);
    const tone = ref[p] * .299 + ref[p + 1] * .587 + ref[p + 2] * .114;
    const fog = bleed[map];
    const density = Math.min(1, fog) * ease((.498 - far) / .116);
    const edge = Math.max(0, 1 - Math.abs(fog - .322) * 31) * .20;
    const grain = (drawRandom() + drawRandom() - 1) * (22 + tone * .27);
    const l = 7 + (Math.max(0, (tone - 12) * contrast) + grain) * density + edge * (tone * .56 + 16) * density;
    for (let channel = 0; channel < 3; channel++) dst[q + channel] = l + (ref[p + channel] - tone) * density;
    dst[q + 3] = 255;
  }
  ctx.putImageData(output, 0, 0);
  return {src, wet, n, w};
}

function waveformPage(title, peaks){
  const page = makeCanvas(720), ctx = page.getContext("2d");
  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, 720, 720);
  const random = rng(title.length * 97 + 11);
  for (let i = 0; i < 720; i++){
    const v = peaks[Math.floor(i / 720 * peaks.length)] || 0;
    ctx.fillStyle = "rgba(236,236,236," + (.16 + random() * .7) + ")";
    const h = 720 * v * .0034;
    ctx.fillRect(i, 360 - h, 1, h * 2);
  }
  return page;
}

function loadImage(src){
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const state = {prints: [], wash: null, data: null};

function drawPrint(print, amount){
  const {sheet, stain, wet, m, size} = print.pigment;
  const proof = print.proof, ctx = proof.getContext("2d");
  const mask = print.mask, overlay = mask.getContext("2d"), alpha = print.alpha;
  const t = limit(amount);
  if (t <= 0){
    ctx.clearRect(0, 0, size, size);
    print.el.classList.remove("ready");
    return;
  }
  if (t >= 1){
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(sheet, 0, 0);
    print.el.classList.add("ready");
    print.stainEl.style.opacity = "";
    return;
  }
  const r = (1 - Math.pow(1 - t, 2.7)) * 1.72 - .12;
  for (let n = 0; n < wet.length; n++) alpha.data[n * 4 + 3] = 255 * ease((r - wet[n]) / .38);
  overlay.putImageData(alpha, 0, 0);
  ctx.globalCompositeOperation = "copy";
  ctx.drawImage(sheet, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, size, size);
  print.el.classList.remove("ready");
  print.stainEl.style.opacity = String(.2 + .26 * t);
}

function drawWash(amount, breath){
  const wash = state.wash;
  const canvas = wash.canvas, ctx = canvas.getContext("2d");
  const t = limit(amount);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (t <= 0) return;
  const scale = 1 + breath * .028;
  ctx.save();
  ctx.translate(canvas.width * .5, canvas.height * .5);
  ctx.scale(scale, scale);
  ctx.translate(-canvas.width * .5, -canvas.height * .5);
  if (t >= 1){
    ctx.drawImage(wash.src, 0, 0, canvas.width, canvas.height);
  } else {
    const radius = (1 - Math.pow(1 - t, 2.32)) * 1.33 - .09;
    const pixels = wash.alpha;
    for (let k = 0; k < wash.wet.length; k++){
      const d = (radius - wash.wet[k]) / .31;
      pixels.data[k * 4 + 3] = Math.min(255, 216 * ease(d) + 39 * ease(3 * d + 1.1));
    }
    wash.overlay.putImageData(pixels, 0, 0);
    ctx.drawImage(wash.src, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(wash.mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}

function sectionAt(t){
  const el = document.getElementById("section");
  const next = t < 12.95 ? "archive" : "music";
  if (t < 0.55){ el.textContent = ""; return; }
  const start = next === "archive" ? 0.55 : 12.95;
  const local = t - start;
  if (local > .42){ el.textContent = next; return; }
  const glyphs = "0123456789abcdefghijklmnopqrstuvwxyz._";
  const random = rng(73 + next.charCodeAt(0) + Math.floor(local * 40));
  const frame = Math.min(7, Math.floor(local / .06) + 1);
  const fixed = Math.ceil(next.length * frame / 7);
  el.textContent = next.slice(0, fixed) + Array.from(next.slice(fixed), () => glyphs[Math.floor(random() * glyphs.length)]).join("");
}

window.seek = function seek(time){
  const t = Math.max(0, Math.min(DURATION, time));
  const leave = smooth(t, 10.15, 11.5);
  const recede = smooth(t, 12.15, 13.45);
  const travel = smooth(t, 10.55, 12.55);
  const handoff = smooth(t, 12.7, 13.65);
  const listenIn = smooth(t, 13.05, 14.2);
  const playing = t >= 14.3;
  document.body.classList.toggle("playing", playing && listenIn > .6);

  const mural = document.getElementById("mural");
  mural.style.opacity = "1";
  mural.style.transform = "none";
  document.getElementById("anchors").style.opacity = String(1 - leave);
  document.querySelector("footer").style.opacity = String(smooth(t, 3.5, 4.6) * (1 - leave));
  document.querySelector("nav").style.opacity = String((1 - leave) * smooth(t, 1.1, 1.8));
  document.getElementById("listen").style.opacity = String(listenIn);
  document.getElementById("wash").style.opacity = String(handoff);
  document.getElementById("shade").style.opacity = String(1 - handoff * .35);

  const driftX = Math.sin(t * .35) * .18;
  const driftY = Math.cos(t * .27) * .14;
  state.prints.forEach((print, i) => {
    const start = 1.15 + delays[i];
    const amount = smooth(t, start, start + 1.58);
    drawPrint(print, amount);
    const offset = [-17, 12, -9, 19][i];
    print.el.style.setProperty("--mx", (driftX * offset) + "px");
    print.el.style.setProperty("--my", (driftY * offset) + "px");
    const focus = i === 0 ? smooth(t, 8.05, 8.7) * (1 - leave) : 0;
    print.el.classList.toggle("lit", focus > .55 || (i === 0 && travel > .2));
    if (i === 0){
      const phone = document.body.classList.contains("phone");
      const from = phone ? {x: 18, y: 58, s: 104} : {x: 16, y: 56, s: 55};
      const to = phone ? {x: 44, y: 32, s: 112} : {x: 24, y: 50, s: 64};
      print.el.style.setProperty("--px", (from.x + (to.x - from.x) * travel) + "%");
      print.el.style.setProperty("--py", (from.y + (to.y - from.y) * travel) + "%");
      print.el.style.setProperty("--size", (from.s + (to.s - from.s) * travel) + "vw");
      print.el.style.setProperty("--po", String(1 - handoff));
    } else {
      print.el.style.setProperty("--po", String((1 - recede) * (1 - focus * .18)));
    }
    const point = print.point;
    const arrive = smooth(t, 3.15 + i * .16, 3.85 + i * .16);
    point.style.opacity = String(arrive * (1 - leave));
    point.classList.toggle("on", focus > .55);
  });

  document.querySelectorAll(".month svg").forEach((svg, i) => {
    const grow = smooth(t, 3.7 + i * .05, 4.45 + i * .05);
    svg.style.transform = `scaleY(${0.06 + .94 * grow})`;
    svg.style.opacity = String(.15 + .85 * grow);
  });

  const washAmount = smooth(t, 12.05, 13.35);
  const breath = playing ? (Math.sin((t - 14.3) * 1.7) * .5 + .5) : 0;
  drawWash(washAmount, breath * listenIn);

  const progress = playing ? limit((t - 14.3) / 7.1) * .34 : 0;
  const bars = document.querySelectorAll("#wave i");
  bars.forEach((bar, i) => bar.classList.toggle("played", i / bars.length < progress));
  const seconds = Math.floor(progress * (state.data.listen.duration || 190));
  document.getElementById("clock").textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  sectionAt(t);
  document.getElementById("stage").dataset.time = t.toFixed(3);
};

async function boot(){
  if (new URLSearchParams(location.search).get("cut") === "phone") document.body.classList.add("phone");
  const data = await fetch("data.json").then(r => r.json());
  state.data = data;
  document.getElementById("measure").textContent = data.songs.toLocaleString("en-US") + " songs  /  " + data.recordings.toLocaleString("en-US") + " recordings";
  const months = document.getElementById("months");
  const max = Math.max(1, ...data.months.flatMap(m => m.days));
  months.innerHTML = data.months.map(month => {
    const bars = month.days.map((n, i) => `<path stroke-opacity="${n ? 1 : .34}" d="M${2 + i * 4} 43v-${n ? 6 + 34 * Math.sqrt(n / max) : 2}"/>`).join("");
    return `<div class="month"><svg viewBox="0 0 124 44" preserveAspectRatio="none" stroke="currentColor" stroke-width="1.5">${bars}</svg><span>${month.label}</span></div>`;
  }).join("");

  const grain = makeCanvas(220), g = grain.getContext("2d"), frame = g.createImageData(220, 220), next = rng(23);
  for (let i = 0; i < frame.data.length; i += 4){
    frame.data[i] = frame.data[i + 1] = frame.data[i + 2] = next() * 255;
    frame.data[i + 3] = 255;
  }
  g.putImageData(frame, 0, 0);
  document.getElementById("grain").style.backgroundImage = "url(" + grain.toDataURL() + ")";

  const size = innerWidth > 850 ? 880 : 610;
  const anchors = document.getElementById("anchors");
  const mural = document.getElementById("mural");
  for (let i = 0; i < data.prints.length; i++){
    const item = data.prints[i];
    const image = item.cover ? await loadImage(item.cover) : waveformPage(item.title, item.peaks);
    const made = pigment(image, i, size);
    const el = document.createElement("div");
    el.className = "print print" + i;
    const stain = made.stain; stain.className = "stain";
    const proof = makeCanvas(size);
    el.append(stain, proof);
    mural.append(el);
    const point = document.createElement("div");
    point.className = "point point" + i;
    point.innerHTML = `<i>+</i><span>${item.title}<small>${item.versions} versions</small></span>`;
    anchors.append(point);
    state.prints.push({
      el, point, pigment: made, proof, stainEl: stain,
      mask: makeCanvas(made.m), alpha: null
    });
    const last = state.prints[state.prints.length - 1];
    last.alpha = last.mask.getContext("2d").createImageData(made.m, made.m);
  }

  const cover = await loadImage(data.listen.cover);
  const printed = washPrint(cover, data.listen.peaks);
  const canvas = makeCanvas(printed.w);
  canvas.width = printed.w;
  canvas.height = printed.w;
  const washBox = document.getElementById("wash");
  washBox.append(canvas);
  const phone = document.body.classList.contains("phone") || innerWidth < 700;
  canvas.style.width = phone ? "140vw" : "min(84vw, 115vh)";
  canvas.style.height = canvas.style.width;
  canvas.style.left = phone ? "-28vw" : "-8vw";
  canvas.style.top = phone ? "4vh" : "50%";
  canvas.style.transform = phone ? "none" : "translateY(-50%)";
  const mask = makeCanvas(printed.n);
  state.wash = {
    src: printed.src, wet: printed.wet, canvas,
    mask, overlay: mask.getContext("2d"),
    alpha: mask.getContext("2d").createImageData(printed.n, printed.n)
  };

  const wave = document.getElementById("wave");
  const peaks = data.listen.peaks;
  const bars = innerWidth < 700 || document.body.classList.contains("phone") ? peaks.filter((_, i) => i % 4 === 0) : peaks.filter((_, i) => i % 2 === 0);
  wave.innerHTML = bars.map(v => `<i style="height:${Math.max(10, v)}%"></i>`).join("");
  document.getElementById("listenTitle").textContent = data.listen.title;
  document.getElementById("listenVersion").textContent = data.listen.version;
  document.getElementById("listenDate").textContent = data.listen.date;

  await document.fonts.ready;
  window.seek(0);
  window.ready = true;
}
boot().catch(err => { window.filmError = String(err); console.error(err); });
