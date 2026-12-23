// Inti: format, tanggal, perhitungan dan penyimpanan. Tidak menyentuh tampilan.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ik=n=>`<svg class="k" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]||ICON.tag}</svg>`;
const num=v=>Number.isFinite(+v)?+v:0;
let MATA='Rp'; // awalan mata uang, dari Pengaturan
const rp=n=>{n=Math.round(num(n));return(n<0?'-':'')+MATA+Math.abs(n).toLocaleString('id-ID')};
const singkat=n=>{const a=Math.abs(n);const f=(x,u)=>(n<0?'-':'')+MATA+x.toLocaleString('id-ID',{maximumFractionDigits:1})+u;return a>=1e9?f(a/1e9,' M'):a>=1e6?f(a/1e6,' jt'):a>=1e4?f(a/1e3,' rb'):rp(n)};
const angka=s=>+String(s||'').replace(/\D/g,'').slice(0,13);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

// Tanggal selalu lokal, disimpan sebagai YYYY-MM-DD
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const tgl=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d||1)};
const kini=()=>ymd(new Date());
const geser=(s,n)=>{const d=tgl(s);d.setDate(d.getDate()+n);return ymd(d)};
const akhir=(y,m)=>new Date(y,m+1,0).getDate();
const geserBln=(s,n,hari)=>{const d=tgl(s),t=new Date(d.getFullYear(),d.getMonth()+n,1);t.setDate(Math.min(hari||d.getDate(),akhir(t.getFullYear(),t.getMonth())));return ymd(t)};
const selisih=(a,b)=>Math.round((Date.UTC(...ymdA(b))-Date.UTC(...ymdA(a)))/864e5);
const ymdA=s=>{const[y,m,d]=s.split('-').map(Number);return[y,m-1,d]};
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const sahTgl=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')&&ymd(tgl(s))===s;
const namaBln=ym=>`${BLN[+ym.slice(5,7)-1]} ${ym.slice(0,4)}`;
const namaTgl=s=>{if(!sahTgl(s))return'';const n=selisih(kini(),s);if(n===0)return'Hari ini';if(n===-1)return'Kemarin';if(n===1)return'Besok';const d=tgl(s);return`${HARI[d.getDay()]}, ${d.getDate()} ${BLN[d.getMonth()].slice(0,3)}${s.slice(0,4)!==kini().slice(0,4)?' '+s.slice(0,4):''}`};

const KAT_OUT=[['makan','Makan & dapur','makan'],['belanja','Belanja rumah','belanja'],['listrik','Listrik, air, internet','listrik'],['transport','Transport & bensin','transport'],['anak','Anak','anak'],['sekolah','Sekolah','sekolah'],['sehat','Kesehatan','sehat'],['cicilan','Cicilan & utang','cicilan'],['sosial','Sosial & ibadah','sosial'],['hiburan','Hiburan & jalan','hiburan'],['pakaian','Pakaian','pakaian'],['perbaikan','Servis & perbaikan','perbaikan'],['lain','Lainnya','lain']];
const KAT_IN=[['gaji','Gaji','gaji'],['usaha','Usaha','usaha'],['bonus','Bonus & THR','bonus'],['hadiah','Hadiah','bonus'],['lainin','Lainnya','lain']];
// Pengaruh tiap jenis transaksi ke saldo dompet. Hanya in/out yang dihitung sebagai pemasukan/pengeluaran.
const EFEK={in:1,out:-1,move:-1,save:-1,take:1,back:1,lend:-1,borrow:1,aset:-1,jual:1,kepri:-1,daripri:1};
const JENIS={move:'Pindah dompet',save:'Nabung',take:'Ambil tabungan',back:'Piutang dibayar',lend:'Meminjamkan',borrow:'Terima pinjaman',aset:'Beli aset',jual:'Jual aset',kepri:'Ke uang pribadi',daripri:'Dari uang pribadi'};

