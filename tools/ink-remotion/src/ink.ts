const limit = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  x = limit(x);
  return x * x * (3 - 2 * x);
};

function rng(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

function fibre(seed: number) {
  const next = rng(seed);
  const map = Float32Array.from({length: 65536}, () => next() - 0.5);
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const i = x0 & 255;
    const j = y0 & 255;
    const k = (i + 1) & 255;
    const l = (j + 1) & 255;
    const u = ease(x - x0);
    const v = ease(y - y0);
    return (map[i + j * 256] * (1 - u) + map[k + j * 256] * u) * (1 - v)
      + (map[i + l * 256] * (1 - u) + map[k + l * 256] * u) * v;
  };
}

const makeCanvas = (w: number, h = w) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
};

const makeup = [
  [0.48, 0.54, 0.48, 0.36, 1.44, 26, 1.0],
  [0.53, 0.48, 0.45, 0.5, 1.13, 10, 1],
  [0.54, 0.42, 0.52, 0.31, 1.12, 49, 0.71],
  [0.47, 0.55, 0.43, 0.42, 1.38, 35, 1.0],
] as const;

export type PrintPigment = {
  sheet: HTMLCanvasElement;
  stain: HTMLCanvasElement;
  wet: Float32Array;
  m: number;
  size: number;
};

export function waveformPage(peaks: number[]) {
  const page = makeCanvas(720);
  const ctx = page.getContext("2d")!;
  ctx.fillStyle = "#101010";
  ctx.fillRect(0, 0, 720, 720);
  const random = rng(peaks.length * 97 + 11);
  for (let i = 0; i < 720; i++) {
    const v = peaks[Math.floor((i / 720) * peaks.length)] || 0;
    ctx.fillStyle = `rgba(236,236,236,${0.16 + random() * 0.7})`;
    const h = 720 * v * 0.0034;
    ctx.fillRect(i, 360 - h, 1, h * 2);
  }
  return page;
}

export function pigment(image: CanvasImageSource, slot: number, size = 880): PrintPigment {
  const sheet = makeCanvas(size);
  const c = sheet.getContext("2d", {willReadFrequently: true})!;
  const [ox, oy, rx, ry, gain, black, power] = makeup[slot];
  c.imageSmoothingQuality = "high";
  c.drawImage(image, 0, 0, size, size);
  const raw = c.getImageData(0, 0, size, size).data;
  const base = c.createImageData(size, size);
  const edge = c.createImageData(size, size);
  const seed = 1351 + slot;
  const noise = fibre(seed);
  const random = rng(seed);
  const m = 224;
  const map = new Float32Array(m * m);
  const wet = new Float32Array(m * m);
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      const x = i / m;
      const y = j / m;
      const a = noise(x * 4, y * 5);
      const b = noise(x * 10 + 2 * a, y * 14 + a);
      const d = noise(x * 30 + 4 * b, y * 35 + b);
      const ripple = noise(x * 78 + d * 4, y * 76 + d * 4);
      const k = i + j * m;
      map[k] = a * 0.4 + b * 0.23 + d * 0.125 + ripple * 0.068;
      wet[k] = Math.hypot((x - ox) / rx, (y - oy) / ry) + map[k] * 0.78;
    }
  }
  const body = base.data;
  const rim = edge.data;
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = (i - x) / size;
    const u = x / size;
    const v = y / size;
    const k = Math.floor(u * m) + Math.floor(v * m) * m;
    const radius = wet[k] + 0.031 * (random() - 0.5);
    const fade = ease((radius - 0.47) / 0.48);
    const dx = Math.round(map[k] * fade * size * 0.1);
    const dy = Math.round(map[k] * fade * size * 0.18);
    const p = 4 * (Math.max(0, Math.min(x + dx, size - 1)) + size * Math.max(0, Math.min(y + dy, size - 1)));
    const light = raw[p] * 0.29 + raw[p + 1] * 0.59 + raw[p + 2] * 0.12;
    const tone = (light - black) * gain;
    const grit = (random() + random() - 1) * (19 + Math.max(0, tone) * 0.36);
    const cut = ease(Math.min(x, y, size - x, size - y) / (0.096 * size));
    const pool = ease((1.04 - radius) / 0.53) * 0.85 + ease((0.94 - radius) / 0.055) * 0.15;
    const paint = Math.max(0, tone + grit) * power;
    const trace = Math.max(0, 1 - Math.abs(radius - 0.915) * 46) + 0.53 * Math.max(0, 1 - Math.abs(radius - 1.075) * 74);
    const j = i * 4;
    for (let channel = 0; channel < 3; channel++) body[j + channel] = paint + (raw[p + channel] - light) * power;
    body[j + 3] = 255 * pool * cut;
    for (let channel = 0; channel < 3; channel++) rim[j + channel] = Math.max(0, body[j + channel] + 27 + grit) + trace * 65;
    rim[j + 3] = 255 * cut * ease((1.22 - radius) / 0.28) * fade * (0.55 + trace * 0.28);
  }
  c.putImageData(base, 0, 0);
  const stain = makeCanvas(size);
  stain.getContext("2d")!.putImageData(edge, 0, 0);
  return {sheet, stain, wet, m, size};
}

