const MAX_TEXT = 500000;
const normalize = value => value.replace(/\r\n?/g, '\n');
function validate(value) { if (typeof value !== 'string') throw Error('Masukan harus berupa teks.'); if (value.length > MAX_TEXT) throw Error('Teks terlalu besar. Batas input sekitar 500.000 karakter per kolom; emoji bisa mencapai batas lebih cepat. Proses dalam beberapa bagian.'); return value; }
function lines(value) { return value === '' ? [] : normalize(value).split('\n'); }
export function countText(value) {
  validate(value);
  let words = 0, characters = 0, withoutWhitespace = 0;
  if (typeof Intl.Segmenter === 'function') {
    for (const part of new Intl.Segmenter('id', { granularity: 'word' }).segment(value)) if (part.isWordLike) words++;
    for (const {segment} of new Intl.Segmenter('id', { granularity: 'grapheme' }).segment(value)) { characters++; if (!/^\s+$/u.test(segment)) withoutWhitespace++; }
  } else {
    words = (value.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) || []).length;
    for (const character of value) { characters++; if (!/\s/u.test(character)) withoutWhitespace++; }
  }
  return { words, characters, withoutWhitespace, lines: lines(value).length, graphemeSupported: typeof Intl.Segmenter === 'function' };
}
export function deduplicateLines(value, { ignoreCase = false, trim = false, removeEmpty = false } = {}) {
  validate(value); const text = normalize(value), terminal = text.endsWith('\n'), source = text === '' ? [] : text.split('\n'); if (terminal) source.pop();
  const seen = new Set(), output = []; let duplicates = 0, emptyRemoved = 0;
  for (const line of source) {
    if (removeEmpty && !line.trim()) { emptyRemoved++; continue; }
    let key = trim ? line.trim() : line; if (ignoreCase) key = key.toLocaleLowerCase('id');
    if (seen.has(key)) duplicates++; else { seen.add(key); output.push(line); }
  }
  return { text: output.join('\n') + (terminal && output.length ? '\n' : ''), duplicates, emptyRemoved, kept: output.length };
}
export function changeCase(value, target = 'upper') { validate(value); if (!['upper','lower'].includes(target)) throw Error('Pilih uppercase atau lowercase.'); return { text: target === 'upper' ? value.toLocaleUpperCase('id') : value.toLocaleLowerCase('id') }; }
export function replaceText(value, find, replacement, { ignoreCase = false } = {}) {
  validate(value); validate(find); validate(replacement);
  if (!find.length) throw Error('Isi teks yang ingin dicari.');
  const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); const regex = new RegExp(escaped, ignoreCase ? 'giu' : 'gu');
  const matches = [...value.matchAll(regex)].length;
  if (value.length + matches * Math.max(0,replacement.length - find.length) > 2000000) throw Error('Hasil penggantian terlalu besar. Kurangi panjang teks pengganti.');
  return { text: value.replace(regex, () => replacement), matches };
}
export function compareTexts(before, after) {
  validate(before); validate(after); const a = lines(before), b = lines(after);
  if ((a.length + 1) * (b.length + 1) > 4000000 || a.length + b.length > 10000) throw Error('Perbandingan terlalu besar. Bandingkan bagian yang lebih pendek (sekitar 2.000 baris per kolom).');
  const width = b.length + 1, table = new Uint16Array((a.length + 1) * width);
  for (let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--) table[i*width+j] = a[i] === b[j] ? table[(i+1)*width+j+1]+1 : Math.max(table[(i+1)*width+j],table[i*width+j+1]);
  const rows=[];let i=0,j=0,added=0,removed=0,unchanged=0;
  while(i<a.length||j<b.length) {
    if(i<a.length&&j<b.length&&a[i]===b[j]) { rows.push({kind:'same',text:a[i],before:++i,after:++j});unchanged++; }
    else if(i<a.length&&(j===b.length||table[(i+1)*width+j]>=table[i*width+j+1])) {rows.push({kind:'remove',text:a[i],before:++i,after:null});removed++;}
    else {rows.push({kind:'add',text:b[j],before:null,after:++j});added++;}
  }
  return { rows, added, removed, unchanged, identical: added === 0 && removed === 0 };
}
export function extractContacts(value) {
  validate(value); const emails=[], phones=[], emailKeys=new Set(), phoneKeys=new Set(), emailSpans=[];
  const emailPattern=/(?<![\w.+-])[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}(?![\w-])/gi;
  for(const match of value.matchAll(emailPattern)) {
    const email=match[0], local=email.slice(0,email.indexOf('@'));
    if(local.startsWith('.')||local.endsWith('.')||local.includes('..')||local.length>64||email.length>254) continue;
    emailSpans.push([match.index,match.index+email.length]);const key=email.toLowerCase();if(!emailKeys.has(key)){emailKeys.add(key);emails.push(email);}
  }
  const phonePattern=/(?<![\p{L}\p{N}@])\+?\d[\d \t().-]{5,40}\d(?![\p{L}\p{N}@])/gu;
  for(const match of value.matchAll(phonePattern)) {
    if(emailSpans.some(([start,end])=>match.index<end&&match.index+match[0].length>start))continue;
    const candidates=match[0].replace(/\t/g,' ').split(/ {2,}| +(?=\+?\d{7,})/);
    for(const candidate of candidates) {
      const phone=candidate.trim(); const digits=phone.replace(/\D/g,'');
      if(digits.length<8||digits.length>15||/^\d{4}[-.]\d{1,2}[-.]\d{1,2}$/.test(phone)||/^\d{1,2}[-.]\d{1,2}[-.]\d{4}$/.test(phone))continue;
      if(!phoneKeys.has(digits)){phoneKeys.add(digits);phones.push(phone);}
    }
  }
  return { emails, phones, text: [...emails,...phones].join('\n') };
}
export function processText({ mode, text = '', second = '', options = {} }) {
  switch(mode) {case 'count':return countText(text);case 'compare':return compareTexts(text,second);case 'dedupe':return deduplicateLines(text,options);case 'case':return changeCase(text,options.target);case 'replace':return replaceText(text,options.find,options.replacement,options);case 'extract':return extractContacts(text);default:throw Error('Alat teks tidak dikenal.');}
}

