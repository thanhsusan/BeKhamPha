import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const rawDir = path.join(webDir, 'raw-assets');
const cacheDir = path.join(webDir, '.sprite-cache');
const outTs = path.join(webDir, 'src', 'assets', 'sprites.generated.ts');

fs.mkdirSync(cacheDir, { recursive: true });
fs.mkdirSync(path.dirname(outTs), { recursive: true });

const BG_KEYS = ['bg_workshop', 'bg_hills', 'bg_lagoon', 'bg_sky', 'bg_village'];

const SPRITE_TARGETS = {
  chassis_car: 360,
  chassis_boat: 360,
  chassis_plane: 360,
  chassis_robot: 320,
  part_wheel_normal: 180,
  part_wheel_monster: 196,
  part_propeller: 196,
  part_jet: 180,
  part_wing: 210,
  part_float: 210,
  part_cannon: 180,
  char_pilot: 180,
  char_dino: 240,
  char_villager_cat: 250,
  char_villager_bear: 260,
};

function findFfmpeg() {
  for (const c of ['ffmpeg', 'ffmpeg.exe']) {
    try {
      execFileSync(c, ['-version'], { stdio: 'ignore' });
      return c;
    } catch {
      // ignore
    }
  }
  const wingetRoot = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(wingetRoot)) {
    const stack = [wingetRoot];
    while (stack.length) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.name.toLowerCase() === 'ffmpeg.exe') return full;
      }
    }
  }
  throw new Error('Không tìm thấy ffmpeg.exe để xử lý sprite WebP.');
}

