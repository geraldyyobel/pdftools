import { loadPdf, processPdfs } from './pdf-core.mjs';
self.onmessage = async ({ data }) => {
  const { id, action, payload } = data;
  try {
    if (action === 'inspect') {
      const doc = await loadPdf(await payload.file.arrayBuffer());
      self.postMessage({ id, result: { pageCount: doc.getPageCount() } });
    } else if (action === 'process') {
      const buffers = [];
      for (const file of payload.files) buffers.push(await file.arrayBuffer());
      let result;
      if (payload.mode === 'compress') {
        if (buffers.length !== 1) throw new Error('Pilih satu PDF untuk dikompres.');
        const { compressPdf } = await import('./pdf-compress.mjs');
        result = await compressPdf(buffers[0], payload.targetPercent, progress => self.postMessage({ id, progress }));
      } else result = await processPdfs({ ...payload, buffers });
      self.postMessage({ id, result }, [result.bytes.buffer]);
    } else throw new Error('Permintaan tidak dikenal.');
  } catch (error) { self.postMessage({ id, error: error.message || 'PDF gagal diproses. Coba file yang lebih kecil.' }); }
};
