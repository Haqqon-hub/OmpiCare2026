// IMPLEMENTASI REFERENSI dari QA, hanya untuk memverifikasi test (bukan kode tim). Aturan: docs/TRUST_AND_SAFETY.md §4 & §8
const H=3600e3;
export const hitungLevel=(k:any,now:Date)=>{
  if(k.ditolak)return"ditolak";
  if(k.tindakLanjut||k.hasilLab==="negatif")return"selesai";
  const rec=k.laporan.filter((l:any)=>now.getTime()-l.waktu.getTime()<=24*H);
  const tot=rec.reduce((a:number,l:any)=>a+l.skor,0);
  const pel=new Set(rec.filter((l:any)=>l.skor>0).map((l:any)=>l.pelaporId)).size;
  const sin=tot>=3&&pel>=2;
  const was=sin&&k.konfirmasi&&k.disetujuAdmin;
  if(was&&k.hasilLab==="positif")return"terkonfirmasi";
  if(was)return"waspada"; if(sin)return"sinyal"; return"masuk";
};
export const kelompokkanKasus=(l:any,ka:any[])=>{const k=ka.find(x=>x.dapurId===l.dapurId&&l.waktu.getTime()-x.mulai.getTime()<72*H);return k?k.id:null;};
export const visibilitasPublik=(lv:string)=>({tampil:["sinyal","waspada","terkonfirmasi","selesai"].includes(lv),namaDapur:["waspada","terkonfirmasi","selesai"].includes(lv)});
export const penerimaPeringatan=(k:any,s:any[])=>k.level==="masuk"?[]:s.filter(x=>x.sppgId===k.dapurId);
export const bolehEksekusi=(a:any,ad:string[])=>{const need=["waspada","terkonfirmasi"].includes(a.levelKasus)?2:1;return new Set(ad).size>=need;};
