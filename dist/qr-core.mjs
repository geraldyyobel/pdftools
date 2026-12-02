const loaded = new Map();
export function loadLibrary(name) {
  const libraries = { qr: ['qrcode', '/vendor/qrcode-generator.js'], scan: ['jsQR', '/vendor/jsQR.js'], barcode: ['JsBarcode', '/vendor/JsBarcode.code128.min.js'] };
  if (!Object.hasOwn(libraries, name)) return Promise.reject(Error('Library tidak dikenal.'));
  const [globalName, path] = libraries[name];
  if (globalThis[globalName]) return Promise.resolve(globalThis[globalName]);
  if (!loaded.has(name)) loaded.set(name, new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = path;
    script.onload = () => { if (globalThis[globalName]) resolve(globalThis[globalName]); else { loaded.delete(name); script.remove(); reject(Error('Library tidak dapat dijalankan.')); } };
    script.onerror = () => { loaded.delete(name); script.remove(); reject(Error('Komponen gagal dimuat. Coba lagi.')); };
    document.head.append(script);
  }));
  return loaded.get(name);
}
export function validateText(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Isi teks atau URL terlebih dahulu.');
  if (new TextEncoder().encode(value).length > 2000) throw Error('Isi QR terlalu panjang. Maksimal 2000 byte; kurangi teksnya.');
  return value;
}
export function wifiPayload({ ssid, password = '', security = 'WPA', hidden = false }) {
  if (typeof ssid !== 'string' || !ssid.length || new TextEncoder().encode(ssid).length > 32) throw Error('Nama WiFi harus berisi 1–32 byte.');
  if (!['WPA', 'WEP', 'nopass'].includes(security)) throw Error('Jenis keamanan WiFi tidak didukung.');
  if (security !== 'nopass' && !password) throw Error('Isi password WiFi.');
  const escape = value => value.replace(/[\\;,:\"]/g, '\\$&');
  return validateText(`WIFI:T:${security};S:${escape(ssid)};P:${security === 'nopass' ? '' : escape(password)};H:${hidden ? 'true' : 'false'};;`);
}
export function whatsappPayload(phone, message = '') {
  if (typeof phone !== 'string' || !/^\+?[0-9 ()-]+$/.test(phone.trim())) throw Error('Masukkan nomor WhatsApp dengan kode negara, contoh +6281234567890.');
  const digits = phone.replace(/[^0-9]/g, '');
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) throw Error('Gunakan nomor internasional 8–15 digit, tanpa angka 0 di depan. Contoh: 6281234567890.');
  return validateText(`https://wa.me/${digits}${message ? '?text=' + encodeURIComponent(message) : ''}`);
}
export function inventoryCode(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 80 || !/^[\x20-\x7e]+$/.test(value)) throw Error('Kode barang harus 1–80 karakter ASCII: huruf, angka, atau simbol biasa.');
  return value;
}
export function safeWebURL(value) { try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; } }
export function canvasBlob(canvas) { return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Gambar gagal dibuat.')), 'image/png')); }
export async function createQRCode(value, size = 512) {
  validateText(value);
  if (![256,512,1024].includes(size)) throw Error('Ukuran QR tidak valid.');
  const qrFactory = await loadLibrary('qr'); qrFactory.stringToBytes = text => [...new TextEncoder().encode(text)];
  const qr = qrFactory(0, 'M'); qr.addData(value, 'Byte'); qr.make();
  const count = qr.getModuleCount(), edge = count + 8, scale = Math.max(1, Math.floor(size / edge)), width = edge * scale;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = width;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, width); ctx.fillStyle = '#000000';
  let path = '';
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) if (qr.isDark(y, x)) { ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale); path += `M${x + 4} ${y + 4}h1v1h-1z`; }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="0 0 ${edge} ${edge}" shape-rendering="crispEdges"><rect width="${edge}" height="${edge}" fill="white"/><path d="${path}" fill="black"/></svg>`;
  return { png: await canvasBlob(canvas), svg: new Blob([svg], { type: 'image/svg+xml' }), width, height: width };
}
export async function createBarcode(value) {
  inventoryCode(value); const barcode = await loadLibrary('barcode');
  const options = { format: 'CODE128', displayValue: true, fontSize: 20, height: 100, width: 2, margin: 24, background: '#ffffff', lineColor: '#000000' };
  const canvas = document.createElement('canvas'); barcode(canvas, value, options);
  const svgNode = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); barcode(svgNode, value, options);
  const svg = new XMLSerializer().serializeToString(svgNode);
  return { png: await canvasBlob(canvas), svg: new Blob([svg], { type: 'image/svg+xml' }), width: canvas.width, height: canvas.height };
}
export async function readQRCode(bitmap) {
  const scan = await loadLibrary('scan');
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
  for (const limit of [2048, 1024, 512]) {
    const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height)); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height); const result = scan(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' });
    if (result) return result.data;
    if (scale === 1) break;
  }
  throw Error('QR tidak ditemukan. Gunakan gambar yang tajam, utuh, dan memiliki ruang putih di sekeliling QR.');
}
