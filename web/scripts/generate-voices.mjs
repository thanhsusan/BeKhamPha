import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const cacheDir = path.join(webDir, '.voice-cache');
const outTs = path.join(webDir, 'src', 'audio', 'voiceClips.generated.ts');
const VOICE_NAME = 'vi-VN-HoaiMyNeural';
const CACHE_VER = 'hoaimy-v2';

fs.mkdirSync(cacheDir, { recursive: true });

async function loadCatalog() {
  const result = await esbuild.build({
    entryPoints: [path.join(webDir, 'src', 'audio', 'voiceCatalog.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  const code = result.outputFiles[0].text;
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  const mod = await import(`data:text/javascript;base64,${b64}`);
  return mod.VOICE_CATALOG;
}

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
  throw new Error('Không tìm thấy ffmpeg.exe để nén âm thanh.');
}

async function synthesizeOnce(text) {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(VOICE_NAME, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);
    const chunks = [];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Edge TTS timeout')), 15000);
      audioStream.on('data', (d) => chunks.push(d));
      audioStream.on('end', () => {
        clearTimeout(timer);
        resolve();
      });
      audioStream.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    const buf = Buffer.concat(chunks);
    if (buf.length < 400) {
      throw new Error(`Audio too short (${buf.length} bytes)`);
    }
    return buf;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore
    }
  }
}

async function synthesizeWithRetry(text, maxAttempts = 12) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await synthesizeOnce(text);
    } catch (err) {
      lastErr = err;
      const waitMs = Math.min(1800, 220 + attempt * 140 + Math.floor(Math.random() * 180));
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastErr ?? new Error(`Failed after ${maxAttempts} attempts`);
}

function encodeNormalized(ffmpeg, rawFile, outFile) {
  execFileSync(
    ffmpeg,
    [
      '-y',
      '-i',
      rawFile,
      '-ac',
      '1',
      '-ar',
      '22050',
      '-b:a',
      '20k',
      '-af',
      'silenceremove=start_periods=1:start_threshold=-45dB,atempo=0.96,loudnorm=I=-15:TP=-1.5:LRA=11',
      outFile,
    ],
    { stdio: 'ignore' }
  );
}

async function main() {
  const catalog = await loadCatalog();
  const ffmpeg = findFfmpeg();
  console.log(`Tạo ${catalog.length} clip bằng ${VOICE_NAME} (cache: ${CACHE_VER})`);

  const tasks = [];
  const activeFiles = new Set();

  for (const spec of catalog) {
    const hash = crypto
      .createHash('sha1')
      .update(`${CACHE_VER}|${VOICE_NAME}|${spec.text}`)
      .digest('hex')
      .slice(0, 12);
    const filename = `${spec.id}_${CACHE_VER}_${hash}.mp3`;
    const cachedFile = path.join(cacheDir, filename);
    activeFiles.add(filename);
    if (!fs.existsSync(cachedFile) || fs.statSync(cachedFile).size < 250) {
      tasks.push({ ...spec, cachedFile });
    }
  }

  console.log(`Đã có cache: ${catalog.length - tasks.length}/${catalog.length}. Cần tạo mới: ${tasks.length}`);

  let doneCount = 0;
  const failed = [];
  let cursor = 0;
  const concurrency = 4;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const item = tasks[idx];
      const rawFile = `${item.cachedFile}.raw.mp3`;
      try {
        const rawBuf = await synthesizeWithRetry(item.text, 10);
        fs.writeFileSync(rawFile, rawBuf);
        encodeNormalized(ffmpeg, rawFile, item.cachedFile);
        if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile);
        doneCount++;
        if (doneCount % 15 === 0 || doneCount === tasks.length) {
          console.log(`Tiến độ HoaiMyNeural: ${doneCount}/${tasks.length}`);
        }
      } catch (err) {
        if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile);
        failed.push({ item, err });
        console.warn(`Tạm lỗi [${item.id}]: ${err.message}`);
      }
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  // Pass 2 sequentially for any stubborn drops
  if (failed.length > 0) {
    console.log(`Pass 2 cho ${failed.length} clip còn sót...`);
    const stillFailed = [];
    for (const f of failed) {
      const rawFile = `${f.item.cachedFile}.raw.mp3`;
      try {
        const rawBuf = await synthesizeWithRetry(f.item.text, 15);
        fs.writeFileSync(rawFile, rawBuf);
        encodeNormalized(ffmpeg, rawFile, f.item.cachedFile);
        if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile);
        doneCount++;
        console.log(`Pass 2 OK [${f.item.id}]`);
      } catch (err) {
        if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile);
        stillFailed.push({ id: f.item.id, text: f.item.text, error: err.message });
      }
    }
    if (stillFailed.length > 0) {
      console.error('Còn clip không tạo được bằng HoaiMyNeural:', stillFailed);
      process.exit(1);
    }
  }

  const clips = {};
  for (const spec of catalog) {
    const hash = crypto
      .createHash('sha1')
      .update(`${CACHE_VER}|${VOICE_NAME}|${spec.text}`)
      .digest('hex')
      .slice(0, 12);
    const cachedFile = path.join(cacheDir, `${spec.id}_${CACHE_VER}_${hash}.mp3`);
    const mp3 = fs.readFileSync(cachedFile);
    clips[spec.id] = `data:audio/mpeg;base64,${mp3.toString('base64')}`;
  }

  // Prune old cache files from previous Northern engine
  for (const name of fs.readdirSync(cacheDir)) {
    if (!activeFiles.has(name)) {
      try {
        fs.unlinkSync(path.join(cacheDir, name));
      } catch {
        // ignore
      }
    }
  }

  const header = `// Auto-generated by scripts/generate-voices.mjs (${VOICE_NAME} - Southern-leaning Vietnamese)\n`;
  const body = `export const VOICE_CLIPS: Record<string, string> = ${JSON.stringify(clips, null, 2)};\n`;
  fs.writeFileSync(outTs, header + body, 'utf8');

  const sizeKb = Math.round(fs.statSync(outTs).size / 1024);
  console.log(`Hoàn tất 100% ${VOICE_NAME}! Tạo mới ${doneCount} clip. File ${outTs} (${sizeKb} KB).`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Lỗi tạo giọng đọc:', err);
    process.exit(1);
  });
