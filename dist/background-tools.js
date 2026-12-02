import './image-tools.js';
import { decodeImage, encodeImage } from './image-core.mjs';
import { composeBackground } from './background-core.mjs';
const $ = id => document.getElementById(id);
const main = document.querySelector('main'), previousPanels = [...main.children];
const panel = document.createElement('section'); panel.className = 'image-workspace bg-workspace'; panel.hidden = true; main.append(panel);
panel.innerHTML = `<div class="heading-row"><div><p class="eyebrow accent">RUANG KERJA GAMBAR</p><h1>Hapus background<span>.</span></h1><p class="description">Pisahkan objek, lalu pilih latar yang kamu mau.</p></div></div><section class="workspace"><div class="workspace-head"><h2>Foto objek</h2><span id="bg-summary">Belum ada gambar</span></div><div class="workspace-content"><div class="dropzone" id="bg-drop"><div class="upload-icon"><svg><use href="#i-file"/></svg></div><h3>Letakkan foto di sini</h3><p>JPG, PNG, WEBP, atau HEIC</p><button class="button primary" id="bg-pick">Pilih foto</button><span class="file-limit">Maks. 30 MB · Hasil maksimal 2048 px pada sisi terpanjang</span></div><input type="file" id="bg-input" accept=".jpg,.jpeg,.png,.webp,.heic,.heif" hidden><div class="bg-preview" id="bg-preview" hidden><img id="bg-preview-image" alt="Pratinjau foto"><div class="bg-preview-caption"><span id="bg-preview-label">Foto asli</span><button class="text-button" id="bg-replace">Ganti foto</button></div></div><div class="options bg-options"><fieldset><legend>Background hasil</legend><div class="bg-choices"><label><input type="radio" name="bg-type" value="transparent" checked>Transparan</label><label><input type="radio" name="bg-type" value="color">Warna</label><label><input type="radio" name="bg-type" value="image">Gambar</label></div></fieldset><div id="bg-color-options" hidden><label for="bg-color">Pilih warna</label><div class="bg-color-row"><input type="color" id="bg-color" value="#ffffff"><input type="text" id="bg-hex" aria-label="Kode warna HEX" value="#ffffff" maxlength="7" placeholder="#ffffff" spellcheck="false"></div><div class="bg-swatches" aria-label="Warna cepat">${['#ffffff','#000000','#e54b2b','#426b35','#2563eb','#f5c74c'].map(color => `<button type="button" data-bg-color="${color}" aria-label="Warna ${color}" style="--swatch:${color}"></button>`).join('')}</div></div><div id="bg-image-options" hidden><label for="bg-background-input">Gambar background</label><input type="file" id="bg-background-input" accept=".jpg,.jpeg,.png,.webp,.heic,.heif"><p id="bg-background-name">Pilih gambar dari perangkatmu.</p><p>Background diisi penuh dan dipotong dari tengah sesuai rasio foto objek.</p></div><p>Hasil diunduh sebagai PNG. Tepi rambut, objek transparan, atau latar yang mirip objek mungkin perlu diperiksa ulang.</p><p class="bg-ai-note">AI dimuat saat pertama dipakai (sekitar 16 MB). Foto tidak diunggah. Proses bisa lebih lama pada perangkat dengan spesifikasi rendah.</p></div><div id="bg-status" role="status" aria-live="polite" hidden></div><div id="bg-result" class="bg-result" hidden><strong id="bg-result-title">Hasil siap.</strong><p id="bg-result-info"></p><a class="button image-download" id="bg-download">Unduh PNG</a></div></div><div class="workspace-bottom"><span id="bg-hint">Pilih foto dengan objek yang terlihat jelas.</span><div class="bg-actions"><button class="text-button" id="bg-cancel" hidden>Batalkan</button><button class="button primary" id="bg-process" disabled>Hapus background</button></div></div></section><div class="below-workspace"><span><svg><use href="#i-shield"/></svg>File diproses di perangkatmu.</span><button class="text-button" id="bg-reset">Mulai ulang</button></div>`;
let source, cutout, background, backgroundName = '', sourceName = '', sourceURL, outputURL, worker, task, busy = false, sequence = 0, composition = 0;
function message(text = '', error = false) { $('bg-status').textContent = text; $('bg-status').hidden = !text; $('bg-status').className = error ? 'image-error' : 'image-status'; }
function type() { return panel.querySelector('input[name="bg-type"]:checked').value; }
function clearOutput() { composition++; if (outputURL) URL.revokeObjectURL(outputURL); outputURL = undefined; $('bg-result').hidden = true; $('bg-download').removeAttribute('href'); }
function updateAvailability() { $('bg-process').disabled = busy || !source || (type() === 'image' && !background) || (type() === 'color' && !/^#[0-9a-f]{6}$/i.test($('bg-hex').value)); }
function setBusy(value, cancellable = false) { busy = value; document.querySelectorAll('.nav-tool').forEach(button => button.disabled = value); panel.querySelectorAll('button,input').forEach(el => el.disabled = value); $('bg-cancel').hidden = !cancellable; $('bg-cancel').disabled = false; panel.setAttribute('aria-busy', String(value)); updateAvailability(); }
function showSource() { if (sourceURL) { $('bg-preview-image').src = sourceURL; $('bg-preview-image').alt = 'Foto asli sebelum background dihapus'; $('bg-preview-label').textContent = 'Foto asli'; } }
async function compose() {
  clearOutput(); const version = composition;
  if (!cutout) { showSource(); return; }
  try {
    const blob = await composeBackground(cutout, { type: type(), color: $('bg-hex').value, background });
    if (version !== composition) return;
    outputURL = URL.createObjectURL(blob);
    $('bg-preview-image').src = outputURL; $('bg-preview-image').alt = 'Hasil background ' + (type() === 'transparent' ? 'transparan' : type() === 'color' ? 'warna solid' : 'gambar pengganti'); $('bg-preview-label').textContent = 'Hasil · ' + (type() === 'transparent' ? 'Transparan' : type() === 'color' ? 'Warna' : 'Gambar');
    $('bg-download').href = outputURL; $('bg-download').download = `${sourceName.replace(/\.[^.]+$/, '')}-background.png`;
    $('bg-result-info').textContent = `${cutout.width} × ${cutout.height} px · ${(blob.size / 1024).toFixed(1)} KB · PNG`;
    $('bg-result-title').textContent = 'Hasil siap. Periksa tepi objek sebelum mengunduh.'; $('bg-result').hidden = false;
  } catch (error) { if (version === composition) { showSource(); message(error.message, true); } }
}
function optionsChanged() { $('bg-color-options').hidden = type() !== 'color'; $('bg-image-options').hidden = type() !== 'image'; message(); updateAvailability(); void compose(); }
async function loadSource(file) {
  if (busy || !file) return;
  if (!/\.(jpe?g|png|webp|hei[cf])$/i.test(file.name)) { message('Gunakan JPG, PNG, WEBP, atau HEIC.', true); return; }
  setBusy(true); message('Membaca foto…'); let bitmap;
  try {
    bitmap = await decodeImage(file);
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const output = await encodeImage(bitmap, { format: 'png', width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale)) });
    cutout?.close(); cutout = undefined; clearOutput();
    source = output.blob; sourceName = file.name;
    if (sourceURL) URL.revokeObjectURL(sourceURL); sourceURL = URL.createObjectURL(source);
    $('bg-drop').hidden = true; $('bg-preview').hidden = false; showSource();
    $('bg-summary').textContent = `${output.width} × ${output.height} px`;
    $('bg-hint').textContent = scale < 1 ? `Foto disesuaikan menjadi ${output.width} × ${output.height} px untuk pemrosesan di perangkat.` : 'Pilih latar, lalu hapus background.';
    message();
  } catch (error) { message(error.message, true); }
  finally { bitmap?.close(); setBusy(false); $('bg-input').value = ''; }
}
function runRemoval() {
  if (!worker) {
    worker = new Worker(new URL('./background-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if (!task || task.id !== data.id) return; if (data.progress) { message(data.progress); return; } const current = task; task = undefined; data.error ? current.reject(Error(data.error)) : current.resolve(data.result); };
    worker.onerror = () => { const current = task; task = undefined; worker?.terminate(); worker = undefined; current?.reject(Error('AI tidak dapat dijalankan. Coba lagi dengan browser terbaru atau foto lebih kecil.')); };
  }
  return new Promise((resolve, reject) => { const id = ++sequence; const timer = setTimeout(() => cancel('Proses melewati batas waktu. Coba foto lain atau perangkat yang lebih cepat.'), 180000); task = { id, resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } }; worker.postMessage({ id, blob: source }); });
}
function cancel(text = 'Proses dibatalkan. Foto asli tetap tersedia.') { worker?.terminate(); worker = undefined; const current = task; task = undefined; current?.reject(Error(text)); }
$('bg-process').onclick = async () => { if (busy || $('bg-process').disabled) return; setBusy(true, true); clearOutput(); try { if (!cutout) { const blob = await runRemoval(); cutout = await createImageBitmap(blob); } await compose(); message('Background selesai dipisahkan. Warna atau gambar latar bisa diganti tanpa menjalankan AI lagi.'); } catch (error) { message(error.message, true); showSource(); } finally { setBusy(false); } };
$('bg-cancel').onclick = () => cancel();
$('bg-pick').onclick = $('bg-replace').onclick = () => $('bg-input').click();
$('bg-input').onchange = () => loadSource($('bg-input').files[0]);
$('bg-drop').ondragover = event => { event.preventDefault(); $('bg-drop').classList.add('dragging'); };
$('bg-drop').ondragleave = () => $('bg-drop').classList.remove('dragging');
$('bg-drop').ondrop = event => { event.preventDefault(); $('bg-drop').classList.remove('dragging'); if (event.dataTransfer.files.length !== 1) message('Pilih satu foto objek.', true); else void loadSource(event.dataTransfer.files[0]); };
panel.querySelectorAll('[name="bg-type"]').forEach(input => input.addEventListener('change', optionsChanged));
$('bg-color').oninput = () => { $('bg-hex').value = $('bg-color').value; $('bg-hex').removeAttribute('aria-invalid'); optionsChanged(); };
$('bg-hex').oninput = () => { const valid = /^#[0-9a-f]{6}$/i.test($('bg-hex').value); $('bg-hex').setAttribute('aria-invalid', String(!valid)); if (valid) { $('bg-color').value = $('bg-hex').value; optionsChanged(); } else { clearOutput(); updateAvailability(); message('Gunakan kode warna seperti #ffffff.', true); } };
panel.querySelectorAll('[data-bg-color]').forEach(button => button.onclick = () => { $('bg-color').value = $('bg-hex').value = button.dataset.bgColor; $('bg-hex').removeAttribute('aria-invalid'); optionsChanged(); });
$('bg-background-input').onchange = async () => { const file = $('bg-background-input').files[0]; if (!file || busy) return; setBusy(true); message('Membaca gambar background…'); let bitmap; try { bitmap = await decodeImage(file); background?.close(); background = bitmap; bitmap = undefined; backgroundName = file.name; $('bg-background-name').textContent = backgroundName; message(); await compose(); } catch (error) { message(error.message, true); } finally { bitmap?.close(); setBusy(false); $('bg-background-input').value = ''; } };
function reset() { if (busy) return; cutout?.close(); background?.close(); cutout = background = source = undefined; backgroundName = sourceName = ''; if (sourceURL) URL.revokeObjectURL(sourceURL); sourceURL = undefined; clearOutput(); $('bg-preview-image').removeAttribute('src'); $('bg-preview').hidden = true; $('bg-drop').hidden = false; $('bg-summary').textContent = 'Belum ada gambar'; $('bg-background-name').textContent = 'Pilih gambar dari perangkatmu.'; $('bg-hint').textContent = 'Pilih foto dengan objek yang terlihat jelas.'; message(); updateAvailability(); }
$('bg-reset').onclick = reset;
document.querySelector('[data-background-tool]').onclick = () => { if (busy) return; previousPanels.forEach(node => node.hidden = true); panel.hidden = false; document.querySelectorAll('.nav-tool').forEach(button => { const selected = button.hasAttribute('data-background-tool'); button.classList.toggle('active', selected); selected ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current'); }); $('breadcrumb').textContent = 'Hapus background'; document.querySelector('.breadcrumb').firstChild.textContent = 'Alat Gambar '; };
document.querySelectorAll('[data-tool],[data-image-tool]').forEach(button => button.addEventListener('click', () => { if (!busy) panel.hidden = true; }));
window.addEventListener('pagehide', () => { cancel(); cutout?.close(); background?.close(); if (sourceURL) URL.revokeObjectURL(sourceURL); clearOutput(); });
