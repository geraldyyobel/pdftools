import './background-tools.js';
import { decodeImage } from './image-core.mjs';
import { createQRCode, createBarcode, readQRCode, wifiPayload, whatsappPayload, safeWebURL, loadLibrary } from './qr-core.mjs';
const $ = id => document.getElementById(id);
const modes = { generate: ['QR Code Generator', 'Ubah teks atau URL menjadi QR yang bisa diunduh.'], scan: ['QR Code Scanner', 'Baca QR dari gambar atau kamera perangkatmu.'], wifi: ['QR WiFi', 'Bagikan akses WiFi lewat satu QR.'], whatsapp: ['QR WhatsApp', 'Buat QR untuk membuka percakapan dengan pesan awal.'], barcode: ['Barcode inventaris', 'Buat label Code 128 untuk kode barang atau aset.'] };
const main = document.querySelector('main'), previousPanels = [...main.children];
const panel = document.createElement('section'); panel.hidden = true; panel.className = 'qr-workspace'; main.append(panel);
panel.innerHTML = `<div class="heading-row"><div><p class="eyebrow accent">QR & BARCODE TOOLS</p><h1 id="qr-title"></h1><p class="description" id="qr-description"></p></div></div><section class="workspace"><div class="workspace-head"><h2 id="qr-workspace-title">Isi data</h2><span>Diproses di perangkat</span></div><div class="workspace-content"><form id="qr-form" novalidate><div id="qr-fields"></div><div class="qr-form-actions"><button class="button primary" type="submit" id="qr-generate">Buat QR</button><button class="text-button" type="button" id="qr-reset">Kosongkan</button></div></form><div id="qr-scanner" hidden><div class="qr-scan-buttons"><button class="button primary" id="qr-pick">Pilih gambar QR</button><button class="button secondary" id="qr-start-camera">Gunakan kamera</button><button class="text-button" id="qr-stop-camera" hidden>Matikan kamera</button></div><input type="file" id="qr-file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif" hidden><p class="qr-help">Membaca satu QR per gambar. Maks. 30 MB. Kamera memerlukan izin serta HTTPS atau localhost.</p><video id="qr-video" muted playsinline hidden aria-label="Pratinjau kamera untuk membaca QR"></video><div id="qr-scan-result" hidden><label for="qr-scanned-text">Isi QR</label><textarea id="qr-scanned-text" rows="5" readonly></textarea><div class="qr-scan-buttons"><button class="button secondary" id="qr-copy">Salin hasil</button><a class="button secondary" id="qr-open-link" hidden target="_blank" rel="noopener noreferrer">Buka tautan</a></div><p class="qr-help">Periksa isi QR sebelum membuka tautan atau membagikannya.</p></div></div><div id="qr-message" role="status" aria-live="polite" hidden></div><div id="qr-result" hidden><div class="qr-code-preview"><img id="qr-preview" alt="QR hasil generasi"></div><p id="qr-output-info"></p><div class="qr-downloads"><a class="button primary" id="qr-download-png">Unduh PNG</a><a class="button secondary" id="qr-download-svg">Unduh SVG</a></div></div></div></section><p class="qr-local-note"><svg><use href="#i-shield"/></svg>QR dibuat dan dibaca di browser. Data tidak diunggah ke server.</p>`;
let mode = 'generate', generation = 0, scanGeneration = 0, urls = [], stream, timer, cameraStarting = false, imageBusy = false;
function message(text = '', error = false) { $('qr-message').textContent = text; $('qr-message').hidden = !text; $('qr-message').className = error ? 'image-error' : 'image-status'; }
function clearOutput() { generation++; urls.forEach(url => URL.revokeObjectURL(url)); urls = []; $('qr-result').hidden = true; $('qr-preview').removeAttribute('src'); for (const id of ['qr-download-png', 'qr-download-svg']) $(id).removeAttribute('href'); }
function clearScan() { $('qr-scanned-text').value = ''; $('qr-scan-result').hidden = true; $('qr-open-link').removeAttribute('href'); $('qr-open-link').hidden = true; }
function stopCamera() { scanGeneration++; clearTimeout(timer); timer = undefined; stream?.getTracks().forEach(track => track.stop()); stream = undefined; $('qr-video').pause(); $('qr-video').srcObject = null; $('qr-video').hidden = true; cameraStarting = false; $('qr-start-camera').disabled = false; $('qr-stop-camera').hidden = true; }
function open(value) {
  if (!Object.hasOwn(modes, value)) return;
  stopCamera(); clearOutput(); clearScan(); message(); mode = value; previousPanels.forEach(node => node.hidden = true); panel.hidden = false;
  document.querySelectorAll('.nav-tool').forEach(button => { const selected = button.dataset.qrTool === mode; button.classList.toggle('active', selected); selected ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current'); });
  $('breadcrumb').textContent = modes[mode][0]; document.querySelector('.breadcrumb').firstChild.textContent = 'QR & Barcode ';
  $('qr-title').textContent = modes[mode][0]; $('qr-description').textContent = modes[mode][1]; $('qr-workspace-title').textContent = mode === 'scan' ? 'Scan QR' : 'Isi data';
  $('qr-form').hidden = mode === 'scan'; $('qr-scanner').hidden = mode !== 'scan'; $('qr-generate').textContent = mode === 'barcode' ? 'Buat barcode' : 'Buat QR'; $('qr-generate').disabled = false;
  const size = '<div class="qr-field"><label for="qr-size">Ukuran hasil</label><select id="qr-size"><option value="256">Kecil · sekitar 256 px</option><option value="512" selected>Sedang · sekitar 512 px</option><option value="1024">Besar · sekitar 1024 px</option></select></div>';
  $('qr-fields').innerHTML = mode === 'generate' ? `<div class="qr-field"><label for="qr-text">Teks atau URL</label><textarea id="qr-text" rows="5" placeholder="https://contoh.com atau teks kamu" aria-describedby="qr-content-help"></textarea><p id="qr-content-help" class="qr-help">Maksimal 2000 byte. Teks Unicode didukung.</p></div>${size}` : mode === 'wifi' ? `<div class="qr-field"><label for="qr-ssid">Nama jaringan (SSID)</label><input id="qr-ssid" type="text" autocomplete="off" placeholder="Nama WiFi"></div><div class="qr-field"><label for="qr-security">Keamanan</label><select id="qr-security"><option value="WPA">WPA / WPA2 Personal</option><option value="WEP">WEP</option><option value="nopass">Tanpa password</option></select></div><div class="qr-field" id="qr-password-field"><label for="qr-password">Password WiFi</label><input id="qr-password" type="password" autocomplete="new-password"><label class="qr-check"><input type="checkbox" id="qr-show-password">Tampilkan password</label></div><label class="qr-check"><input id="qr-hidden" type="checkbox">Jaringan tersembunyi</label><p class="qr-help">QR ini memuat password WiFi. Bagikan hanya kepada orang yang boleh mengakses jaringanmu.</p>${size}` : mode === 'whatsapp' ? `<div class="qr-field"><label for="qr-phone">Nomor WhatsApp</label><input id="qr-phone" type="tel" autocomplete="off" placeholder="+6281234567890" aria-describedby="qr-phone-help"><p class="qr-help" id="qr-phone-help">Gunakan kode negara. Untuk Indonesia: 628…, bukan 08….</p></div><div class="qr-field"><label for="qr-wa-message">Pesan awal (opsional)</label><textarea id="qr-wa-message" rows="4" placeholder="Halo, saya ingin bertanya…"></textarea></div>${size}` : mode === 'barcode' ? '<div class="qr-field"><label for="qr-stock-code">Kode barang / aset</label><input id="qr-stock-code" type="text" maxlength="80" autocomplete="off" placeholder="INV-2026-001"><p class="qr-help">Code 128 · Maks. 80 karakter: huruf, angka, dan simbol ASCII. Barcode berisi kode yang dimasukkan, tanpa membuat database inventaris.</p></div>' : '';
}
document.querySelectorAll('[data-qr-tool]').forEach(button => button.addEventListener('click', () => open(button.dataset.qrTool)));
document.querySelectorAll('[data-tool],[data-image-tool],[data-background-tool],[data-text-tool],[data-excel-tool],[data-convert-tool],[data-pdf-export-tool]').forEach(button => button.addEventListener('click', () => { stopCamera(); clearOutput(); clearScan(); panel.hidden = true; }));
const groups = [...document.querySelectorAll('.tool-group')];
for (const group of groups) group.addEventListener('toggle', () => { if (group.open) groups.filter(other => other !== group).forEach(other => other.open = false); else if (group.contains($('qr-start-camera')) || group.querySelector('[data-qr-tool]')) { if (stream || cameraStarting) { stopCamera(); message('Kamera dimatikan saat menu QR ditutup.'); } } });
document.querySelectorAll('.nav-tool').forEach(button => button.addEventListener('click', () => { const group = button.closest('.tool-group'); if (group) { groups.forEach(other => other.open = other === group); } }));
$('qr-fields').addEventListener('input', () => { clearOutput(); message(); $('qr-generate').disabled = false; });
$('qr-fields').addEventListener('change', event => { if (event.target.id === 'qr-security') { $('qr-password-field').hidden = $('qr-security').value === 'nopass'; $('qr-password').disabled = $('qr-security').value === 'nopass'; } if (event.target.id === 'qr-show-password') $('qr-password').type = event.target.checked ? 'text' : 'password'; });
$('qr-reset').onclick = () => open(mode);
$('qr-form').onsubmit = async event => {
  event.preventDefault(); clearOutput(); message(); const version = generation; $('qr-generate').disabled = true;
  try {
    const payload = mode === 'wifi' ? wifiPayload({ ssid: $('qr-ssid').value, password: $('qr-password').value, security: $('qr-security').value, hidden: $('qr-hidden').checked }) : mode === 'whatsapp' ? whatsappPayload($('qr-phone').value, $('qr-wa-message').value) : mode === 'barcode' ? $('qr-stock-code').value : $('qr-text').value;
    const output = mode === 'barcode' ? await createBarcode(payload) : await createQRCode(payload, Number($('qr-size').value));
    if (version !== generation || panel.hidden) return;
    urls = [URL.createObjectURL(output.png), URL.createObjectURL(output.svg)]; $('qr-preview').src = urls[0]; $('qr-preview').alt = mode === 'barcode' ? 'Barcode inventaris Code 128' : 'QR yang siap dipindai';
    const filename = mode === 'barcode' ? 'barcode-inventaris' : mode === 'wifi' ? 'qr-wifi' : mode === 'whatsapp' ? 'qr-whatsapp' : 'qr-code';
    $('qr-download-png').href = urls[0]; $('qr-download-png').download = `${filename}.png`; $('qr-download-svg').href = urls[1]; $('qr-download-svg').download = `${filename}.svg`;
    $('qr-output-info').textContent = `${mode === 'barcode' ? 'Code 128' : 'QR Code'} · ${output.width} × ${output.height} px. Uji scan sebelum mencetak atau membagikan.`;
    $('qr-result').hidden = false; message('Selesai. Hasil siap diunduh.');
  } catch (error) { if (version === generation) message(error.message || 'Kode gagal dibuat. Kurangi panjang teks dan coba lagi.', true); }
  finally { if (version === generation) $('qr-generate').disabled = false; }
};
function showScanned(value) { stopCamera(); $('qr-scanned-text').value = value; $('qr-scan-result').hidden = false; const url = safeWebURL(value); $('qr-open-link').hidden = !url; if (url) $('qr-open-link').href = url; else $('qr-open-link').removeAttribute('href'); message('QR berhasil dibaca.'); }
$('qr-pick').onclick = () => $('qr-file').click();
$('qr-file').onchange = async () => {
  const file = $('qr-file').files[0]; if (!file || imageBusy) return; stopCamera(); clearScan(); const version = scanGeneration; imageBusy = true; $('qr-pick').disabled = true; $('qr-start-camera').disabled = true; message('Membaca QR dari gambar…'); let bitmap;
  try { bitmap = await decodeImage(file); const value = await readQRCode(bitmap); if (version === scanGeneration && !panel.hidden) showScanned(value); }
  catch (error) { if (version === scanGeneration) message(error.message, true); }
  finally { bitmap?.close(); imageBusy = false; $('qr-pick').disabled = false; $('qr-start-camera').disabled = false; $('qr-file').value = ''; }
};
$('qr-copy').onclick = async () => { try { await navigator.clipboard.writeText($('qr-scanned-text').value); message('Hasil disalin.'); } catch { $('qr-scanned-text').focus(); $('qr-scanned-text').select(); message('Salin otomatis tidak tersedia. Teks sudah dipilih; gunakan Ctrl/Cmd+C.', true); } };
$('qr-start-camera').onclick = async () => {
  if (cameraStarting || stream || imageBusy) return;
  if (!navigator.mediaDevices?.getUserMedia) { message('Kamera tidak tersedia. Gunakan HTTPS/localhost atau pilih gambar QR.', true); return; }
  stopCamera(); clearScan(); const version = scanGeneration; cameraStarting = true; $('qr-start-camera').disabled = true; $('qr-stop-camera').hidden = false; message('Menunggu izin kamera…');
  try {
    const decoder = await loadLibrary('scan'); if (version !== scanGeneration) return;
    const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
    if (version !== scanGeneration || panel.hidden) { camera.getTracks().forEach(track => track.stop()); return; }
    stream = camera; const video = $('qr-video'); video.srcObject = stream; video.hidden = false; await video.play();
    if (version !== scanGeneration) return;
    cameraStarting = false; message('Arahkan kamera ke QR. Kamera berhenti setelah kode terbaca.');
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = () => {
      if (version !== scanGeneration || !stream) return;
      try {
        if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
          const ratio = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight)); canvas.width = Math.round(video.videoWidth * ratio); canvas.height = Math.round(video.videoHeight * ratio); ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height); const result = decoder(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' }); if (result) { showScanned(result.data); return; }
        }
        timer = setTimeout(tick, 250);
      } catch { stopCamera(); message('Kamera tidak dapat dibaca. Coba pilih gambar QR.', true); }
    }; tick();
  } catch (error) { if (version === scanGeneration) { stopCamera(); message(error.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di browser atau pilih gambar QR.' : 'Kamera tidak dapat dibuka. Periksa kamera atau gunakan gambar QR.', true); } }
};
$('qr-stop-camera').onclick = () => { stopCamera(); message('Kamera dimatikan.'); };
document.addEventListener('visibilitychange', () => { if (document.hidden && (stream || cameraStarting)) { stopCamera(); message('Kamera dimatikan saat halaman tidak aktif.'); } });
window.addEventListener('pagehide', () => { stopCamera(); clearOutput(); clearScan(); });
