import { PDFDocument, degrees } from './vendor/pdf-lib.min.mjs';

export function parsePages(value, count) {
  if (!Number.isInteger(count) || count < 1) throw new Error('PDF tidak memiliki halaman.');
  if (typeof value !== 'string' || !value.trim()) throw new Error('Isi nomor halaman yang ingin diambil.');
  const result = new Set();
  for (const part of value.replace(/[–—]/g, '-').split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Gunakan nomor halaman atau rentang, misalnya 1, 3–5, 8.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < 1) throw new Error('Nomor halaman dimulai dari 1.');
    if (start > count || end > count) throw new Error(`PDF ini hanya memiliki ${count} halaman. Pilih halaman 1–${count}.`);
    if (end < start) throw new Error('Tulis rentang dari kecil ke besar, misalnya 2–5.');
    for (let page = start; page <= end; page++) result.add(page - 1);
  }
  return [...result];
}

export async function loadPdf(bytes) {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    if (!doc.getPageCount()) throw new Error('PDF tidak memiliki halaman.');
    return doc;
  } catch (error) {
    if (/encrypt|password/i.test(error.message)) throw new Error('PDF dilindungi kata sandi. Gunakan salinan tanpa perlindungan kata sandi.');
    if (error.message === 'PDF tidak memiliki halaman.') throw error;
    throw new Error('PDF tidak dapat dibaca. File mungkin rusak atau bukan PDF yang valid.');
  }
}

export async function processPdfs({ mode, buffers, pages = '', rotation = 90 }) {
  if (!['merge', 'extract', 'rotate'].includes(mode)) throw new Error('Alat PDF tidak dikenal.');
  if (!Array.isArray(buffers) || !buffers.length) throw new Error('Pilih file PDF terlebih dahulu.');
  if (mode === 'merge' && buffers.length < 2) throw new Error('Pilih minimal 2 file PDF.');
  if (mode !== 'merge' && buffers.length !== 1) throw new Error('Gunakan satu file PDF untuk alat ini.');
  let output;
  if (mode === 'merge') {
    output = await PDFDocument.create();
    for (const buffer of buffers) {
      const source = await loadPdf(buffer);
      const copied = await output.copyPages(source, source.getPageIndices());
      copied.forEach(page => output.addPage(page));
    }
  } else {
    const source = await loadPdf(buffers[0]);
    if (mode === 'extract') {
      const indices = parsePages(pages, source.getPageCount());
      output = await PDFDocument.create();
      const copied = await output.copyPages(source, indices);
      copied.forEach(page => output.addPage(page));
    } else {
      if (![90, 180, 270].includes(rotation)) throw new Error('Pilih putaran 90°, 180°, atau 270°.');
      source.getPages().forEach(page => page.setRotation(degrees((page.getRotation().angle + rotation) % 360)));
      output = source;
    }
  }
  return { bytes: await output.save(), pageCount: output.getPageCount() };
}
