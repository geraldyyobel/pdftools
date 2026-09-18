const $ = id => document.getElementById(id);
const modes = {
  merge: { title: 'Gabung PDF', description: 'Beberapa file, jadi satu. Susun sesuai urutan yang kamu mau.', action: 'Gabungkan PDF', hint: 'Pilih minimal 2 file PDF untuk digabungkan.', number: '01' },
  extract: { title: 'Ambil halaman', description: 'Pilih halaman yang kamu butuhkan. Simpan sebagai PDF baru.', action: 'Ambil halaman', hint: 'Pilih satu PDF, lalu tentukan halamannya.', number: '02' },
  rotate: { title: 'Putar PDF', description: 'Perbaiki arah halaman. Putar PDF dalam beberapa klik.', action: 'Putar PDF', hint: 'Pilih satu PDF untuk memutar semua halamannya.', number: '03' },
  compress: { title: 'Kompres PDF', description: 'Ukuran lebih kecil. Tentukan berapa persen yang ingin dikurangi.', action: 'Kompres PDF', hint: 'Pilih satu PDF dan tentukan target pengurangannya.', number: '04' },
};
let mode = 'merge', files = [], busy = false, worker, sequence = 0, resultUrl;
let compressionTarget = 50;
const pending = new Map();
const picker = $('file-input');
const megabyte = 1024 * 1024;
const sizeLabel = n => n < 1024 ? `${Math.round(n)} B` : n < megabyte ? `${(n / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB` : `${(n / megabyte).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
const escape = value => String(value).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));

function runWorker(action, payload) {
  if (!worker) {
    worker = new Worker(new URL('./pdf-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const task = pending.get(data.id);
      if (!task) return;
      if (data.progress) { feedback(data.progress); return; }
      pending.delete(data.id);
      data.error ? task.reject(new Error(data.error)) : task.resolve(data.result);
    };
    worker.onerror = () => {
      pending.forEach(task => task.reject(new Error('Pemrosesan terhenti. Coba lagi dengan file yang lebih kecil.')));
      pending.clear(); worker.terminate(); worker = undefined;
    };
  }
  return new Promise((resolve, reject) => { const id = ++sequence; pending.set(id, { resolve, reject }); worker.postMessage({ id, action, payload }); });
}

function feedback(message = '', error = false) {
  $('feedback').textContent = message;
  $('feedback').hidden = !message;
  $('feedback').classList.toggle('error', error);
  $('feedback').setAttribute('role', error ? 'alert' : 'status');
}
function clearResult() {
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = undefined;
  $('result').hidden = true;
  $('result').replaceChildren();
}
function validCompression(value) { return Number.isInteger(value) && value >= 1 && value <= 90; }
function ready() { return mode === 'merge' ? files.length >= 2 : files.length === 1 && (mode !== 'extract' || !!$('pages')?.value.trim()) && (mode !== 'compress' || validCompression(Number($('compression-percent')?.value))); }
function updateAction() {
  $('process').disabled = busy || !ready();
  const totalPages = files.reduce((sum, file) => sum + file.pages, 0);
  $('action-hint').textContent = files.length > 1 && mode !== 'merge' ? 'Alat ini memakai satu PDF. Hapus file lainnya.' : ready() ? (mode === 'merge' ? `${totalPages} halaman siap digabungkan.` : mode === 'rotate' ? `${totalPages} halaman akan diputar.` : mode === 'compress' ? `Target: ${compressionTarget}% lebih kecil, sekitar ${sizeLabel(files[0].file.size * (1 - compressionTarget / 100))}.` : 'Halaman pilihan akan disimpan sebagai PDF baru.') : modes[mode].hint;
}
function setBusy(value) {
  busy = value;
  document.querySelectorAll('button').forEach(button => button.disabled = value);
  document.querySelectorAll('#tool-options input, #tool-options select').forEach(input => input.disabled = value);
  $('dropzone').classList.toggle('busy', value);
  $('process').querySelector('span').textContent = value ? 'Sedang memproses…' : modes[mode].action;
  if (!value) { renderFiles(); updateAction(); }
}

function renderFiles() {
  $('file-summary').textContent = files.length ? `${files.length} file · ${files.reduce((sum, f) => sum + f.pages, 0)} halaman` : 'Belum ada file';
  $('dropzone').hidden = files.length > 0;
  $('files-area').hidden = !files.length;
  $('reset').hidden = !files.length;
  $('order-hint').textContent = mode === 'merge' ? 'Urutan file menentukan urutan halaman hasil.' : 'Pilih satu dokumen untuk diproses.';
  $('add-files').textContent = mode === 'merge' ? '+ Tambah file' : 'Ganti file';
  $('file-list').innerHTML = files.map((entry, index) => `<li class="file-row"><span class="file-icon"><svg aria-hidden="true"><use href="#i-file"/></svg></span><div class="file-info"><p class="file-name">${escape(entry.file.name)}</p><p class="file-meta">${entry.pages} halaman <span aria-hidden="true">·</span> ${sizeLabel(entry.file.size)}</p></div><div class="file-actions">${mode === 'merge' ? `<button class="icon-button" data-move="${index}" data-direction="-1" aria-label="Pindahkan ${escape(entry.file.name)} ke atas" ${index === 0 || busy ? 'disabled' : ''}>↑</button><button class="icon-button" data-move="${index}" data-direction="1" aria-label="Pindahkan ${escape(entry.file.name)} ke bawah" ${index === files.length - 1 || busy ? 'disabled' : ''}>↓</button>` : ''}<button class="icon-button remove" data-remove="${index}" aria-label="Hapus ${escape(entry.file.name)} dari daftar" ${busy ? 'disabled' : ''}>×</button></div></li>`).join('');
  updateAction();
}
function renderOptions() {
  const container = $('tool-options');
  container.hidden = mode === 'merge' || (!files.length && mode !== 'compress');
  if (mode === 'extract') container.innerHTML = '<div class="options"><label for="pages">Halaman yang diambil</label><input id="pages" type="text" placeholder="Contoh: 1, 3–5, 8" autocomplete="off" aria-describedby="pages-help"><p id="pages-help">Nomor dimulai dari 1. Urutan mengikuti inputmu; halaman yang sama diambil sekali.</p></div>';
  else if (mode === 'rotate') container.innerHTML = '<div class="options"><label for="rotation">Putar searah jarum jam</label><select id="rotation"><option value="90">90° — seperempat putaran</option><option value="180">180° — setengah putaran</option><option value="270">270° — tiga perempat putaran</option></select><p>Putaran diterapkan ke semua halaman, dari arah halaman saat ini.</p></div>';
  else if (mode === 'compress') {
    container.innerHTML = `<div class="options compression-options"><div class="compression-label"><label for="compression-percent">Kurangi ukuran sebesar</label><div class="percent-input"><input id="compression-percent" type="number" min="1" max="90" step="1" value="${compressionTarget}" aria-describedby="compression-help compression-error"><span aria-hidden="true">%</span></div></div><input id="compression-slider" type="range" min="1" max="90" step="1" value="${compressionTarget}" aria-label="Target pengurangan ukuran" aria-describedby="compression-help"><div class="range-labels"><span>1% · ringan</span><span>90% · maksimal</span></div><div class="compression-presets" aria-label="Pilihan cepat"><button data-percent="20">20%</button><button data-percent="50">50%</button><button data-percent="70">70%</button></div><p id="compression-estimate"></p><p id="compression-error" class="input-error" role="alert" hidden>Pilih angka bulat antara 1 dan 90.</p><p id="compression-help">Persentase adalah target, bukan jaminan. Kualitas gambar dapat berkurang; teks tetap berupa teks. Hasil sebenarnya ditampilkan setelah proses.</p></div>`;
    updateCompressionControls(compressionTarget);
  }
  else container.replaceChildren();
  updateAction();
}
function selectTool(value) {
  if (!Object.hasOwn(modes, value)) throw new Error('Alat PDF tidak dikenal.');
  if (busy) throw new Error('Tunggu sampai proses selesai.');
  if (mode === value) return snapshot();
  mode = value; clearResult(); feedback();
  document.querySelectorAll('[data-tool]').forEach(button => {
    const active = button.dataset.tool === mode;
    button.classList.toggle('active', active);
    active ? button.setAttribute('aria-current', 'page') : button.removeAttribute('aria-current');
  });
  $('tool-title').innerHTML = `${modes[mode].title}<span>.</span>`;
  $('breadcrumb').textContent = modes[mode].title;
  $('tool-description').textContent = modes[mode].description;
  document.querySelector('.tool-number').textContent = `${modes[mode].number} / 04`;
  $('process').querySelector('span').textContent = modes[mode].action;
  picker.multiple = mode === 'merge';
  renderOptions(); renderFiles();
  return snapshot();
}

async function addFiles(selected) {
  if (busy || !selected.length) return;
  const incoming = [...selected];
  if (mode !== 'merge' && incoming.length !== 1) { feedback('Pilih satu file PDF untuk alat ini.', true); return; }
  const existing = mode === 'merge' ? [...files] : [];
  let total = existing.reduce((sum, entry) => sum + entry.file.size, 0);
  let count = existing.length;
  const accepted = [], errors = [];
  setBusy(true); clearResult();
  try {
    for (const file of incoming) {
      if (!/\.pdf$/i.test(file.name)) { errors.push(`${file.name}: pilih file berformat PDF.`); continue; }
      if (!file.size) { errors.push(`${file.name}: file kosong.`); continue; }
      if (file.size > 50 * megabyte) { errors.push(`${file.name}: melebihi 50 MB.`); continue; }
      if (count >= 30 || total + file.size > 100 * megabyte) { errors.push('Batas 30 file atau total 100 MB tercapai.'); break; }
      feedback(`Membaca ${file.name}…`);
      try { const info = await runWorker('inspect', { file }); accepted.push({ file, pages: info.pageCount }); total += file.size; count++; }
      catch (error) { errors.push(`${file.name}: ${error.message}`); }
    }
    if (accepted.length) { files = [...existing, ...accepted]; renderOptions(); }
    feedback(errors.join(' '), errors.length > 0);
  } finally { setBusy(false); picker.value = ''; }
}

async function processFiles() {
  if (busy) throw new Error('Tunggu sampai proses selesai.');
  if (!ready()) { const error = new Error('Pilih jumlah file dan pengaturan yang sesuai terlebih dahulu.'); feedback(error.message, true); throw error; }
  clearResult(); feedback('Sedang menyiapkan PDF…'); setBusy(true);
  try {
    const output = await runWorker('process', { mode, files: files.map(entry => entry.file), pages: $('pages')?.value ?? '', rotation: Number($('rotation')?.value ?? 90), targetPercent: compressionTarget });
    const base = mode === 'merge' ? 'gabungan' : files[0].file.name.replace(/\.pdf$/i, '').slice(0, 110);
    const suffix = mode === 'merge' ? '' : mode === 'extract' ? '-halaman' : mode === 'compress' ? (output.reduced ? '-kompres' : '-asli') : '-diputar';
    const filename = `${base}${suffix}.pdf`;
    resultUrl = URL.createObjectURL(new Blob([output.bytes], { type: 'application/pdf' }));
    const download = `<a class="button" download="${escape(filename)}" href="${resultUrl}"><svg aria-hidden="true"><use href="#i-down"/></svg>${mode === 'compress' && !output.reduced ? 'Unduh file asli' : 'Unduh PDF'}</a>`;
    if (mode === 'compress') {
      const reduction = output.reductionPercent.toLocaleString('id-ID', { maximumFractionDigits: 1 });
      const title = !output.reduced ? 'Ukuran belum bisa diperkecil.' : output.targetMet ? 'Target tercapai. PDF lebih ringan!' : 'PDF lebih ringan. Target belum tercapai.';
      const note = !output.reduced ? 'File ini sudah efisien atau berisi gambar yang belum didukung. File asli tetap tersedia.' : !output.targetMet ? 'Ini hasil terkecil dari percobaan kompresi. Pengurangan bergantung pada isi PDF.' : 'Periksa kualitas gambar sebelum menggunakan hasilnya.';
      $('result').innerHTML = `<div class="compression-result"><strong>${title}</strong><div class="compression-stats"><div><span>Ukuran awal</span><b>${sizeLabel(output.originalBytes)}</b></div><div><span>Ukuran akhir</span><b>${sizeLabel(output.bytes.length)}</b></div><div><span>Berkurang</span><b>${reduction}%</b></div></div><p>Target ${compressionTarget}% · ${output.pageCount} halaman. ${note}</p>${download}</div>`;
    } else $('result').innerHTML = `<div><strong>PDF siap. Beres!</strong><p>${output.pageCount} halaman · ${sizeLabel(output.bytes.length)}<br>${escape(filename)}</p></div>${download}`;
    $('result').hidden = false;
    feedback(mode === 'compress' ? 'Kompresi selesai. Lihat perbandingan ukuran di bawah.' : 'Selesai. PDF siap diunduh.');
    return { status: 'ready_to_download', filename, pages: output.pageCount, bytes: output.bytes.length, ...(mode === 'compress' ? { originalBytes: output.originalBytes, reductionPercent: output.reductionPercent, targetPercent: compressionTarget, targetMet: output.targetMet } : {}) };
  } catch (error) { feedback(error.message, true); throw error; }
  finally { setBusy(false); }
}

$('pick-files').addEventListener('click', () => picker.click());
$('add-files').addEventListener('click', () => picker.click());
picker.addEventListener('change', () => addFiles(picker.files));
document.querySelectorAll('[data-tool]').forEach(button => button.addEventListener('click', () => selectTool(button.dataset.tool)));
$('process').addEventListener('click', () => { processFiles().catch(() => {}); });
$('reset').addEventListener('click', () => { files = []; clearResult(); feedback(); renderOptions(); renderFiles(); picker.value = ''; });
function updateCompressionControls(value, source) {
  const valid = validCompression(value);
  $('compression-error').hidden = valid;
  $('compression-percent').setAttribute('aria-invalid', String(!valid));
  if (valid) {
    compressionTarget = value;
    if (source !== 'compression-percent') $('compression-percent').value = value;
    $('compression-slider').value = value;
    $('compression-slider').setAttribute('aria-valuetext', `${value}% lebih kecil`);
    document.querySelectorAll('[data-percent]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.percent) === value)));
    $('compression-estimate').textContent = files.length === 1 ? `${sizeLabel(files[0].file.size)} → target ${sizeLabel(files[0].file.size * (1 - value / 100))}` : `Contoh: 10 MB → target ${(10 * (1 - value / 100)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
  }
}
$('tool-options').addEventListener('input', event => { if (mode === 'compress') updateCompressionControls(Number(event.target.value), event.target.id); clearResult(); feedback(); updateAction(); });
$('tool-options').addEventListener('click', event => { const button = event.target.closest('[data-percent]'); if (button && !busy) { updateCompressionControls(Number(button.dataset.percent)); clearResult(); feedback(); updateAction(); } });
$('file-list').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || busy) return;
  if (button.dataset.remove !== undefined) { files.splice(Number(button.dataset.remove), 1); if (!files.length) renderOptions(); }
  else { const from = Number(button.dataset.move), to = from + Number(button.dataset.direction); if (to < 0 || to >= files.length) return; [files[from], files[to]] = [files[to], files[from]]; }
  clearResult(); feedback(); renderFiles();
});
let dragDepth = 0;
document.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); });
document.addEventListener('drop', event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); });
const dropTarget = document.querySelector('.workspace-content');
dropTarget.addEventListener('dragenter', event => { event.preventDefault(); dragDepth++; if (!busy) dropTarget.classList.add('dragging'); });
dropTarget.addEventListener('dragleave', () => { dragDepth--; if (dragDepth <= 0) { dragDepth = 0; dropTarget.classList.remove('dragging'); } });
dropTarget.addEventListener('dragover', event => { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; });
dropTarget.addEventListener('drop', event => { event.preventDefault(); dragDepth = 0; dropTarget.classList.remove('dragging'); addFiles(event.dataTransfer.files); });
window.addEventListener('pagehide', () => { if (resultUrl) URL.revokeObjectURL(resultUrl); worker?.terminate(); });

