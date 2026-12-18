// Scan struk pakai kamera: foto -> teks (Tesseract, jalan di HP, tanpa AI) -> nama toko + total.
import { parseReceipt } from './receipt.js';

const BASE = new URL('../vendor/tesseract/', import.meta.url).href;
let workerPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Gagal memuat pembaca struk'));
    document.head.appendChild(s);
  });
}

async function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      if (!window.Tesseract) await loadScript(`${BASE}tesseract.min.js`);
      return window.Tesseract.createWorker('ind+eng', 1, {
        workerPath: `${BASE}worker.min.js`,
        corePath: `${BASE}core/`,
        langPath: `${BASE}lang/`,
        gzip: true,
        cacheMethod: 'write',
        logger: (m) => onProgress?.(m),
      });
    })().catch((e) => { workerPromise = null; throw e; });
  }
  return workerPromise;
}

// Perkecil foto dan jadikan hitam-putih kontras supaya lebih cepat dan akurat.
async function prepare(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d');
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  // Screenshot mode gelap (teks terang di latar gelap): dibalik supaya teks jadi gelap.
  let sum = 0;
  for (let i = 0; i < d.length; i += 400) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const invert = sum / (d.length / 400) < 110;
  for (let i = 0; i < d.length; i += 4) {
    let g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (invert) g = 255 - g;
    const v = Math.max(0, Math.min(255, (g - 128) * 1.5 + 128));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export async function scanReceipt(file, onProgress) {
  onProgress?.({ status: 'menyiapkan', progress: 0 });
  const [worker, canvas] = await Promise.all([getWorker(onProgress), prepare(file)]);
  const { data } = await worker.recognize(canvas);
  return { ...parseReceipt(data.text), text: data.text };
}
