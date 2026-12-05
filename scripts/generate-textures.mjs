#!/usr/bin/env node
/**
 * Retina Ultra-HD Stylized 2D Texture & Sprite Baker (Zero External Dependencies).
 *
 * Generates crisp 256x256 entity sprites, 512x512 Boss Medallions & R-Skill Domain Mandalas,
 * evolved Mythic weapon skins, and interactive battlefield mechanism sprites across all 3 games.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// ---- CRC32 + 32-bit RGBA PNG Encoder ----
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tBuf, data])), 0);
  return Buffer.concat([len, tBuf, data, crcBuf]);
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- Math / SDF / Color Helpers ----
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
function hexRgb(hex) {
  const c = parseInt(hex.replace('#', ''), 16);
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return mix(
    mix(hash2(ix, iy), hash2(ix + 1, iy), ux),
    mix(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux),
    uy
  );
}
function fbm(x, y) {
  return noise2(x, y) * 0.55 + noise2(x * 2.1, y * 2.1) * 0.3 + noise2(x * 4.3, y * 4.3) * 0.15;
}
function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function sdHexagon(px, py, r) {
  const kx = -0.866025404, ky = 0.5, kz = 0.577350269;
  let x = Math.abs(px), y = Math.abs(py);
  const d = 2 * Math.min(kx * x + ky * y, 0);
  x -= d * kx;
  y -= d * ky;
  x -= clamp(x, -kz * r, kz * r);
  y -= r;
  return Math.hypot(x, y) * Math.sign(y);
}
function sdEquilateralTri(px, py, r) {
  const k = Math.sqrt(3);
  let x = Math.abs(px) - r;
  let y = py + r / k;
  if (x + k * y > 0) {
    const nx = (x - k * y) / 2;
    const ny = (-k * x - y) / 2;
    x = nx; y = ny;
  }
  x -= clamp(x, -2 * r, 0);
  return -Math.hypot(x, y) * Math.sign(y);
}
function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / Math.max(1e-6, bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}
function sdStar5(px, py, r, rf = 0.48) {
  const a = Math.atan2(py, px) + Math.PI * 0.5;
  const seg = (Math.PI * 2) / 5;
  const ma = ((a % seg) + seg) % seg;
  const fa = Math.abs(ma - seg * 0.5);
  return Math.hypot(px, py) - mix(r * rf, r, smoothstep(0, 1, fa / (seg * 0.5)));
}
function blendOver(dst, src) {
  const sa = clamp(src[3], 0, 1);
  const da = clamp(dst[3], 0, 1);
  const oa = sa + da * (1 - sa);
  if (oa <= 1e-5) return [0, 0, 0, 0];
  return [
    (src[0] * sa + dst[0] * da * (1 - sa)) / oa,
    (src[1] * sa + dst[1] * da * (1 - sa)) / oa,
    (src[2] * sa + dst[2] * da * (1 - sa)) / oa,
    oa,
  ];
}
function renderSprite(outPath, w, h, pixelFn) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w) * 2 - 1;
      const [r, g, b, a] = pixelFn(u, v, x, y, w, h);
      const i = (y * w + x) * 4;
      buf[i] = clamp(Math.round(r), 0, 255);
      buf[i + 1] = clamp(Math.round(g), 0, 255);
      buf[i + 2] = clamp(Math.round(b), 0, 255);
      buf[i + 3] = clamp(Math.round(clamp(a, 0, 1) * 255), 0, 255);
    }
  }
  fs.writeFileSync(outPath, encodePng(w, h, buf));
}

function bakeGlow(outPath, tintHex = '#FFFFFF') {
  const [tr, tg, tb] = hexRgb(tintHex);
  renderSprite(outPath, 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    if (r >= 1) return [0, 0, 0, 0];
    const core = Math.exp(-r * r * 6.5);
    const halo = Math.exp(-r * r * 2.4) * 0.45 * (1 - smoothstep(0.7, 1.0, r));
    return [mix(tr, 255, core * 0.5), mix(tg, 255, core * 0.5), mix(tb, 255, core * 0.5), clamp(core + halo, 0, 1)];
  });
}

function bakeDomainMandala(outPath, colAHex, colBHex, petals) {
  const cA = hexRgb(colAHex), cB = hexRgb(colBHex);
  renderSprite(outPath, 512, 512, (u, v) => {
    const r = Math.hypot(u, v);
    if (r >= 1) return [0, 0, 0, 0];
    const ang = Math.atan2(v, u);
    const rim1 = Math.exp(-((r - 0.9) ** 2) * 320);
    const rim2 = Math.exp(-((r - 0.7) ** 2) * 260) * 0.85;
    const rim3 = Math.exp(-((r - 0.42) ** 2) * 240) * 0.7;
    const runes = smoothstep(0.45, 0.92, Math.abs(Math.sin(ang * petals))) * Math.exp(-((r - 0.8) ** 2) * 220);
    const star = Math.exp(-((Math.abs(Math.sin(ang * (petals * 0.5))) * r) ** 2) * 280) * smoothstep(0.88, 0.18, r) * 0.5;
    const n = fbm((u + 2) * 6, (v + 2) * 6);
    const fill = smoothstep(0.92, 0.1, r) * (0.08 + n * 0.14);
    const a = clamp((rim1 + rim2 + rim3 + runes + star + fill) * (1 - smoothstep(0.94, 1.0, r)), 0, 0.92);
    const m = clamp(rim1 + runes * 0.8 + star, 0, 1);
    return [mix(cA[0], cB[0], m), mix(cA[1], cB[1], m), mix(cA[2], cB[2], m), a];
  });
}

// ============================================================
// GAME A: INK SWORD (Retina 256/512 HD)
// ============================================================
function bakeInkSwordAssets() {
  const dir = path.join(ROOT, 'projects/ink-sword/assets/textures');

  function bakeInkBlock(name, baseHex, borderHex, glyphHex, kind) {
    const base = hexRgb(baseHex), border = hexRgb(borderHex), glyph = hexRgb(glyphHex);
    renderSprite(path.join(dir, name), 256, 256, (u, v) => {
      const n = fbm((u + 2) * 5.2, (v + 2) * 5.2);
      const d = sdRoundedBox(u, v, 0.72, 0.72, 0.14) + (n - 0.5) * 0.05;
      const shadowD = sdRoundedBox(u - 0.04, v - 0.06, 0.73, 0.73, 0.15);
      let out = [18, 20, 24, (1 - smoothstep(-0.02, 0.14, shadowD)) * 0.28];
      if (kind !== 'ink' && kind !== 'heavy') {
        const rr = Math.hypot(u, v);
        out = blendOver(out, [border[0], border[1], border[2], Math.exp(-rr * rr * 2.5) * 0.44 * (1 - smoothstep(0.7, 1.0, rr))]);
      }
      if (d < 0.04) {
        const bodyA = 1 - smoothstep(-0.015, 0.015, d);
        const bevel = clamp((-u * 0.4 - v * 0.55) * 0.36 + (n - 0.5) * 0.24, -0.26, 0.3);
        let r = base[0] * (1 + bevel), g = base[1] * (1 + bevel), b = base[2] * (1 + bevel);
        const rimMask = smoothstep(-0.14, -0.04, d);
        r = mix(r, border[0], rimMask * 0.78);
        g = mix(g, border[1], rimMask * 0.78);
        b = mix(b, border[2], rimMask * 0.78);
        const innerLine = 1 - smoothstep(0.01, 0.028, Math.abs(sdRoundedBox(u, v, 0.48, 0.48, 0.06)));
        r = mix(r, glyph[0], innerLine * 0.72);
        g = mix(g, glyph[1], innerLine * 0.72);
        b = mix(b, glyph[2], innerLine * 0.72);

        let sigil = 0;
        if (kind === 'thunder') {
          const s1 = sdSegment(u, v, 0.06, -0.34, -0.14, 0.02);
          const s2 = sdSegment(u, v, -0.14, 0.02, 0.14, 0.02);
          const s3 = sdSegment(u, v, 0.14, 0.02, -0.06, 0.34);
          sigil = 1 - smoothstep(0.03, 0.06, Math.min(s1, s2, s3));
        } else if (kind === 'chrono') {
          const s1 = sdSegment(u, v, -0.24, -0.28, 0.24, -0.28);
          const s2 = sdSegment(u, v, -0.24, 0.28, 0.24, 0.28);
          const s3 = sdSegment(u, v, -0.22, -0.26, 0.22, 0.26);
          const s4 = sdSegment(u, v, 0.22, -0.26, -0.22, 0.26);
          sigil = 1 - smoothstep(0.025, 0.05, Math.min(s1, s2, s3, s4));
        } else if (kind === 'gold') {
          const ring = Math.abs(Math.hypot(u, v) - 0.24);
          const cross = Math.min(sdSegment(u, v, -0.28, 0, 0.28, 0), sdSegment(u, v, 0, -0.28, 0, 0.28));
          sigil = 1 - smoothstep(0.022, 0.05, Math.min(ring, cross));
        } else if (kind === 'heavy') {
          sigil = 1 - smoothstep(0.028, 0.055, Math.min(sdSegment(u, v, -0.3, -0.3, 0.3, 0.3), sdSegment(u, v, 0.3, -0.3, -0.3, 0.3)));
        } else {
          sigil = (1 - smoothstep(0.018, 0.04, Math.abs(sdRoundedBox(u, v, 0.18, 0.18, 0.04)))) * 0.58;
        }
        out = blendOver(out, [mix(r, glyph[0], sigil), mix(g, glyph[1], sigil), mix(b, glyph[2], sigil), bodyA]);
      }
      return out;
    });
  }
  bakeInkBlock('block_ink.png', '#262A31', '#14171C', '#6B7280', 'ink');
  bakeInkBlock('block_gold.png', '#D8A327', '#FFF3B0', '#7C2D12', 'gold');
  bakeInkBlock('block_heavy.png', '#161A20', '#475569', '#94A3B8', 'heavy');
  bakeInkBlock('block_thunder.png', '#0C4A6E', '#38BDF8', '#E0F2FE', 'thunder');
  bakeInkBlock('block_chrono.png', '#115E59', '#2DD4BF', '#CCFBF1', 'chrono');

  function bakeSword(name, bladeHex, edgeHex, glowHex, mythic = false) {
    const blade = hexRgb(bladeHex), edge = hexRgb(edgeHex), glow = hexRgb(glowHex);
    renderSprite(path.join(dir, name), 256, 96, (u, v) => {
      let out = [0, 0, 0, 0];
      const trailR = Math.hypot((u + 0.56) * 1.05, v * 1.7);
      out = blendOver(out, [glow[0], glow[1], glow[2], Math.exp(-trailR * trailR * 2.8) * (mythic ? 0.65 : 0.45) * smoothstep(0.25, -0.6, u)]);
      if (u >= -0.45 && u <= 0.94) {
        const t = (u + 0.45) / 1.39;
        const halfW = t < 0.72 ? mix(0.22, mythic ? 0.29 : 0.25, t / 0.72) : mix(mythic ? 0.29 : 0.25, 0.0, (t - 0.72) / 0.28);
        const av = Math.abs(v);
        const bladeA = 1 - smoothstep(halfW - 0.03, halfW + 0.025, av);
        if (bladeA > 0.01) {
          const ridge = 1 - smoothstep(0.0, 0.08, av);
          const topLight = v < 0 ? 1.2 : 0.8;
          out = blendOver(out, [mix(blade[0] * topLight, edge[0], ridge * 0.88), mix(blade[1] * topLight, edge[1], ridge * 0.88), mix(blade[2] * topLight, edge[2], ridge * 0.88), bladeA]);
        }
      }
      const guardA = 1 - smoothstep(-0.02, 0.025, sdRoundedBox((u + 0.44) * 2.2, v, 0.14, mythic ? 0.58 : 0.48, 0.06));
      if (guardA > 0.01) out = blendOver(out, [245, 198, 66, guardA]);
      const hiltA = 1 - smoothstep(-0.02, 0.025, sdRoundedBox(u + 0.68, v, 0.2, 0.11, 0.05));
      if (hiltA > 0.01) out = blendOver(out, [36, 39, 45, hiltA]);
      const pomA = 1 - smoothstep(0.14, 0.24, Math.hypot((u + 0.88) * 2.0, v * 1.4));
      if (pomA > 0.01) out = blendOver(out, [glow[0], glow[1], glow[2], pomA]);
      return out;
    });
  }
  bakeSword('sword_vermilion.png', '#E03C28', '#FFF7E8', '#FF6B4A');
  bakeSword('sword_ink.png', '#22252A', '#E2E8F0', '#E03C28');
  bakeSword('sword_phoenix.png', '#F59E0B', '#FFFBEB', '#EF4444', true);

  // Ancient Spirit Bell Mechanism (镇魂古钟 256x256)
  renderSprite(path.join(dir, 'shrine_bell.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [234, 185, 56, Math.exp(-r * r * 2.5) * 0.55 * (1 - smoothstep(0.7, 1.0, r))];
    const ring = Math.exp(-((r - 0.72) ** 2) * 240);
    out = blendOver(out, [254, 240, 138, ring * 0.85]);
    // Ornate golden temple bell silhouette
    const bellW = mix(0.28, 0.56, smoothstep(-0.48, 0.46, v));
    const inBell = v > -0.52 && v < 0.48 && Math.abs(u) < bellW;
    if (inBell) {
      const edge = 1 - smoothstep(bellW - 0.05, bellW, Math.abs(u));
      const shade = 0.78 + (-u * 0.7 - v * 0.25) * 0.45;
      const band = 1 - smoothstep(0.02, 0.05, Math.abs(v - 0.26));
      out = blendOver(out, [mix(212 * shade, 255, band * 0.7), mix(158 * shade, 238, band * 0.7), mix(42 * shade, 140, band * 0.7), edge]);
    }
    const clapper = 1 - smoothstep(0.1, 0.14, Math.hypot(u, v - 0.52));
    out = blendOver(out, [224, 60, 40, clapper]);
    return out;
  });

  // Drifting Sentinel (256x256)
  renderSprite(path.join(dir, 'sentinel.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    const ang = Math.atan2(v, u);
    let out = [224, 60, 40, Math.exp(-r * r * 2.8) * 0.58 * (1 - smoothstep(0.68, 1.0, r))];
    const petalR = 0.52 + Math.cos(ang * 6) * 0.12;
    out = blendOver(out, [245, 184, 46, (1 - smoothstep(petalR - 0.03, petalR + 0.025, r)) * 0.92]);
    const coreA = 1 - smoothstep(0.32, 0.36, r);
    out = blendOver(out, [26, 29, 36, coreA]);
    out = blendOver(out, [255, 110, 72, 1 - smoothstep(0.12, 0.17, r)]);
    out = blendOver(out, [255, 255, 255, Math.exp(-((u + 0.06) ** 2 + (v + 0.06) ** 2) * 80) * coreA]);
    return out;
  });

  function bakeBaguaBoss(name, baseHex, trimHex, coreHex) {
    const base = hexRgb(baseHex), trim = hexRgb(trimHex), core = hexRgb(coreHex);
    renderSprite(path.join(dir, name), 512, 512, (u, v) => {
      const r = Math.hypot(u, v);
      const ang = Math.atan2(v, u);
      const n = fbm((u + 3) * 6, (v + 3) * 6);
      let out = [core[0], core[1], core[2], Math.exp(-r * r * 2.1) * 0.48 * (1 - smoothstep(0.78, 1.0, r))];
      const seg = Math.PI / 4;
      const ma = ((ang % seg) + seg) % seg - seg * 0.5;
      const octR = 0.82 / Math.cos(ma);
      const discA = 1 - smoothstep(octR - 0.02, octR + 0.012, r);
      if (discA > 0.01) {
        const shade = 0.85 + (-u * 0.3 - v * 0.4) * 0.25 + (n - 0.5) * 0.15;
        let col = [base[0] * shade, base[1] * shade, base[2] * shade, discA];
        const goldRim = smoothstep(octR - 0.1, octR - 0.03, r);
        const midRing = 1 - smoothstep(0.012, 0.03, Math.abs(r - 0.54));
        const innerRing = 1 - smoothstep(0.01, 0.022, Math.abs(r - 0.38));
        const spokes = (1 - smoothstep(0.008, 0.022, Math.abs(Math.sin(ang * 4)) * r)) * smoothstep(0.32, 0.36, r) * (1 - smoothstep(0.72, 0.76, r));
        const gMask = clamp(goldRim * 0.88 + midRing + innerRing * 0.8 + spokes * 0.85, 0, 1);
        col = [mix(col[0], trim[0], gMask), mix(col[1], trim[1], gMask), mix(col[2], trim[2], gMask), discA];
        out = blendOver(out, col);
        const coreA = 1 - smoothstep(0.28, 0.32, r);
        const hot = Math.exp(-r * r * 14);
        out = blendOver(out, [mix(core[0], 255, hot), mix(core[1], 242, hot), mix(core[2], 190, hot), coreA]);
      }
      return out;
    });
  }
  bakeBaguaBoss('boss_core.png', '#1E2128', '#DAA52A', '#E03C28');
  bakeBaguaBoss('boss_core_mythic.png', '#2E1437', '#FDE047', '#F97316');

  renderSprite(path.join(dir, 'boss_talisman.png'), 192, 192, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [224, 60, 40, Math.exp(-r * r * 3.0) * 0.55 * (1 - smoothstep(0.7, 1.0, r))];
    const d = sdRoundedBox(u, v, 0.52, 0.66, 0.12);
    const bodyA = 1 - smoothstep(-0.018, 0.025, d);
    if (bodyA > 0.01) {
      const border = smoothstep(-0.14, -0.04, d);
      const inner = 1 - smoothstep(0.025, 0.06, Math.min(Math.abs(u), Math.abs(v)));
      let col = [mix(216, 245, border), mix(48, 200, border), mix(36, 80, border), bodyA];
      col = blendOver(col, [255, 247, 224, inner * 0.9 * bodyA]);
      out = blendOver(out, col);
    }
    return out;
  });

  renderSprite(path.join(dir, 'vfx_slash.png'), 384, 160, (u, v) => {
    const curve = v - (1 - u * u) * 0.24 + 0.12;
    const width = Math.max(0.001, (1 - u * u) * 0.32);
    const dist = Math.abs(curve) / width;
    if (dist > 1.8) return [0, 0, 0, 0];
    const n = fbm((u + 2) * 9, (v + 2) * 15);
    const core = Math.exp(-dist * dist * 4.5) * (1 - u * u * 0.85);
    const brush = (1 - smoothstep(0.45, 1.2, dist + (n - 0.5) * 0.45)) * (1 - u * u * 0.7);
    return [mix(235, 255, core), mix(80, 250, core), mix(60, 235, core), clamp(core * 0.95 + brush * 0.65, 0, 1)];
  });

  bakeDomainMandala(path.join(dir, 'vfx_domain.png'), '#E03C28', '#FDE047', 12);
  bakeGlow(path.join(dir, 'vfx_glow.png'), '#FFFFFF');
  renderSprite(path.join(dir, 'orb.png'), 96, 96, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [255, 243, 176, Math.exp(-r * r * 3.8) * 0.55 * (1 - smoothstep(0.65, 1.0, r))];
    const bodyA = 1 - smoothstep(0.46, 0.52, r);
    const spec = Math.exp(-((u + 0.16) ** 2 + (v + 0.18) ** 2) * 28) * bodyA;
    out = blendOver(out, [mix(212, 255, spec * 0.85), mix(160, 255, spec * 0.85), mix(36, 255, spec * 0.85), bodyA]);
    return out;
  });
}

// ============================================================
// GAME B: CORE MINING (Retina 256/512 HD)
// ============================================================
function bakeCoreMiningAssets() {
  const dir = path.join(ROOT, 'projects/core-mining/assets/textures');

  function bakeHexOre(name, mainHex, hiHex, darkHex, coreHex, special) {
    const cMain = hexRgb(mainHex), cHi = hexRgb(hiHex), cDark = hexRgb(darkHex), cCore = hexRgb(coreHex);
    renderSprite(path.join(dir, name), 256, 256, (u, v) => {
      const d = sdHexagon(u, v, 0.74);
      const r = Math.hypot(u, v);
      let out = [0, 0, 0, 0];
      if (special) out = blendOver(out, [cCore[0], cCore[1], cCore[2], Math.exp(-r * r * 2.6) * 0.5 * (1 - smoothstep(0.7, 1.0, r))]);
      out = blendOver(out, [10, 13, 18, (1 - smoothstep(-0.02, 0.1, sdHexagon(u - 0.03, v - 0.05, 0.75))) * 0.42]);
      if (d < 0.04) {
        const bodyA = 1 - smoothstep(-0.015, 0.015, d);
        const ang = Math.atan2(v, u);
        const wedge = Math.floor(((ang + Math.PI) / (Math.PI / 3))) % 6;
        const fl = [0.74, 1.18, 1.24, 1.04, 0.76, 0.68][wedge];
        const innerDist = sdHexagon(u, v, 0.44);
        let cr = cMain[0] * fl, cg = cMain[1] * fl, cb = cMain[2] * fl;
        if (innerDist < 0) { cr = mix(cr, cHi[0], 0.44); cg = mix(cg, cHi[1], 0.44); cb = mix(cb, cHi[2], 0.44); }
        const edgeRim = smoothstep(-0.11, -0.02, d);
        const rimCol = (u + v < 0) ? cHi : cDark;
        cr = mix(cr, rimCol[0], edgeRim * 0.72); cg = mix(cg, rimCol[1], edgeRim * 0.72); cb = mix(cb, rimCol[2], edgeRim * 0.72);
        const seam = 1 - smoothstep(0.01, 0.026, Math.abs(innerDist));
        cr = mix(cr, 255, seam * 0.48); cg = mix(cg, 255, seam * 0.48); cb = mix(cb, 255, seam * 0.48);
        if (special) {
          const coreGlow = Math.exp(-r * r * 14);
          cr = mix(cr, cCore[0], coreGlow); cg = mix(cg, cCore[1], coreGlow); cb = mix(cb, cCore[2], coreGlow);
          if (special === 'cryo') {
            const star = Math.min(Math.abs(u), Math.abs(v), Math.abs(u - v) * 0.7, Math.abs(u + v) * 0.7);
            const sMask = (1 - smoothstep(0.018, 0.04, star)) * (1 - smoothstep(0.32, 0.42, r));
            cr = mix(cr, 255, sMask * 0.92); cg = mix(cg, 255, sMask * 0.92); cb = mix(cb, 255, sMask * 0.92);
          }
        }
        out = blendOver(out, [cr, cg, cb, bodyA]);
      }
      return out;
    });
  }
  bakeHexOre('ore_amber.png', '#F5A623', '#FFE082', '#9A5B06', '#FFF3C4', '');
  bakeHexOre('ore_cyan.png', '#25D8E8', '#A5F3FC', '#0E7490', '#ECFEFF', '');
  bakeHexOre('ore_purple.png', '#A855F7', '#E9D5FF', '#581C87', '#FAF5FF', '');
  bakeHexOre('ore_crimson.png', '#E52B50', '#FF8DA6', '#7F1D1D', '#FFFFFF', 'crimson');
  bakeHexOre('ore_gas.png', '#EA580C', '#FDBA74', '#7C2D12', '#FEF08A', 'gas');
  bakeHexOre('ore_cryo.png', '#0284C7', '#7DD3FC', '#0C4A6E', '#E0F2FE', 'cryo');

  function bakeDrone(name, hullHex, accentHex, saw = false) {
    const hull = hexRgb(hullHex), acc = hexRgb(accentHex);
    renderSprite(path.join(dir, name), 224, 224, (u, v) => {
      const r = Math.hypot(u, v);
      let out = [acc[0], acc[1], acc[2], Math.exp(-r * r * 3.5) * 0.45 * (1 - smoothstep(0.65, 1.0, r))];
      if (saw) {
        const ang = Math.atan2(v, u);
        const sawR = 0.72 + Math.sin(ang * 10) * 0.09;
        const ring = Math.exp(-((r - sawR) ** 2) * 320);
        out = blendOver(out, [254, 240, 138, ring * 0.9]);
      }
      const av = Math.abs(v);
      const wingMax = u > 0 ? mix(0.55, 0.08, clamp(u / 0.78, 0, 1)) : mix(0.55, 0.3, clamp(-u / 0.65, 0, 1));
      if (u > -0.62 && u < 0.78 && av < wingMax) {
        const edge = 1 - smoothstep(wingMax - 0.06, wingMax, av);
        const shade = v < 0 ? 1.16 : 0.84;
        const nose = 1 - smoothstep(0.16, 0.26, Math.hypot((u - 0.42) * 1.4, v * 2.2));
        const stripe = 1 - smoothstep(0.05, 0.1, Math.abs(av - 0.26));
        const m = clamp(nose + stripe * 0.72, 0, 1);
        out = blendOver(out, [mix(hull[0] * shade, acc[0], m), mix(hull[1] * shade, acc[1], m), mix(hull[2] * shade, acc[2], m), edge]);
      }
      const thr = Math.exp(-(Math.hypot((u + 0.72) * 1.8, v * 2.4) ** 2) * 8.0);
      out = blendOver(out, [mix(acc[0], 255, thr), mix(acc[1], 255, thr), mix(acc[2], 255, thr), thr * 0.92]);
      return out;
    });
  }
  bakeDrone('drone_laser.png', '#E2E8F0', '#25D8E8');
  bakeDrone('drone_bomber.png', '#334155', '#F5A623');
  bakeDrone('drone_saw.png', '#F8FAFC', '#FACC15', true);

  // Allied Seismic Turret Mechanism (地心脉冲炮塔 256x256)
  renderSprite(path.join(dir, 'drill_turret.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [37, 216, 232, Math.exp(-r * r * 2.5) * 0.55 * (1 - smoothstep(0.7, 1.0, r))];
    const baseA = 1 - smoothstep(-0.02, 0.02, sdHexagon(u, v, 0.64));
    if (baseA > 0.01) out = blendOver(out, [51, 65, 85, baseA]);
    const barrelA = 1 - smoothstep(-0.02, 0.02, sdRoundedBox(u - 0.34, v, 0.42, 0.14, 0.05));
    if (barrelA > 0.01) out = blendOver(out, [226, 232, 240, barrelA]);
    const coreA = 1 - smoothstep(0.24, 0.28, r);
    out = blendOver(out, [37, 216, 232, coreA]);
    out = blendOver(out, [255, 255, 255, Math.exp(-r * r * 22)]);
    return out;
  });

  renderSprite(path.join(dir, 'beetle.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [245, 166, 35, Math.exp(-r * r * 2.8) * 0.48 * (1 - smoothstep(0.7, 1.0, r))];
    const shell = sdHexagon(u * 0.92, v * 1.1, 0.56);
    const shellA = 1 - smoothstep(-0.018, 0.025, shell);
    if (shellA > 0.01) {
      const split = 1 - smoothstep(0.012, 0.035, Math.abs(v));
      const rim = smoothstep(-0.14, -0.03, shell);
      out = blendOver(out, [mix(mix(245, 255, rim * 0.6), 37, split), mix(mix(166, 232, rim * 0.6), 216, split), mix(mix(35, 130, rim * 0.6), 232, split), shellA]);
    }
    out = blendOver(out, [165, 243, 252, 1 - smoothstep(0.15, 0.21, Math.hypot(u - 0.12, v))]);
    return out;
  });

  function bakePrismBoss(name, baseHex, glowHex) {
    const base = hexRgb(baseHex), glow = hexRgb(glowHex);
    renderSprite(path.join(dir, name), 512, 512, (u, v) => {
      const r = Math.hypot(u, v);
      const ang = Math.atan2(v, u);
      let out = [glow[0], glow[1], glow[2], Math.exp(-r * r * 2.2) * 0.58 * (1 - smoothstep(0.75, 1.0, r))];
      const d = sdHexagon(u, v, 0.8);
      const bodyA = 1 - smoothstep(-0.015, 0.015, d);
      if (bodyA > 0.01) {
        const wedge = Math.floor(((ang + Math.PI) / (Math.PI / 3))) % 6;
        const fl = [0.78, 1.2, 1.25, 1.05, 0.8, 0.72][wedge];
        let cr = base[0] * fl, cg = base[1] * fl, cb = base[2] * fl;
        const rim = smoothstep(-0.12, -0.02, d);
        cr = mix(cr, 255, rim * 0.7); cg = mix(cg, 210, rim * 0.7); cb = mix(cb, 230, rim * 0.7);
        const innerLine = 1 - smoothstep(0.012, 0.03, Math.abs(sdHexagon(u, v, 0.46)));
        cr = mix(cr, 255, innerLine * 0.92); cg = mix(cg, 255, innerLine * 0.92); cb = mix(cb, 255, innerLine * 0.92);
        const hot = Math.exp(-r * r * 10);
        out = blendOver(out, [mix(cr, 255, hot), mix(cg, 245, hot), mix(cb, 250, hot), bodyA]);
      }
      return out;
    });
  }
  bakePrismBoss('boss_core.png', '#DC244A', '#E52B50');
  bakePrismBoss('boss_core_mythic.png', '#A855F7', '#FACC15');

  renderSprite(path.join(dir, 'boss_plate.png'), 192, 192, (u, v) => {
    const d = sdHexagon(u, v, 0.72);
    const bodyA = 1 - smoothstep(-0.018, 0.025, d);
    if (bodyA <= 0.01) return [0, 0, 0, 0];
    const rim = smoothstep(-0.14, -0.03, d);
    const core = 1 - smoothstep(0.2, 0.28, Math.hypot(u, v));
    return [mix(mix(71, 226, rim * 0.65), 37, core), mix(mix(85, 232, rim * 0.65), 216, core), mix(mix(105, 240, rim * 0.65), 232, core), bodyA];
  });

  renderSprite(path.join(dir, 'vfx_blast.png'), 384, 384, (u, v) => {
    const r = Math.hypot(u, v);
    if (r >= 1) return [0, 0, 0, 0];
    const ang = Math.atan2(v, u);
    const ring = Math.exp(-((r - 0.78) ** 2) * 120) * (0.6 + 0.4 * Math.sin(ang * 12 + r * 8));
    const inner = Math.exp(-r * r * 5) * 0.45;
    return [255, mix(170, 255, ring), mix(60, 230, ring), clamp((ring + inner) * (1 - smoothstep(0.88, 1.0, r)), 0, 1)];
  });

  bakeDomainMandala(path.join(dir, 'vfx_domain.png'), '#25D8E8', '#F5A623', 6);
  bakeGlow(path.join(dir, 'vfx_glow.png'), '#FFFFFF');
  renderSprite(path.join(dir, 'cube.png'), 96, 96, (u, v) => {
    const d = sdRoundedBox(u, v, 0.56, 0.56, 0.12);
    const r = Math.hypot(u, v);
    let out = [255, 255, 255, Math.exp(-r * r * 3.8) * 0.45 * (1 - smoothstep(0.7, 1.0, r))];
    const bodyA = 1 - smoothstep(-0.025, 0.025, d);
    if (bodyA > 0.01) {
      const bevel = u + v < 0 ? 1.0 : 0.78;
      const spec = Math.exp(-((u + 0.2) ** 2 + (v + 0.2) ** 2) * 18);
      out = blendOver(out, [mix(235 * bevel, 255, spec), mix(240 * bevel, 255, spec), mix(248 * bevel, 255, spec), bodyA]);
    }
    return out;
  });
}

// ============================================================
// GAME C: NEON ARC (Retina 256/512 HD)
// ============================================================
function bakeNeonArcAssets() {
  const dir = path.join(ROOT, 'projects/neon-arc/assets/textures');

  function bakeNeonNode(name, shape, neonHex, coreHex = '#FFFFFF') {
    const c = hexRgb(neonHex), core = hexRgb(coreHex);
    renderSprite(path.join(dir, name), 256, 256, (u, v) => {
      let d;
      if (shape === 'square') d = sdRoundedBox(u, v, 0.48, 0.48, 0.08);
      else if (shape === 'tri') d = sdEquilateralTri(u, v - 0.08, 0.56);
      else if (shape === 'star') d = sdStar5(u, v, 0.62, 0.45);
      else if (shape === 'hex') d = sdHexagon(u, v, 0.58);
      else d = Math.hypot(u, v) - 0.52;

      const r = Math.hypot(u, v);
      const outerHalo = Math.exp(-Math.max(0, d) * 6.5) * 0.68 * (1 - smoothstep(0.75, 1.0, r));
      const stroke = Math.exp(-(d * d) * 440);
      const fill = (1 - smoothstep(-0.015, 0.015, d)) * 0.36;
      const innerCore = Math.exp(-r * r * 22);
      const hot = clamp(stroke * 0.85 + innerCore * 0.9, 0, 1);
      let cr = mix(c[0], core[0], hot), cg = mix(c[1], core[1], hot), cb = mix(c[2], core[2], hot);
      if (shape === 'emp') {
        const ring2 = Math.exp(-((r - 0.32) ** 2) * 320);
        cr = mix(cr, 255, ring2); cg = mix(cg, 240, ring2); cb = mix(cb, 120, ring2);
      } else if (shape === 'chrono') {
        const hand = Math.min(sdSegment(u, v, 0, 0, 0, -0.32), sdSegment(u, v, 0, 0, 0.24, 0.06));
        const hMask = 1 - smoothstep(0.025, 0.055, hand);
        cr = mix(cr, 255, hMask); cg = mix(cg, 255, hMask); cb = mix(cb, 255, hMask);
      }
      return [cr, cg, cb, clamp(outerHalo + stroke + fill, 0, 1)];
    });
  }
  bakeNeonNode('node_red.png', 'square', '#FF3B5C');
  bakeNeonNode('node_green.png', 'tri', '#22F08B');
  bakeNeonNode('node_yellow.png', 'star', '#FDE047');
  bakeNeonNode('node_hub.png', 'hex', '#38F8FF');
  bakeNeonNode('node_emp.png', 'emp', '#FACC15');
  bakeNeonNode('node_chrono.png', 'chrono', '#2DD4BF');

  // Allied Tesla Amplifier Pylon Mechanism (特斯拉共振塔 256x256)
  renderSprite(path.join(dir, 'tesla_pylon.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    let out = [56, 248, 255, Math.exp(-r * r * 2.4) * 0.62 * (1 - smoothstep(0.72, 1.0, r))];
    const r1 = Math.exp(-((r - 0.72) ** 2) * 320);
    const r2 = Math.exp(-((r - 0.48) ** 2) * 280);
    const cross = Math.exp(-(Math.min(Math.abs(u), Math.abs(v)) ** 2) * 360) * smoothstep(0.7, 0.15, r);
    out = blendOver(out, [253, 224, 71, clamp(r1 + cross * 0.7, 0, 1)]);
    out = blendOver(out, [56, 248, 255, r2]);
    out = blendOver(out, [255, 255, 255, Math.exp(-r * r * 18)]);
    return out;
  });

  renderSprite(path.join(dir, 'carrier.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    const av = Math.abs(v);
    let out = [232, 121, 249, Math.exp(-r * r * 3.0) * 0.58 * (1 - smoothstep(0.7, 1.0, r))];
    const d1 = sdSegment(u, av, 0.72, 0, -0.52, 0.54);
    const d2 = sdSegment(u, av, -0.52, 0.54, -0.22, 0);
    const dmin = Math.min(d1, d2);
    const edge = Math.exp(-(dmin * dmin) * 480);
    const inside = u > -0.52 && u < 0.72 && av < (0.72 - u) * 0.44 && u > -0.22 - av * 0.55;
    out = blendOver(out, [240, 171, 252, inside ? 0.45 : 0]);
    out = blendOver(out, [255, 255, 255, edge]);
    out = blendOver(out, [56, 248, 255, Math.exp(-((u - 0.1) ** 2 + v * v) * 26)]);
    return out;
  });

  function bakeMatrixBoss(name, outerHex, ringHex) {
    const outer = hexRgb(outerHex), ring = hexRgb(ringHex);
    renderSprite(path.join(dir, name), 512, 512, (u, v) => {
      const r = Math.hypot(u, v);
      const ang = Math.atan2(v, u);
      let out = [outer[0], outer[1], outer[2], Math.exp(-r * r * 2.2) * 0.6 * (1 - smoothstep(0.76, 1.0, r))];
      const d = sdHexagon(u, v, 0.76);
      out = blendOver(out, [36, 16, 46, (1 - smoothstep(-0.015, 0.015, d)) * 0.6]);
      out = blendOver(out, [outer[0], outer[1], outer[2], Math.exp(-(d * d) * 380)]);
      const rRing = Math.exp(-((r - 0.46) ** 2) * 380);
      const sp = Math.abs(Math.sin(ang * 3)) * r;
      const spokes = Math.exp(-(sp * sp) * 360) * (1 - smoothstep(0.48, 0.74, r));
      out = blendOver(out, [ring[0], ring[1], ring[2], clamp(rRing + spokes * 0.75, 0, 1)]);
      out = blendOver(out, [255, 250, 255, Math.exp(-r * r * 16)]);
      return out;
    });
  }
  bakeMatrixBoss('boss_core.png', '#FF6E91', '#38F8FF');
  bakeMatrixBoss('boss_core_mythic.png', '#FDE047', '#E879F9');

  renderSprite(path.join(dir, 'boss_relay.png'), 192, 192, (u, v) => {
    const d = (Math.abs(u) + Math.abs(v)) * 0.7071 - 0.48;
    const r = Math.hypot(u, v);
    const halo = Math.exp(-Math.max(0, d) * 6.0) * 0.65 * (1 - smoothstep(0.75, 1.0, r));
    const stroke = Math.exp(-(d * d) * 420);
    const core = Math.exp(-r * r * 22);
    return [mix(56, 255, clamp(stroke * 0.8 + core, 0, 1)), mix(248, 255, clamp(stroke * 0.8 + core, 0, 1)), 255, clamp(halo + stroke + core, 0, 1)];
  });

  renderSprite(path.join(dir, 'vfx_spark.png'), 256, 256, (u, v) => {
    const r = Math.hypot(u, v);
    if (r >= 1) return [0, 0, 0, 0];
    const a = clamp(Math.exp(-v * v * 90) * Math.exp(-u * u * 3.5) + Math.exp(-u * u * 90) * Math.exp(-v * v * 3.5) + Math.exp(-r * r * 14), 0, 1) * (1 - smoothstep(0.85, 1.0, r));
    return [255, 255, 255, a];
  });

  renderSprite(path.join(dir, 'vfx_ring.png'), 384, 384, (u, v) => {
    const r = Math.hypot(u, v);
    if (r >= 1) return [0, 0, 0, 0];
    const ang = Math.atan2(v, u);
    const d = Math.abs(r - (0.82 + Math.sin(ang * 18) * 0.025 + Math.cos(ang * 31) * 0.015));
    const core = Math.exp(-d * d * 480);
    const halo = Math.exp(-d * d * 45) * 0.55;
    return [mix(56, 255, core), mix(248, 255, core), 255, clamp((core + halo) * (1 - smoothstep(0.92, 1.0, r)), 0, 1)];
  });

  bakeDomainMandala(path.join(dir, 'vfx_domain.png'), '#38F8FF', '#FDE047', 16);
  bakeGlow(path.join(dir, 'vfx_glow.png'), '#FFFFFF');
  renderSprite(path.join(dir, 'shard.png'), 96, 96, (u, v) => {
    const d = (Math.abs(u) + Math.abs(v)) * 0.7071 - 0.42;
    const r = Math.hypot(u, v);
    return [255, 255, 255, clamp(Math.exp(-r * r * 4.0) * 0.55 * (1 - smoothstep(0.7, 1.0, r)) + (1 - smoothstep(-0.03, 0.03, d)) * 0.9 + Math.exp(-r * r * 18), 0, 1)];
  });
}

bakeInkSwordAssets();
bakeCoreMiningAssets();
bakeNeonArcAssets();
console.log('[generate-textures] Baked Retina 256/512 HD PNG sprite & domain packs for all 3 games!');