/* ---- data di memori ---- */
const KOL=['config','members','wallets','cats','budgets','bills','debts','goals','events','topics','shop','tasks','care','memories','notes','aset','rutin','pos','links','kartu','refleksi','pribadi','totalpri'];
const EMBER=['tx','chat']; // satu dokumen per bulan per orang, berisi banyak baris
const D={};let datar={};
const kosongkan=()=>{for(const k of[...KOL,...EMBER])D[k]={};datar={}};kosongkan();
const isi=k=>Object.entries(D[k]).map(([id,v])=>({...v,id}));
const semua=(k,hapus)=>{const c=k+(hapus?'!':'');if(!datar[c]){const a=[];for(const[doc,v]of Object.entries(D[k]))for(const[id,t]of Object.entries(v.items||{}))if(t&&!!t.del===!!hapus)a.push({...t,id,_doc:doc});a.sort((x,y)=>k==='tx'?String(y.date).localeCompare(String(x.date))||num(y.at)-num(x.at):num(x.at)-num(y.at));datar[c]=a}return datar[c]};
const TX=()=>semua('tx');

function saldo(w){let n=num(w.start);for(const t of TX()){if(t.wallet===w.id)n+=(EFEK[t.type]||0)*num(t.amt);if(t.type==='move'&&t.to===w.id)n+=num(t.amt)}return n}
const dompetAktif=()=>isi('wallets').filter(w=>!w.arc).sort((a,b)=>num(a.at)-num(b.at));
const jumlah=(ym,type,f)=>TX().reduce((n,t)=>t.type===type&&String(t.date).startsWith(ym)&&(!f||f(t))?n+num(t.amt):n,0);
const katSemua=type=>[...(type==='in'?KAT_IN:KAT_OUT).map(([id,name,icon])=>({id,name,icon})),...isi('cats').filter(c=>c.type===type).sort((a,b)=>num(a.at)-num(b.at)).map(c=>({id:c.id,name:c.name,icon:'tag',arc:c.arc}))];
const kat=(id,type)=>katSemua(type).find(c=>c.id===id)||{id,name:'Lainnya',icon:'lain'};
// Rentang tanggal anggaran. Bulan ini selalu berarti periode yang sedang berjalan.
const awalPeriode=()=>Math.min(28,Math.max(1,num(D.config.home?.tglAwal)||1));
const rentang=ym=>{const h=awalPeriode(),mundur=+kini().slice(8)<h?-1:0,a=geserBln(ym+'-01',mundur).slice(0,8)+p2(h);return[a,geser(geserBln(a,1),-1)]};
const jumlahAntara=(a,b,type,f)=>TX().reduce((n,t)=>t.type===type&&t.date>=a&&t.date<=b&&(!f||f(t))?n+num(t.amt):n,0);
const terkumpul=id=>TX().reduce((n,t)=>t.ref===id?n+(t.type==='save'?1:t.type==='take'?-1:0)*num(t.amt):n,0);
const terbayar=id=>TX().reduce((n,t)=>t.ref===id&&(t.type==='out'||t.type==='back')?n+num(t.amt):n,0);

// Kejadian berulang di rentang [a,b]
function ulangan(e,a,b){const r=[],hari=tgl(e.date).getDate();if(!sahTgl(e.date))return r;
  if(!e.rep){if(e.date>=a&&e.date<=b)r.push(e.date);return r}
  if(e.rep==='w'||e.rep==='d'){const l=e.rep==='w'?7:1;let s=e.date;if(s<a)s=geser(s,Math.ceil(selisih(s,a)/l)*l);for(;s<=b;s=geser(s,l))r.push(s);return r}
  const st=e.rep==='y'?12:1,A=tgl(a),E=tgl(e.date);let k=Math.max(0,Math.floor(((A.getFullYear()-E.getFullYear())*12+A.getMonth()-E.getMonth())/st));
  for(;;k++){const s=geserBln(e.date,k*st,hari);if(s>b)break;if(s>=a)r.push(s)}return r}
