import { PDFRawStream, PDFName, PDFNumber, PDFDict } from './vendor/pdf-lib.min.mjs';
import { loadPdf } from './pdf-core.mjs';

const name = PDFName.of;
const lookup = (dict, key) => dict.lookup(name(key));
const number = (dict, key, fallback) => { const value = lookup(dict, key); return value instanceof PDFNumber ? value.asNumber() : fallback; };
const saveOptions = { useObjectStreams: true, updateFieldAppearances: false, addDefaultPage: false };
const MAX_PIXELS = 16_000_000;

// Read JPEG frame data and remove EXIF/ICC metadata before browser decoding.
// PDF DeviceRGB/DeviceGray images do not use EXIF display orientation.
export function jpegInfo(bytes, stripMetadata = false) {
  if (bytes[0] !== 255 || bytes[1] !== 216) throw new Error('JPEG tidak valid.');
  const parts = [bytes.subarray(0, 2)];
  let position = 2, info;
  while (position < bytes.length) {
    const start = position;
    if (bytes[position++] !== 255) throw new Error('Penanda JPEG tidak valid.');
    while (bytes[position] === 255) position++;
    const marker = bytes[position++];
    if (marker === 0xda || marker === 0xd9) { parts.push(bytes.subarray(start)); break; }
    if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7) { parts.push(bytes.subarray(start, position)); continue; }
    const length = bytes[position] * 256 + bytes[position + 1];
    if (length < 2 || position + length > bytes.length) throw new Error('Panjang JPEG tidak valid.');
    if ([0xc0, 0xc1, 0xc2].includes(marker)) info = { bits: bytes[position + 2], height: bytes[position + 3] * 256 + bytes[position + 4], width: bytes[position + 5] * 256 + bytes[position + 6], components: bytes[position + 7] };
    if (!stripMetadata || marker !== 0xe1 && marker !== 0xe2) parts.push(bytes.subarray(start, position + length));
    position += length;
  }
  if (!info || info.bits !== 8 || ![1, 3].includes(info.components) || !info.width || !info.height) throw new Error('Format JPEG belum didukung.');
  return { ...info, parts };
}

export function undoPredictor(bytes, width, height, channels, predictor = 1) {
  const stride = width * channels;
  if (predictor === 1) { if (bytes.length !== stride * height) throw new Error('Ukuran bitmap tidak cocok.'); return bytes; }
  if (predictor === 2) {
    if (bytes.length !== stride * height) throw new Error('Ukuran bitmap tidak cocok.');
    const output = bytes.slice();
    for (let y = 0; y < height; y++) for (let x = channels; x < stride; x++) output[y * stride + x] = (output[y * stride + x] + output[y * stride + x - channels]) & 255;
    return output;
  }
  if (predictor < 10 || predictor > 15 || bytes.length !== (stride + 1) * height) throw new Error('Prediktor bitmap belum didukung.');
  const output = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = bytes[y * (stride + 1)];
    if (filter > 4) throw new Error('Filter bitmap tidak valid.');
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? output[y * stride + x - channels] : 0;
      const up = y ? output[(y - 1) * stride + x] : 0;
      const corner = y && x >= channels ? output[(y - 1) * stride + x - channels] : 0;
      let prediction = 0;
      if (filter === 1) prediction = left;
      if (filter === 2) prediction = up;
      if (filter === 3) prediction = Math.floor((left + up) / 2);
      if (filter === 4) { const p = left + up - corner, a = Math.abs(p - left), b = Math.abs(p - up), c = Math.abs(p - corner); prediction = a <= b && a <= c ? left : b <= c ? up : corner; }
      output[y * stride + x] = (bytes[y * (stride + 1) + x + 1] + prediction) & 255;
    }
  }
  return output;
}

async function inflateBounded(bytes, maximum) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > maximum) { await reader.cancel(); throw new Error('Bitmap melebihi batas.'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}

async function decodeImage(image) {
  const { stream, width, height, channels, filter } = image;
  if (filter === '/DCTDecode') {
    const info = jpegInfo(stream.getContents(), true);
    if (info.width !== width || info.height !== height || info.components !== channels) throw new Error('Dimensi JPEG tidak cocok.');
    return createImageBitmap(new Blob(info.parts, { type: 'image/jpeg' }), { colorSpaceConversion: 'none' });
  }
  const params = lookup(stream.dict, 'DecodeParms');
  if (params && !(params instanceof PDFDict)) throw new Error('Parameter bitmap belum didukung.');
  const predictor = params ? number(params, 'Predictor', 1) : 1;
  if (predictor !== 1 && (number(params, 'Columns', 1) !== width || number(params, 'Colors', 1) !== channels || number(params, 'BitsPerComponent', 8) !== 8)) throw new Error('Parameter prediktor tidak cocok.');
  const inflated = await inflateBounded(stream.getContents(), (width * channels + 1) * height);
  const pixels = undoPredictor(inflated, width, height, channels, predictor);
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    rgba[pixel * 4] = pixels[pixel * channels];
    rgba[pixel * 4 + 1] = pixels[pixel * channels + (channels === 3 ? 1 : 0)];
    rgba[pixel * 4 + 2] = pixels[pixel * channels + (channels === 3 ? 2 : 0)];
    rgba[pixel * 4 + 3] = 255;
  }
  return createImageBitmap(new ImageData(rgba, width, height));
}