function findRawFile(key) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = path.join(rawDir, `${key}${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function colorDist(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function isMagentaLike(r, g, b) {
  return r > 145 && b > 145 && g < 145 && r - g > 48 && b - g > 48;
}

function isBgCandidate(r, g, b, samples, isMagentaBg) {
  if (isMagentaBg && isMagentaLike(r, g, b)) return true;
  for (const [sr, sg, sb] of samples) {
    if (colorDist(r, g, b, sr, sg, sb) < (isMagentaBg ? 88 : 42)) {
      return true;
    }
  }
  return false;
}

/**
 * Border flood-fill chroma key + soft feather + magenta spill suppression + auto-trim.
 * Never erases enclosed interior colors inside characters or vehicles!
 */
function keyAndTrimRgba(rgba, W, H) {
  // Sample average colors from the 4 corners (5x5 patches)
  const samplePatch = (cx, cy) => {
    let rs = 0, gs = 0, bs = 0, n = 0;
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = 0; dx < 5; dx++) {
        const px = Math.min(W - 1, Math.max(0, cx + dx));
        const py = Math.min(H - 1, Math.max(0, cy + dy));
        const i = (py * W + px) * 4;
        rs += rgba[i];
        gs += rgba[i + 1];
        bs += rgba[i + 2];
        n++;
      }
    }
    return [rs / n, gs / n, bs / n];
  };

  const samples = [
    samplePatch(2, 2),
    samplePatch(W - 7, 2),
    samplePatch(2, H - 7),
    samplePatch(W - 7, H - 7),
  ];

  const magentaVotes = samples.filter(([r, g, b]) => isMagentaLike(r, g, b)).length;
  const isMagentaBg = magentaVotes >= 2;

  const visited = new Uint8Array(W * H);
  const bgMask = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0;
  let tail = 0;

  const push = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const p = y * W + x;
    if (visited[p]) return;
    visited[p] = 1;
    const i = p * 4;
    if (isBgCandidate(rgba[i], rgba[i + 1], rgba[i + 2], samples, isMagentaBg)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < W; x++) {
    push(x, 0);
    push(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    push(0, y);
    push(W - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % W;
    const y = (p - x) / W;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }

  // Also clear isolated interior magenta holes only if VERY strong pure magenta
  if (isMagentaBg) {
    for (let p = 0; p < W * H; p++) {
      if (bgMask[p]) continue;
      const i = p * 4;
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      if (r > 205 && b > 205 && g < 75 && r - g > 140 && b - g > 140) {
        bgMask[p] = 1;
      }
    }
  }

  // Apply transparency and collect edge pixels for despill + feathering
  for (let p = 0; p < W * H; p++) {
    const i = p * 4;
    if (bgMask[p]) {
      rgba[i + 3] = 0;
    }
  }

  // 2-pass edge despill & subtle anti-alias feather along outer contour
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const p = y * W + x;
        if (bgMask[p]) continue;
        let bgNeighbors = 0;
        if (bgMask[p - 1]) bgNeighbors++;
        if (bgMask[p + 1]) bgNeighbors++;
        if (bgMask[p - W]) bgNeighbors++;
        if (bgMask[p + W]) bgNeighbors++;
        const nearAlphaZero =
          rgba[(p - 1) * 4 + 3] < 80 ||
          rgba[(p + 1) * 4 + 3] < 80 ||
          rgba[(p - W) * 4 + 3] < 80 ||
          rgba[(p + W) * 4 + 3] < 80;
        if (bgNeighbors === 0 && !(pass === 1 && nearAlphaZero)) continue;

        const i = p * 4;
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        if (isMagentaBg) {
          const spill = Math.max(0, Math.min(r, b) - g);
          if (spill > 10) {
            const factor = Math.min(1, spill / 60);
            rgba[i] = Math.round(r - spill * 0.94 * factor);
            rgba[i + 2] = Math.round(b - spill * 0.94 * factor);
            rgba[i + 1] = Math.round(g + spill * 0.06 * factor);
          }
          if (pass === 0 && bgNeighbors >= 2 && isMagentaLike(r, g, b)) {
            rgba[i + 3] = 0;
            bgMask[p] = 1;
            continue;
          }
          if (pass === 0) {
            if (bgNeighbors >= 3) rgba[i + 3] = Math.round(rgba[i + 3] * 0.25);
            else if (bgNeighbors === 2) rgba[i + 3] = Math.round(rgba[i + 3] * 0.62);
          }
        } else if (pass === 0 && bgNeighbors >= 3) {
          rgba[i + 3] = Math.round(rgba[i + 3] * 0.55);
        }
      }
    }
  }

  // Tight bounding box with 6px margin
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const a = rgba[(y * W + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error('Sprite trống hoàn toàn sau khi tách nền!');
  }

  const pad = 6;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(W - 1, maxX + pad);
  maxY = Math.min(H - 1, maxY + pad);

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const cropped = Buffer.alloc(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const srcStart = ((minY + y) * W + minX) * 4;
    const dstStart = y * cw * 4;
    rgba.copy(cropped, dstStart, srcStart, srcStart + cw * 4);
  }
  return { buffer: cropped, w: cw, h: ch, isMagentaBg };
}

function processBackground(ffmpeg, key) {
  const src = findRawFile(key);
  if (!src) throw new Error(`Thiếu file nền: ${key}`);
  const out = path.join(cacheDir, `${key}.webp`);
  execFileSync(
    ffmpeg,
    [
      '-y',
      '-i',
      src,
      '-vf',
      'scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720',
      '-c:v',
      'libwebp',
      '-quality',
      '74',
      '-compression_level',
      '5',
      out,
    ],
    { stdio: 'ignore' }
  );
  const bytes = fs.readFileSync(out);
  return {
    key,
    dataUri: `data:image/webp;base64,${bytes.toString('base64')}`,
    size: { w: 1280, h: 720 },
    kb: Math.round(bytes.length / 1024),
  };
}

function processSprite(ffmpeg, key, maxDim) {
  const src = findRawFile(key);
  if (!src) throw new Error(`Thiếu file sprite: ${key}`);

  const WORK = 512;
  const rawRgba = execFileSync(
    ffmpeg,
    [
      '-i',
      src,
      '-vf',
      `scale=${WORK}:${WORK}:force_original_aspect_ratio=decrease`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-',
    ],
    { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }
  );

  // Get exact decoded W/H via ffprobe or infer aspect
  const ffprobeOut = execFileSync(
    ffmpeg,
    [
      '-i',
      src,
      '-vf',
      `scale=${WORK}:${WORK}:force_original_aspect_ratio=decrease`,
      '-frames:v',
      '1',
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  );
  void ffprobeOut;
  // Use pixel count + ratio from pad filter instead for 100% deterministic WORK x WORK buffer:
  const paddedRgba = execFileSync(
    ffmpeg,
    [
      '-i',
      src,
      '-vf',
      `scale=${WORK}:${WORK}:force_original_aspect_ratio=decrease,pad=${WORK}:${WORK}:(ow-iw)/2:(oh-ih)/2:color=#FF00FF`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-',
    ],
    { maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }
  );
  void rawRgba;

  if (paddedRgba.length !== WORK * WORK * 4) {
    throw new Error(`Kích thước RGBA bất thường cho ${key}: ${paddedRgba.length}`);
  }

  const trimmed = keyAndTrimRgba(Buffer.from(paddedRgba), WORK, WORK);
  const scale = Math.min(1, maxDim / Math.max(trimmed.w, trimmed.h));
  const outW = Math.max(8, Math.round(trimmed.w * scale));
  const outH = Math.max(8, Math.round(trimmed.h * scale));

  const out = path.join(cacheDir, `${key}.webp`);
  const tmpRaw = path.join(cacheDir, `${key}.tmp.rgba`);
  fs.writeFileSync(tmpRaw, trimmed.buffer);
  try {
    execFileSync(
      ffmpeg,
      [
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        `${trimmed.w}x${trimmed.h}`,
        '-i',
        tmpRaw,
        '-vf',
        `scale=${outW}:${outH}:flags=lanczos`,
        '-c:v',
        'libwebp',
        '-quality',
        '82',
        '-compression_level',
        '5',
        out,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] }
    );
  } finally {
    if (fs.existsSync(tmpRaw)) fs.unlinkSync(tmpRaw);
  }

  const bytes = fs.readFileSync(out);
  return {
    key,
    dataUri: `data:image/webp;base64,${bytes.toString('base64')}`,
    size: { w: outW, h: outH },
    kb: Math.round(bytes.length / 1024),
    isMagentaBg: trimmed.isMagentaBg,
  };
}