const lunas=(b,d)=>TX().some(t=>t.ref===b.id&&t.per===d.slice(0,7));
// Transaksi rutin: yang otomatis dicatat sendiri, yang manual muncul sebagai pengingat
const sudahRutin=(x,d)=>TX().some(t=>t.rut===x.id&&t.rper===d);
const jadwalRutin=(x,a,b)=>ulangan(x,a,b).filter(d=>d>=(x.sejak||'')&&(x.auto?d>kini():!sudahRutin(x,d)));
const servisLagi=c=>c.last&&num(c.months)>0?geserBln(c.last,num(c.months)):'';
function agenda(a,b){const r=[];
  for(const e of isi('events'))for(const d of ulangan(e,a,b))r.push({d,t:e.time||'',k:'ev',ic:'kal',id:e.id,n:e.title,s:e.place||'',who:e.who});
  for(const x of isi('bills'))for(const d of ulangan(x,a,b))if(!lunas(x,d))r.push({d,t:'',k:'bill',ic:'tagihan',id:x.id,n:x.name,s:rp(x.amt)});
  for(const x of isi('debts')){const s=num(x.total)-terbayar(x.id);if(sahTgl(x.due)&&s>0&&x.due>=a&&x.due<=b)r.push({d:x.due,t:'',k:'debt',ic:'utang',id:x.id,n:(x.kind==='h'?'Utang ke ':'Piutang ')+x.who,s:'Sisa '+rp(s)})}
  for(const x of isi('rutin'))for(const d of jadwalRutin(x,a,b))r.push({d,t:'',k:'rutin',ic:'ulang',id:x.id,n:x.note||JENIS[x.type]||'Transaksi rutin',s:rp(x.amt)+(x.auto?', tercatat otomatis':'')});
  for(const x of isi('tasks'))if(!x.done&&sahTgl(x.due)&&x.due>=a&&x.due<=b)r.push({d:x.due,t:'',k:'task',ic:'tugas',id:x.id,n:x.title,s:'Tugas',who:x.who});
  for(const x of isi('care')){const d=servisLagi(x);if(d&&d>=a&&d<=b)r.push({d,t:'',k:'care',ic:'servis',id:x.id,n:'Servis '+x.name,s:num(x.km)&&num(x.kmEvery)?'atau di km '+(num(x.km)+num(x.kmEvery)).toLocaleString('id-ID'):''})}
  const w=D.config.home?.wed;if(sahTgl(w))for(const d of ulangan({date:w,rep:'y'},a,b)){const n=+d.slice(0,4)-+w.slice(0,4);if(n>0)r.push({d,t:'',k:'wed',ic:'cinta',id:'wed',n:`Ulang tahun pernikahan ke-${n}`,s:''})}
  return r.sort((x,y)=>x.d.localeCompare(y.d)||x.t.localeCompare(y.t))}

// "beli sayur 50rb" -> {amt,note,cat,type,date}
const KUNCI=[['makan',/sayur|beras|lauk|makan|ayam|ikan|telur|minyak|dapur|gofood|grabfood|kopi|jajan|sarapan|warung|galon|gas\b|bakso|buah|susu/],['listrik',/listrik|token|pln|pdam|\bair\b|wifi|internet|indihome|pulsa|kuota/],['transport',/bensin|pertalite|pertamax|parkir|tol\b|ojek|gojek|grab\b|bus|kereta|angkot/],['anak',/popok|anak|mainan|pampers/],['sekolah',/sekolah|spp|buku|les\b|seragam/],['sehat',/obat|dokter|klinik|apotek|vitamin|rumah sakit|bpjs/],['cicilan',/cicilan|kredit|kpr|angsuran|paylater|utang|hutang/],['sosial',/infak|infaq|sedekah|zakat|arisan|kondangan|sumbangan|qurban|kurban/],['hiburan',/nonton|bioskop|liburan|jalan-jalan|wisata|netflix/],['perbaikan',/servis|service|oli|bengkel|tukang|ban\b/],['pakaian',/baju|sepatu|celana|kerudung|jilbab|sandal/],['belanja',/belanja|sabun|deterjen|indomaret|alfamart|supermarket|shopee|tokopedia|pasar/]];
function bacaCepat(s){const teks=String(s).trim(),l=teks.toLowerCase();let best=null;
  for(const m of l.matchAll(/(\d+(?:[.,]\d+)*)\s*(ribu|rb|juta|jt|k)?(?![a-z0-9])/g)){let v=m[1],u=m[2],n;const rib=/^\d{1,3}([.,]\d{3})+$/.test(v);
    n=rib?+v.replace(/[.,]/g,''):u?parseFloat(v.replace(',','.')):+v.replace(/[.,]/g,'');if(u)n*=/^(rb|ribu|k)$/.test(u)?1e3:1e6;
    if(!best||(!!u&&!best.u)||(!!u===!!best.u&&n>best.n))best={n:Math.round(n),u:!!u,raw:m[0].trim()}}
  let note=teks;if(best){const i=l.indexOf(best.raw);note=teks.slice(0,i)+teks.slice(i+best.raw.length)}
  const masuk=/\b(gaji|gajian|bonus|thr|dapat|terima|diterima|pemasukan|jualan|omzet)\b/.test(l);
  const date=/\bkemarin\b/.test(l)?geser(kini(),-1):kini();
  note=note.replace(/\b(kemarin|rp)\b\.?/gi,' ').replace(/\s+/g,' ').trim();note=note.charAt(0).toUpperCase()+note.slice(1);
  const cat=masuk?(/gaji/.test(l)?'gaji':/bonus|thr/.test(l)?'bonus':/jual|omzet/.test(l)?'usaha':'lainin'):(KUNCI.find(([,r])=>r.test(l))||['lain'])[0];
  return{amt:best?best.n:0,note,cat,type:masuk?'in':'out',date}}