export function collectImages(doc) {
  const objects = doc.context.enumerateIndirectObjects();
  const masks = new Set();
  let softMaskGroup = false;
  for (const [, object] of objects) {
    const dict = object instanceof PDFRawStream ? object.dict : object instanceof PDFDict ? object : null;
    if (!dict) continue;
    if (String(lookup(dict, 'FT')) === '/Sig' || String(lookup(dict, 'Type')) === '/Sig' || dict.has(name('ByteRange'))) throw new Error('PDF bertanda tangan digital tidak dikompres agar tanda tangannya tidak berubah. Gunakan salinan tanpa tanda tangan.');
    for (const key of ['SMask', 'Mask']) {
      const mask = lookup(dict, key);
      if (mask instanceof PDFRawStream) masks.add(mask);
      if (key === 'SMask' && mask instanceof PDFDict) softMaskGroup = true;
    }
  }
  if (softMaskGroup) return [];
  return objects.flatMap(([ref, stream]) => {
    if (!(stream instanceof PDFRawStream) || String(lookup(stream.dict, 'Subtype')) !== '/Image' || masks.has(stream)) return [];
    const dict = stream.dict, color = String(lookup(dict, 'ColorSpace')), filter = String(lookup(dict, 'Filter'));
    const width = number(dict, 'Width', 0), height = number(dict, 'Height', 0);
    if (!['/DeviceRGB', '/DeviceGray'].includes(color) || !['/DCTDecode', '/FlateDecode'].includes(filter) || number(dict, 'BitsPerComponent', 0) !== 8) return [];
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width * height > MAX_PIXELS || stream.getContentsSize() < 1024) return [];
    if (['SMask', 'Mask', 'ImageMask', 'Decode', 'SMaskInData', 'F', 'Alternates'].some(key => dict.has(name(key))) || filter === '/DCTDecode' && dict.has(name('DecodeParms'))) return [];
    return [{ ref, stream, width, height, channels: color === '/DeviceRGB' ? 3 : 1, filter, bestSize: stream.getContentsSize() }];
  });
}

export async function compressPdf(bytes, targetPercent, onProgress = () => {}) {
  if (!Number.isInteger(targetPercent) || targetPercent < 1 || targetPercent > 90) throw new Error('Pilih persentase bulat antara 1 dan 90.');
  const source = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const originalBytes = source.length, targetBytes = Math.floor(originalBytes * (1 - targetPercent / 100));
  const doc = await loadPdf(source);
  const images = collectImages(doc);
  let best = source;
  const optimized = await doc.save(saveOptions);
  if (optimized.length < best.length) best = optimized;
  const presets = [{ quality: .86, scale: 1 }, { quality: .7, scale: 1 }, { quality: .52, scale: .85 }, { quality: .36, scale: .65 }, { quality: .23, scale: .45 }];
  const supported = typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function';
  if (best.length > targetBytes && images.length && !supported) throw new Error('Browser ini belum mendukung kompresi gambar. Coba browser versi terbaru.');
  for (let attempt = 0; best.length > targetBytes && images.length && attempt < presets.length; attempt++) {
    const preset = presets[attempt];
    let changed = false;
    for (let index = 0; index < images.length; index++) {
      const item = images[index];
      if (item.unsupported) continue;
      onProgress(`Mengompres gambar ${index + 1}/${images.length} · percobaan ${attempt + 1}/${presets.length}…`);
      let bitmap, canvas;
      try {
        bitmap = await decodeImage(item);
        const width = Math.max(1, Math.round(item.width * preset.scale)), height = Math.max(1, Math.round(item.height * preset.scale));
        canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas tidak tersedia.');
        context.imageSmoothingQuality = 'high';
        context.drawImage(bitmap, 0, 0, width, height);
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: preset.quality });
        if (blob.type !== 'image/jpeg') throw new Error('Encoder JPEG tidak tersedia.');
        const encoded = new Uint8Array(await blob.arrayBuffer());
        if (encoded.length >= item.bestSize) continue;
        const info = jpegInfo(encoded);
        const dict = item.stream.dict.clone(doc.context);
        for (const key of ['DecodeParms', 'Decode', 'DL']) dict.delete(name(key));
        dict.set(name('Width'), PDFNumber.of(info.width)); dict.set(name('Height'), PDFNumber.of(info.height));
        dict.set(name('ColorSpace'), name(info.components === 1 ? 'DeviceGray' : 'DeviceRGB'));
        dict.set(name('BitsPerComponent'), PDFNumber.of(8)); dict.set(name('Filter'), name('DCTDecode'));
        doc.context.assign(item.ref, PDFRawStream.of(dict, encoded));
        item.bestSize = encoded.length;
        changed = true;
      } catch { item.unsupported = true; }
      finally { bitmap?.close(); if (canvas) { canvas.width = 1; canvas.height = 1; } }
    }
    if (changed) { const candidate = await doc.save(saveOptions); if (candidate.length < best.length) best = candidate; }
  }
  const reductionPercent = Math.max(0, (1 - best.length / originalBytes) * 100);
  return { bytes: best, pageCount: doc.getPageCount(), originalBytes, reductionPercent, reduced: best.length < originalBytes, targetPercent, targetMet: best.length <= targetBytes };
}