const FALLBACK_DEFAULT_SIZES = {
  part_float: { w: 210, h: 120 },
  part_cannon: { w: 180, h: 140 },
  char_pilot: { w: 160, h: 170 },
  char_dino: { w: 210, h: 220 },
  char_villager_cat: { w: 200, h: 240 },
  char_villager_bear: { w: 220, h: 250 },
};

function main() {
  const ffmpeg = findFfmpeg();
  const assets = {};
  const sizes = {};
  const allKeys = [...BG_KEYS, ...Object.keys(SPRITE_TARGETS)];
  let totalKb = 0;

  for (const key of BG_KEYS) {
    if (!findRawFile(key)) {
      console.warn(`SKIP BG [${key}] (chưa có file trong raw-assets)`);
      sizes[key] = { w: 1280, h: 720 };
      continue;
    }
    const res = processBackground(ffmpeg, key);
    assets[key] = res.dataUri;
    sizes[key] = res.size;
    totalKb += res.kb;
    console.log(`BG OK [${key}] ${res.size.w}x${res.size.h} -> ${res.kb} KB`);
  }

  for (const [key, maxDim] of Object.entries(SPRITE_TARGETS)) {
    if (!findRawFile(key)) {
      console.warn(`SKIP SPRITE [${key}] -> dùng gouache fallback`);
      sizes[key] = FALLBACK_DEFAULT_SIZES[key] ?? { w: maxDim, h: maxDim };
      continue;
    }
    const res = processSprite(ffmpeg, key, maxDim);
    assets[key] = res.dataUri;
    sizes[key] = res.size;
    totalKb += res.kb;
    console.log(`SPRITE OK [${key}] ${res.size.w}x${res.size.h} (magenta=${res.isMagentaBg}) -> ${res.kb} KB`);
  }

  const ts = [
    '// Auto-generated by scripts/process-sprites.mjs — hand-painted WebP sprites',
    `export type SpriteId = ${allKeys.map((k) => `'${k}'`).join(' | ')};`,
    '',
    `export const SPRITE_SIZES: Record<SpriteId, { w: number; h: number }> = ${JSON.stringify(sizes, null, 2)};`,
    '',
    `export const SPRITE_ASSETS: Partial<Record<SpriteId, string>> = ${JSON.stringify(assets, null, 2)};`,
    '',
  ].join('\n');

  fs.writeFileSync(outTs, ts, 'utf8');
  console.log(`Hoàn tất ${Object.keys(assets).length}/${allKeys.length} WebP sprites (${totalKb} KB tổng nhị phân) -> ${outTs}`);
}

main();
