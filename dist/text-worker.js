import { processText } from './text-core.mjs';
self.onmessage=({data})=>{try{self.postMessage({id:data.id,result:processText(data.payload)});}catch(error){self.postMessage({id:data.id,error:error.message||'Teks gagal diproses.'});}};
