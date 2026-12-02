export function prepareInput(rgba, size = 320) {
  if (rgba.length !== size * size * 4) throw Error('Dimensi input AI tidak sesuai.');
  let maximum = 1;
  for (let i = 0; i < rgba.length; i += 4) maximum = Math.max(maximum, rgba[i], rgba[i + 1], rgba[i + 2]);
  const mean = [.485, .456, .406], std = [.229, .224, .225], plane = size * size;
  const tensor = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) tensor[c * plane + i] = (rgba[i * 4 + c] / maximum - mean[c]) / std[c];
  return tensor;
}

export function maskPixels(prediction, size = 320) {
  if (prediction.length !== size * size) throw Error('Mask AI tidak sesuai dengan gambar.');
  let min = Infinity, max = -Infinity;
  for (const value of prediction) { if (!Number.isFinite(value)) throw Error('AI menghasilkan mask yang tidak valid.'); min = Math.min(min, value); max = Math.max(max, value); }
  if (max - min < 1e-6) throw Error('Objek tidak terdeteksi dengan jelas. Coba foto dengan objek dan latar yang lebih berbeda.');
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < prediction.length; i++) { rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = 255; rgba[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, (prediction[i] - min) / (max - min))) * 255); }
  return rgba;
}

export function coverRect(sourceWidth, sourceHeight, width, height) {
  if (![sourceWidth, sourceHeight, width, height].every(n => Number.isFinite(n) && n > 0)) throw Error('Dimensi background tidak valid.');
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  return { x: (width - sourceWidth * scale) / 2, y: (height - sourceHeight * scale) / 2, width: sourceWidth * scale, height: sourceHeight * scale };
}

export async function composeBackground(cutout, { type = 'transparent', color = '#ffffff', background } = {}) {
  if (!['transparent', 'color', 'image'].includes(type)) throw Error('Jenis background tidak valid.');
  if (type === 'image' && !background) throw Error('Pilih gambar background terlebih dahulu.');
  if (type === 'color' && !/^#[0-9a-f]{6}$/i.test(color)) throw Error('Warna background tidak valid.');
  const canvas = document.createElement('canvas'); canvas.width = cutout.width; canvas.height = cutout.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Browser tidak mendukung pemrosesan gambar.');
  try {
    if (type === 'color') { ctx.fillStyle = color; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    if (type === 'image') { const rect = coverRect(background.width, background.height, canvas.width, canvas.height); ctx.drawImage(background, rect.x, rect.y, rect.width, rect.height); }
    ctx.drawImage(cutout, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob || blob.type !== 'image/png') throw Error('Gambar hasil gagal dibuat.');
    return blob;
  } finally { canvas.width = 1; canvas.height = 1; }
}