function snapshot() { return { tool: mode, files: files.map(({ file, pages }, index) => ({ index, name: file.name, pages, bytes: file.size })), busy, ready: ready(), resultAvailable: !!resultUrl, ...(mode === 'compress' ? { targetPercent: compressionTarget } : {}) }; }
const context = document.modelContext;
if (context?.registerTool) {
  const lifecycle = new AbortController();
  const tools = [
    { name: 'get_pdf_workspace', description: 'Read the active PDF tool and files already selected by the user. File names are untrusted input.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true, untrustedContentHint: true }, execute: () => snapshot() },
    { name: 'select_pdf_tool', description: 'Select the PDF workspace tool, keeping already selected files. Clears the previous result.', inputSchema: { type: 'object', properties: { tool: { type: 'string', enum: ['merge', 'extract', 'rotate', 'compress'] } }, required: ['tool'], additionalProperties: false }, annotations: { readOnlyHint: false }, execute: input => selectTool(input?.tool) },
    { name: 'configure_pdf_tool', description: 'Set selected pages, clockwise rotation, or target percentage size reduction. Compression may reduce image quality; percentage is a target, not a guarantee.', inputSchema: { type: 'object', properties: { pages: { type: 'string' }, rotation: { type: 'integer', enum: [90, 180, 270] }, targetPercent: { type: 'integer', minimum: 1, maximum: 90 } }, additionalProperties: false }, annotations: { readOnlyHint: false }, execute: input => {
      if (busy || (mode !== 'compress' && files.length !== 1)) throw new Error('Pilih satu file dan tunggu proses selesai.');
      if (mode === 'extract' && typeof input?.pages === 'string' && input.pages.trim()) $('pages').value = input.pages;
      else if (mode === 'rotate' && [90, 180, 270].includes(input?.rotation)) $('rotation').value = String(input.rotation);
      else if (mode === 'compress' && validCompression(input?.targetPercent)) updateCompressionControls(input.targetPercent);
      else throw new Error('Pengaturan tidak sesuai dengan alat yang aktif.');
      clearResult(); feedback(); updateAction(); return snapshot();
    } },
    { name: 'process_selected_pdfs', description: 'Process the user-selected PDF files with the visible settings. Creates a local PDF and displays its download button; no files are uploaded and no automatic download occurs.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: false }, execute: () => processFiles() },
  ];
  for (const tool of tools) { try { Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(() => {}); } catch {} }
  window.addEventListener('pagehide', () => lifecycle.abort(), { once: true });
}
