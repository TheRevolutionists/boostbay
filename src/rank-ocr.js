import { createWorker, OEM, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import { rankImageColumns, ranksFromText } from './rank-import.js';

async function prepareRankImage(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(2, 2700 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    let sampled = 0;
    for (let index = 0; index < image.data.length; index += 404) {
      if (image.data[index + 1] < 125) dark++;
      sampled++;
    }
    if (dark < sampled * .55) return { original: canvas, contrast: canvas, dark: false };
    const contrast = document.createElement('canvas');
    contrast.width = canvas.width;
    contrast.height = canvas.height;
    thresholdText(image, 142);
    contrast.getContext('2d', { alpha: false }).putImageData(image, 0, 0);
    return { original: canvas, contrast, dark: true };
  } finally {
    bitmap.close();
  }
}

function thresholdText(image, threshold) {
  for (let index = 0; index < image.data.length; index += 4) {
    const r = image.data[index];
    const g = image.data[index + 1];
    const b = image.data[index + 2];
    const value = Math.max(r, g, b) >= threshold && Math.min(r, g, b) >= 60 ? 0 : 255;
    image.data[index] = image.data[index + 1] = image.data[index + 2] = value;
  }
}

async function readMetric(worker, canvas, metric, dark) {
  const width = Math.min(metric.right, canvas.width) - metric.left;
  const height = Math.min(metric.bottom, canvas.height) - metric.top;
  if (width < 8 || height < 8 || metric.top < 0) return null;
  const strip = document.createElement('canvas');
  strip.width = width;
  strip.height = height;
  const stripContext = strip.getContext('2d', { alpha: false, willReadFrequently: true });
  stripContext.drawImage(canvas, metric.left, metric.top, width, height, 0, 0, width, height);
  const image = stripContext.getImageData(0, 0, width, height);
  if (dark) thresholdText(image, 170);
  stripContext.putImageData(image, 0, 0);
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (image.data[(y * width + x) * 4 + 1] >= 100) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (right - left < 3 || bottom - top < 5) return null;
  async function scan(from, to) {
    const crop = document.createElement('canvas');
    crop.width = (to - from) * 2 + 24;
    crop.height = (bottom - top) * 2 + 24;
    const context = crop.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, crop.width, crop.height);
    context.drawImage(strip, from, top, to - from, bottom - top, 12, 12, crop.width - 24, crop.height - 24);
    const { data } = await worker.recognize(crop);
    return data.confidence >= 45 ? data.text.replace(/[\s,]/g, '') : '';
  }

  const value = await scan(left, right);
  if (/^\d{1,6}$/.test(value)) return Number(value);
  const groups = [];
  let first = null;
  for (let x = left; x <= right; x++) {
    let ink = false;
    if (x < right) {
      for (let y = top; y < bottom && !ink; y++) ink = image.data[(y * width + x) * 4 + 1] < 100;
    }
    if (ink) first ??= x;
    else if (first !== null) {
      if (x - first >= 2) groups.push([first, x]);
      first = null;
    }
  }
  if (groups.length < 2 || groups.length > 6) return null;
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_CHAR });
  try {
    const digits = [];
    for (const [from, to] of groups) {
      const digit = await scan(from, to);
      if (!/^\d$/.test(digit)) return null;
      digits.push(digit);
    }
    return Number(digits.join(''));
  } finally {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_WORD });
  }
}

function readLines(data) {
  return (data.blocks || []).flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines).map((line) => ({
      text: line.text.trim(), left: line.bbox.x0, right: line.bbox.x1, top: line.bbox.y0, bottom: line.bbox.y1,
    })).filter((line) => line.text);
}

export async function readRankScreenshot(file, status = () => {}) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG, or WebP screenshot under 20 MB.');
  }
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath, corePath, langPath: new URL('./ocr/', document.baseURI).href.replace(/\/$/, ''),
    workerBlobURL: false,
    logger: (message) => {
      if (message.status === 'recognizing text') status(`Reading ranks… ${Math.round(message.progress * 100)}%`);
    },
  });
  try {
    const { original, contrast, dark } = await prepareRankImage(file);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await worker.recognize(contrast, {}, { blocks: true, text: true });
    const lines = readLines(data);
    const columns = rankImageColumns(lines);
    if (!columns.length) return ranksFromText(data.text);
    if (dark) {
      const raw = await worker.recognize(original, {}, { blocks: true, text: true });
      for (const { rank } of rankImageColumns(readLines(raw.data), lines)) {
        const found = columns.find((entry) => entry.rank.playlist === rank.playlist)?.rank;
        if (found) {
          found.rank = rank.rank;
          if (rank.division) found.division = rank.division;
        }
      }
    }
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_WORD, tessedit_char_whitelist: '0123456789,' });
    for (const { rank, metrics } of columns) {
      for (const metric of metrics) {
        const value = await readMetric(worker, original, metric, dark);
        if (value !== null) rank[metric.field] = value;
      }
    }
    return columns.map(({ rank }) => rank);
  } finally {
    await worker.terminate();
  }
}
