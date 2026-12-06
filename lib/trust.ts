// IMPLEMENTASI REFERENSI dari QA, hanya untuk memverifikasi test (bukan kode tim). Aturan: docs/TRUST_AND_SAFETY.md
export const labelTrust=(s:number)=>s>=80?"Baik":s>=60?"Cukup":"Perlu perhatian";
export const hitungTrustScore=(i:any)=>{
  const sl=i.slhs==="aktif"?40:i.slhs==="segera_berakhir"?25:0;
  let ins=30; for(const k of i.kasus90Hari){ if(k.tidakTerbukti)continue; ins-=k.level==="waspada"?10:20;} ins=Math.max(0,ins);
  const h=i.rataJamHakJawab; const re=h===null?20:h<24?20:h<72?10:0;
  const ap=Math.min(10,i.apresiasi30Hari/2);
  return sl+ins+re+ap;
};
