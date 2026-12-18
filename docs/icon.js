// ScriptPlate icon: braces on fire. node docs/icon.js docs/icon.png [size]
// Tongues of flame grow out of the line of the braces and follow a turbulent
// wind upwards. Everything is one heat field, so fire and braces melt together.
const fs = require("fs"), zlib = require("zlib");
const [out, size = "1024"] = process.argv.slice(2), N = 1024;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const grid = Array.from({ length: 65536 }, rnd);
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = (t) => t * t * (3 - 2 * t);
  const at = (a, b) => grid[((b & 255) << 8) + (a & 255)], u = s(f), v = s(g);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
};
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 5) * 0.15;

// ----- Left brace as points, the right one is mirrored -----
const bez = (a, b, c, d, t) => { const m = 1 - t; return [0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); };
const Y = 44;                    // a little lower: the flames need room above
const curves = [
  [[326, 236], [258, 236], [236, 266], [236, 328]], [[236, 328], [236, 362], [236, 396], [236, 430]],
  [[236, 430], [236, 474], [212, 500], [168, 512]], [[168, 512], [212, 524], [236, 550], [236, 594]],
  [[236, 594], [236, 628], [236, 662], [236, 696]], [[236, 696], [236, 758], [258, 788], [326, 788]]];
const line = [];
for (const c of curves) for (let i = 0; i < 60; i++) { const [x, y] = bez(...c, i / 60); line.push([x, y + Y]); }
line.push([326, 788 + Y]);

const heat = new Float32Array(N * N);
function stamp(x, y, r, h) {
  for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(N - 1, y + r); j++) for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(N - 1, x + r); i++) {
    const q = 1 - ((i - x) ** 2 + (j - y) ** 2) / (r * r);
    if (q <= 0) continue;
    const v = h * Math.sqrt(q), k = j * N + i, o = heat[k];
    const d = Math.max(0.1 - Math.abs(o - v), 0) / 0.1;   // smooth maximum
    heat[k] = Math.max(o, v) + (o > 0.02 ? d * d * 0.004 : 0);
  }
}
function tongue(x, y, r, length, push, h0) {
  let s = 0, vx = push;
  while (s < length) {
    const t = s / length, w = (fbm(x / 80 + 3, y / 105 + 7) - 0.5) * 4.4;
    vx = vx * 0.95 + w * 0.1;
    stamp(x, y, Math.max(r * (1 - t) ** 0.85 * (1 + 0.3 * Math.sin(t * 5)), 1.5), h0 * (1 - 0.5 * t - 0.3 * t ** 6));
    const l = Math.hypot(vx, 1.15);
    x += (vx / l) * 2; y -= (1.15 / l) * 2; s += 2;
  }
}
for (const side of [0, 1]) {
  const X = (x) => (side ? N - x : x), sign = side ? -1 : 1;
  for (let i = 0; i < line.length; i += 5) {
    const [x, y] = line[i], top = y < 330 + Y, n = rnd();
    const out = (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 1.1);
    const long = (top ? 70 : 60) + n * n * (top ? 200 : 170);
    tongue(X(x) + out * 12, y + 5, Math.min(8 + long / 12, 22), long + 14, out, 0.82);
  }
  // Big tongues at the places where the line turns
  for (const [x, y, r, l, p] of [[322, 280, 27, 215, -0.2], [272, 290, 30, 235, 0.35], [240, 340, 26, 190, -1.1], [174, 556, 24, 190, -0.5], [232, 610, 20, 150, 1.5], [312, 832, 22, 170, -0.2], [268, 826, 22, 150, 0.8], [238, 730, 20, 140, -1.4]])
    tongue(X(x), y, r, l, p * sign, 0.86);
  line.forEach(([x, y], i) => {
    const end = Math.min(1, 0.55 + Math.min(i, line.length - 1 - i) / 55);   // the ends get thinner
    stamp(X(x), y, (27 + fbm(x / 40 + side * 50, y / 34) * 15) * end, 1.12);
  });
  // Sparks
  for (let i = 0; i < 17; i++) stamp(X(200 + rnd() * 250), 110 + rnd() * 640, 1.6 + rnd() * 3.4, 0.5 + rnd() * 0.4);
}

// Embers in the middle
for (const [x, y, r, l, p] of [[512, 628, 60, 235, 0], [482, 640, 36, 150, -0.35], [542, 640, 36, 165, 0.45]]) tongue(x, y, r, l, p, 0.84);
for (let i = 0; i <= 40; i++) stamp(512, 640 - i, 48 - i * 0.75, 1.1);

// ----- Colors -----
const stops = [[0, [17, 17, 17]], [0.1, [70, 10, 8]], [0.2, [190, 26, 16]], [0.38, [255, 59, 32]], [0.58, [255, 122, 10]], [0.78, [255, 178, 16]], [0.94, [255, 222, 60]], [1.12, [255, 250, 215]]];
const color = (v) => {
  let i = 1; while (i < stops.length - 1 && v > stops[i][0]) i++;
  const [a, p] = stops[i - 1], [b, q] = stops[i], t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return p.map((c, k) => c + (q[k] - c) * t);
};
// Glow: the heat, blurred three times with a box
let glow = Float32Array.from(heat);
for (const r of [34, 34, 34]) for (const [a, b] of [[1, N], [N, 1]]) {
  const next = new Float32Array(N * N);
  for (let j = 0; j < N; j++) { let s = 0; for (let i = -r; i < N; i++) { if (i + r < N) s += glow[j * b + (i + r) * a]; if (i - r - 1 >= 0) s -= glow[j * b + (i - r - 1) * a]; if (i >= 0) next[j * b + i * a] = s / (2 * r + 1); } }
  glow = next;
}
const R = 230, M = Number(size), f = N / M, px = Buffer.alloc(M * (M * 4 + 1));
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const sum = [0, 0, 0, 0], K = Math.max(1, Math.round(f));
  for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) {
    const x = Math.min(N - 1, Math.floor(i * f + a)), y = Math.min(N - 1, Math.floor(j * f + b)), k = y * N + x;
    const flicker = heat[k] > 0.05 ? (fbm(x / 26, y / 60) - 0.5) * 0.3 * Math.min(heat[k], 1) : 0;
    const c = color(heat[k] + flicker), g = glow[k];
    const dx = Math.max(R - x, x - (N - R), 0), dy = Math.max(R - y, y - (N - R), 0), alpha = Math.min(Math.max(R - Math.hypot(dx, dy) + 0.5, 0), 1);
    [c[0] + g * 120, c[1] + g * 30, c[2] + g * 4].forEach((v, n) => { sum[n] += Math.min(v, 255) * alpha; });
    sum[3] += alpha;
  }
  const o = j * (M * 4 + 1) + 1 + i * 4;
  for (let n = 0; n < 3; n++) px[o + n] = sum[3] ? sum[n] / sum[3] : 0;
  px[o + 3] = (sum[3] / (K * K)) * 255;
}
const crc = (b) => { let c = -1; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(data.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const head = Buffer.alloc(13); head.writeUInt32BE(M, 0); head.writeUInt32BE(M, 4); head.set([8, 6, 0, 0, 0], 8);
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(px, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