/* ---- penyimpanan ---- */
const bersih=o=>JSON.parse(JSON.stringify(o));
function gabung(a,b){const r={...a};for(const[k,v]of Object.entries(b))r[k]=v&&typeof v==='object'&&!Array.isArray(v)&&r[k]&&typeof r[k]==='object'?gabung(r[k],v):v;return r}
function gudangContoh(awal){const m=bersih(awal),dengar={};const kabar=c=>dengar[c]?.(m[c]||{},false);const pt=p=>{const i=p.lastIndexOf('/');return[p.slice(0,i),p.slice(i+1)]};
  return{contoh:true,pantau(c,cb){dengar[c]=cb;cb(m[c]||{},false);return()=>delete dengar[c]},
    async ada(p){const[c,i]=pt(p);return!!m[c]?.[i]},
    async set(p,d){const[c,i]=pt(p);m[c]={...m[c],[i]:bersih(d)};kabar(c)},
    async update(p,d){const[c,i]=pt(p);if(!m[c]?.[i])throw{code:'invalid_argument'};m[c]={...m[c],[i]:gabung(m[c][i],bersih(d))};kabar(c)},
    async delete(p){const[c,i]=pt(p);m[c]={...m[c]};delete m[c][i];kabar(c)}}}
function gudangAsli(db){return{
  pantau:(c,cb,err)=>db.collection(c).onSnapshot(s=>cb(Object.fromEntries(s.docs.map(d=>[d.id,d.data()])),s.metadata.fromCache),err),
  ada:async p=>(await db.doc(p).get()).exists,
  set:(p,d)=>db.doc(p).set(bersih(d)),update:(p,d)=>db.doc(p).update(bersih(d)),delete:p=>db.doc(p).delete()}}

let G=null;const antre={};
// Satu tulisan pada satu waktu untuk tiap dokumen
const urut=(p,fn)=>{const g=G;const r=(antre[p]||Promise.resolve()).catch(()=>{}).then(()=>fn(g));antre[p]=r;return r};
const Simpan={
  baru:(k,d,id=uid())=>urut(k+'/'+id,g=>g.set(k+'/'+id,{at:Date.now(),...d})).then(()=>id),
  ubah:(k,id,d)=>urut(k+'/'+id,g=>g.update(k+'/'+id,d)),
  hapus:(k,id)=>urut(k+'/'+id,g=>g.delete(k+'/'+id)),
  // Baris dalam dokumen bulanan. Dokumen terpisah per orang, jadi isian suami dan istri tidak saling menimpa.
  baris(k,awalan,siapa,item,kepala={}){const id=uid(),ym=kini().slice(0,7);let n=1,doc;
    do doc=[awalan,ym,siapa,n++].filter(Boolean).join('~');while(D[k][doc]&&JSON.stringify(D[k][doc]).length>150000);
    const p=k+'/'+doc,b={at:Date.now(),by:siapa,...item};
    return urut(p,async g=>{if(await g.ada(p))await g.update(p,{items:{[id]:b}});else await g.set(p,{...kepala,items:{[id]:b}})}).then(()=>({id,_doc:doc}))},
  // Banyak baris sekaligus ke satu dokumen tetap, dipakai impor dan transaksi rutin
  kumpulan:(k,doc,items)=>urut(k+'/'+doc,async g=>{const p=k+'/'+doc;if(await g.ada(p))await g.update(p,{items});else await g.set(p,{items})}),
  ubahBaris:(k,t,d)=>urut(k+'/'+t._doc,g=>g.update(k+'/'+t._doc,{items:{[t.id]:d}})),
};