export function drawDevelop(
  canvas: HTMLCanvasElement,
  print: PrintPigment,
  amount: number,
) {
  const ctx = canvas.getContext("2d")!;
  const t = limit(amount);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (t <= 0) return;
  if (t >= 1) {
    ctx.drawImage(print.sheet, 0, 0, canvas.width, canvas.height);
    return;
  }
  const mask = makeCanvas(print.m);
  const overlay = mask.getContext("2d")!;
  const alpha = overlay.createImageData(print.m, print.m);
  const radius = (1 - Math.pow(1 - t, 2.7)) * 1.72 - 0.12;
  for (let n = 0; n < print.wet.length; n++) {
    alpha.data[n * 4 + 3] = 255 * ease((radius - print.wet[n]) / 0.38);
  }
  overlay.putImageData(alpha, 0, 0);
  ctx.drawImage(print.sheet, 0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
}

export type WashPrint = {
  src: HTMLCanvasElement;
  wet: Float32Array;
  n: number;
  w: number;
};

export function listeningPrint(image: CanvasImageSource | null, peaks: number[]): WashPrint {
  const n = 420;
  const noise = fibre(17);
  const random = rng(75041);
  const wet = new Float32Array(n * n);
  const w = 1220;
  const src = makeCanvas(w);
  const ctx = src.getContext("2d", {willReadFrequently: true})!;
  const drawRandom = rng(7822);
  if (image) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, w, w);
  } else {
    ctx.fillStyle = "#060606";
    ctx.fillRect(0, 0, w, w);
  }
  const ref = ctx.getImageData(0, 0, w, w).data;
  const output = ctx.createImageData(w, w);
  const dst = output.data;
  const bins = new Uint32Array(256);
  for (let i = 0; i < ref.length; i += 32) bins[Math.round(0.299 * ref[i] + 0.587 * ref[i + 1] + 0.114 * ref[i + 2])]++;
  let count = 0;
  let white = 0;
  while (count < w * w * 0.116 && white < 255) count += bins[white++];
  const contrast = image ? Math.min(1.52, 222 / Math.max(white - 12, 1)) : 1;
  const bleed = new Float32Array(n * n);
  const displace = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) / n - 0.5;
    const y = Math.floor(i / n) / n - 0.5;
    const a = noise(x * 5 + 30, y * 5 + 100);
    const b = noise(x * 10 + a * 2, y * 11 + a * 2);
    const c = noise(x * 24 + b, y * 28 + a);
    const d = noise(x * 60 + b * 3, y * 60 + c * 3);
    const e = noise(x * 118 + d * 3, y * 144 + c * 6);
    const edges = a * 0.13 + b * 0.105 + c * 0.068 + d * 0.039 + e * 0.027 + (random() - 0.5) * 0.015;
    const radius = Math.sqrt(x * x * 1.1 + y * y * 0.95);
    const sound = (peaks[Math.floor((0.5 + x) * peaks.length)] || 0) / 100;
    const ink = 0.376 - radius + edges - 0.092 * x + 0.031 * sound;
    bleed[i] = ease((ink + 0.01) / 0.128) + 0.24 * ease((ink + 0.093) / 0.08) + 0.12 * ease((ink + 0.13) / 0.033);
    displace[i] = edges * ease((0.24 - ink) / 0.18);
    wet[i] = Math.hypot(x + 0.055, y + 0.045) * 1.65 + edges * 1.32 + 0.085 * Math.sin(12 * x + 9 * y) * c - 0.05 * sound;
  }
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) {
      const x = i / w;
      const y = j / w;
      const map = Math.floor(y * n) * n + Math.floor(x * n);
      const v = displace[map];
      const far = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
      const xx = 0.5 + (x - 0.5) * 1.21 + v * 0.52;
      const yy = 0.5 + (y - 0.5) * 1.21 + v * 0.23;
      const u = Math.floor((w - 1) * (1 - Math.abs(1 - Math.abs(xx))));
      const t = Math.floor((w - 1) * (1 - Math.abs(1 - Math.abs(yy))));
      const p = 4 * (u + w * t);
      const q = 4 * (j * w + i);
      const tone = ref[p] * 0.299 + ref[p + 1] * 0.587 + ref[p + 2] * 0.114;
      const fog = bleed[map];
      const density = Math.min(1, fog) * ease((0.498 - far) / 0.116);
      const edge = Math.max(0, 1 - Math.abs(fog - 0.322) * 31) * 0.2;
      const grain = (drawRandom() + drawRandom() - 1) * (22 + tone * 0.27);
      const l = 7 + (Math.max(0, (tone - 12) * contrast) + grain) * density + edge * (tone * 0.56 + 16) * density;
      for (let channel = 0; channel < 3; channel++) dst[q + channel] = l + (ref[p + channel] - tone) * density;
      dst[q + 3] = 255;
    }
  }
  ctx.putImageData(output, 0, 0);
  return {src, wet, n, w};
}

export function drawWash(canvas: HTMLCanvasElement, wash: WashPrint, amount: number, breath: number) {
  const ctx = canvas.getContext("2d")!;
  const t = limit(amount);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (t <= 0) return;
  const scale = 1 + breath * 0.028;
  ctx.save();
  ctx.translate(canvas.width * 0.5, canvas.height * 0.5);
  ctx.scale(scale, scale);
  ctx.translate(-canvas.width * 0.5, -canvas.height * 0.5);
  if (t >= 1) {
    ctx.drawImage(wash.src, 0, 0, canvas.width, canvas.height);
  } else {
    const radius = (1 - Math.pow(1 - t, 2.32)) * 1.33 - 0.09;
    const mask = makeCanvas(wash.n);
    const overlay = mask.getContext("2d")!;
    const pixels = overlay.createImageData(wash.n, wash.n);
    for (let k = 0; k < wash.wet.length; k++) {
      const d = (radius - wash.wet[k]) / 0.31;
      pixels.data[k * 4 + 3] = Math.min(255, 216 * ease(d) + 39 * ease(3 * d + 1.1));
    }
    overlay.putImageData(pixels, 0, 0);
    ctx.drawImage(wash.src, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
