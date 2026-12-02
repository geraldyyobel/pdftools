import { prepareInput, maskPixels } from './background-core.mjs';
let sessionPromise;
async function getSession() {
  if (!sessionPromise) sessionPromise = (async () => {
    const ort = await import('./vendor/background/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.wasmPaths = new URL('./vendor/background/', import.meta.url).href;
    const response = await fetch(new URL('./vendor/background/u2netp.onnx', import.meta.url));
    if (!response.ok) throw Error('Model AI gagal dimuat. Periksa koneksi dan coba lagi.');
    const session = await ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    return { ort, session };
  })().catch(error => { sessionPromise = undefined; throw error; });
  return sessionPromise;
}
self.onmessage = async ({ data }) => {
  const { id, blob } = data;
  let bitmap, source, small, mask, outputs;
  const progress = text => self.postMessage({ id, progress: text });
  try {
    if (typeof OffscreenCanvas !== 'function') throw Error('Browser ini belum mendukung fitur ini. Gunakan browser versi terbaru.');
    progress('Memuat AI di perangkat… Penggunaan pertama memuat sekitar 16 MB.');
    const { ort, session } = await getSession();
    bitmap = await createImageBitmap(blob);
    if (!bitmap.width || !bitmap.height || Math.max(bitmap.width, bitmap.height) > 2048) throw Error('Dimensi gambar terlalu besar untuk AI.');
    progress('Memisahkan objek dari background…');
    small = new OffscreenCanvas(320, 320);
    const smallContext = small.getContext('2d', { willReadFrequently: true });
    smallContext.fillStyle = '#fff'; smallContext.fillRect(0, 0, 320, 320); smallContext.drawImage(bitmap, 0, 0, 320, 320);
    const tensor = new ort.Tensor('float32', prepareInput(smallContext.getImageData(0, 0, 320, 320).data), [1, 3, 320, 320]);
    try { outputs = await session.run({ [session.inputNames[0]]: tensor }); } finally { tensor.dispose(); }
    const prediction = outputs[session.outputNames[0]].data;
    mask = new OffscreenCanvas(320, 320);
    mask.getContext('2d').putImageData(new ImageData(maskPixels(prediction), 320, 320), 0, 0);
    source = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = source.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    context.globalCompositeOperation = 'destination-in'; context.imageSmoothingQuality = 'high';
    context.drawImage(mask, 0, 0, bitmap.width, bitmap.height);
    const result = await source.convertToBlob({ type: 'image/png' });
    self.postMessage({ id, result });
  } catch (error) { self.postMessage({ id, error: error.message || 'Background gagal dihapus. Coba foto lain atau browser terbaru.' }); }
  finally { bitmap?.close(); if (outputs) Object.values(outputs).forEach(output => output.dispose()); for (const canvas of [source, small, mask]) if (canvas) { canvas.width = 1; canvas.height = 1; } }
};
