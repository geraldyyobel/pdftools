export const FORMATS = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export function dimensions(width, height, maxWidth, maxHeight) {
  if (![width,height,maxWidth,maxHeight].every(n=>Number.isInteger(n)&&n>0&&n<=32768)) throw Error('Dimensi harus angka bulat positif, maksimal 32768 piksel.');
  const ratio=Math.min(1,maxWidth/width,maxHeight/height);
  return {width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))};
}
export function cropBounds(rect,width,height) {
  const {x,y,w,h}=rect;
  if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<1||h<1||x+w>width||y+h>height) throw Error('Area crop harus berada di dalam gambar dan tidak boleh kosong.');
  return rect;
}
export async function decodeImage(file) {
  if(!file.size||file.size>30*1024*1024) throw Error('Ukuran file harus antara 1 byte dan 30 MB.');
  let blob=file;
  if(/\.hei[cf]$/i.test(file.name)||/image\/hei[cf]/i.test(file.type)) {
    if(!globalThis.HeicTo) {
      await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/vendor/heic-to.js';s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Decoder HEIC gagal dimuat. Coba lagi.'));};document.head.append(s);});
    }
    const api=globalThis.HeicTo;
    const convert=typeof api==='function'?api:api.heicTo;
    try { blob=await convert({blob:file,type:'image/png'}); }
    catch { throw Error('HEIC tidak dapat dibaca. File mungkin rusak atau memakai varian yang belum didukung.'); }
  }
  let bitmap;
  try { bitmap=await createImageBitmap(blob); } catch { throw Error('Gambar tidak dapat dibaca. Gunakan JPG, PNG, WEBP, atau HEIC yang valid.'); }
  if(bitmap.width*bitmap.height>40_000_000) { bitmap.close();throw Error('Gambar melebihi batas 40 megapiksel.'); }
  return bitmap;
}
export async function encodeImage(bitmap,{format='jpg',quality=85,width=bitmap.width,height=bitmap.height,crop}={}) {
  if(!FORMATS[format]) throw Error('Format keluaran tidak didukung.');
  if(!Number.isFinite(quality)||quality<1||quality>100) throw Error('Kualitas harus antara 1 dan 100.');
  const bounds=crop?cropBounds(crop,bitmap.width,bitmap.height):{x:0,y:0,w:bitmap.width,h:bitmap.height};
  if(crop) {width=bounds.w;height=bounds.h;}
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>40_000_000) throw Error('Dimensi keluaran tidak valid atau melebihi 40 megapiksel.');
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(format==='jpg') {ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}
  ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,bounds.x,bounds.y,bounds.w,bounds.h,0,0,width,height);
  try {
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,FORMATS[format],quality/100));
    if(!blob||blob.type!==FORMATS[format]) throw Error('Browser ini belum mendukung format keluaran tersebut.');
    return {blob,width,height};
  } finally {canvas.width=1;canvas.height=1;}
}
