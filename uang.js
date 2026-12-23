// Keuangan tambahan: ringkasan, dompet, rutin, aset, alokasi, pos, uang pribadi, dan alat hitung.
const tglPendek=s=>{const d=tgl(s);return`${d.getDate()} ${BLN[d.getMonth()].slice(0,3)}`};
const ringkasRp=n=>{const a=Math.abs(n),f=(x,u)=>x.toLocaleString('id-ID',{maximumFractionDigits:x<10?1:0})+u;return a>=999.5e6?f(a/1e9,'M'):a>=999500?f(a/1e6,'jt'):a>=1e3?f(a/1e3,'rb'):f(a,'')};
const judulBlok=(t,kanan='')=>`<div class="kep judul"><h2>${t}</h2>${kanan}</div>`;
const petak=a=>`<div class="petak">${a.map(([aksi,id,ic,t])=>btn(aksi,id,`<span>${ik(ic)}</span>${t}`)).join('')}</div>`;

/* ---- kekayaan bersih ---- */
const JENIS_ASET=[['properti','Rumah & tanah','rumah'],['kendaraan','Kendaraan','transport'],['emas','Emas & perhiasan','koin'],['deposito','Deposito','bank'],['saham','Saham & reksa dana','aset'],['usaha','Usaha','usaha'],['elektronik','Elektronik','listrik'],['lain','Lainnya','lain']];
const jenisAset=k=>JENIS_ASET.find(x=>x[0]===k)||JENIS_ASET[JENIS_ASET.length-1];
const asetAktif=()=>isi('aset').filter(a=>!a.arc);
// Nilai aset di akhir bulan ym: catatan nilai terakhir sampai bulan itu
function nilaiAset(a,ym){if(!ym)return a.arc?0:num(a.val);if(a.arc&&String(a.jual||'').slice(0,7)<=ym)return 0;
  const h=Object.entries(a.hist||{}).sort((x,y)=>x[0].localeCompare(y[0])),l=h.filter(([k])=>k<=ym).pop();if(l)return num(l[1]);return a.beli?0:num(h[0]?.[1]??a.val)}
// Neraca sampai tanggal tertentu. Tanpa tanggal berarti sekarang.
function neraca(sampai){const tx=sampai?TX().filter(t=>t.date<=sampai):TX(),ym=sampai?.slice(0,7),milik={s:0,i:0,b:0,'':0};let dompet=0,tabung=0,aset=0,piutang=0,utang=0;
  const bersihW={};for(const t of tx){bersihW[t.wallet]=(bersihW[t.wallet]||0)+(EFEK[t.type]||0)*num(t.amt);if(t.type==='move')bersihW[t.to]=(bersihW[t.to]||0)+num(t.amt)}
  for(const w of isi('wallets')){const n=num(w.start)+(bersihW[w.id]||0);if(w.arc&&!n)continue;dompet+=n;milik[milik[w.own]===undefined?'':w.own]+=n}
  for(const t of tx)if(D.goals[t.ref]&&/^(save|take)$/.test(t.type))tabung+=(t.type==='save'?1:-1)*num(t.amt);
  for(const a of isi('aset')){const n=nilaiAset(a,ym);aset+=n;milik[milik[a.own]===undefined?'':a.own]+=n}
  for(const d of isi('debts')){const asal=TX().find(t=>t.ref===d.id&&/^(borrow|lend)$/.test(t.type));if(sampai&&asal&&asal.date>sampai)continue;const n=Math.max(0,num(d.total)-tx.reduce((s,t)=>t.ref===d.id&&/^(out|back)$/.test(t.type)?s+num(t.amt):s,0));d.kind==='h'?utang+=n:piutang+=n}
  milik.b+=tabung+piutang-utang;return{dompet,tabung,aset,piutang,utang,milik,total:dompet+tabung+aset+piutang-utang}}
function kartuBersih(){const n=neraca(),akhirLalu=geser(kini().slice(0,8)+'01',-1),l=neraca(akhirLalu),s=n.total-l.total,nb=BLN[+akhirLalu.slice(5,7)-1];
  return`<div class="item"><small>Kekayaan bersih</small><p class="saldo">${naik('bersih',n.total)}</p><small>${s?`${s>0?'Naik':'Turun'} ${rp(Math.abs(s))} dari akhir ${nb}`:`Sama dengan akhir ${nb}`}</small>
  <div class="milik">${[['s',nm('s')],['i',nm('i')],['b','Bersama'],['','Belum ada pemilik']].filter(([k])=>n.milik[k]).map(([k,t])=>`<span><small>${esc(t)}</small><b>${rp(n.milik[k])}</b></span>`).join('')}</div></div>`}

/* ---- ringkasan ---- */
function petaBelanja(ym){const n=akhir(+ym.slice(0,4),+ym.slice(5)-1),h=Array(n+1).fill(0);for(const t of TX())if(t.type==='out'&&String(t.date).startsWith(ym))h[+t.date.slice(8)]+=num(t.amt);
  const mx=Math.max(...h),boros=h.indexOf(mx),geserAwal=(tgl(ym+'-01').getDay()+6)%7,ada=h.filter(Boolean).sort((a,b)=>a-b),ting=v=>v?1+Math.min(4,Math.floor(ada.filter(x=>x<v).length/ada.length*5)):0;
  return`<div class="bln">${btn('bln','-1',ik('kiri'),'ib').replace('<button','<button aria-label="Bulan sebelumnya"')}<h2>${namaBln(ym)}</h2>${btn('bln','1',ik('kanan'),'ib').replace('<button','<button aria-label="Bulan berikutnya"')}</div>
  <div class="peta">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(x=>`<u>${x}</u>`).join('')}${'<i></i>'.repeat(geserAwal)}${h.slice(1).map((v,i)=>{const d=ym+'-'+p2(i+1);return`<button data-a="catat-tgl" data-id="${d}" class="p${ting(v)} ${d===kini()?'kini':''}" ${d>kini()?'disabled':''} aria-label="${i+1} ${BLN[+ym.slice(5)-1]}, ${v?'keluar '+rp(v):'tidak ada pengeluaran'}. Catat.">${i+1}<b>${v?ringkasRp(v):''}</b></button>`}).join('')}</div>
  <p class="catatan peta-ket"><span>${mx?`Paling boros ${HARI[tgl(ym+'-'+p2(boros)).getDay()]} ${boros}, ${rp(mx)}`:'Belum ada pengeluaran'}</span><span class="skala">sedikit ${[1,2,3,4,5].map(i=>`<i class="p${i}"></i>`).join('')} banyak</span></p>`}
function uMenu(){const a=anggaran(kini().slice(0,7)),awas=a.r.filter(x=>x.p>=x.amt*.8).sort((x,y)=>y.p/y.amt-x.p/x.amt),I={tx:'riwayat',ang:'anggar',bill:'tagihan',debt:'utang',goal:'target',lap:'lap',dompet:'uang',rutin:'ulang',aset:'aset',alok:'alok',pos:'bendera',pri:'kunci'};
  return kartuBersih()+`<div class="item">${judulBlok('Menu keuangan',btn('view','atur/tampil','Atur','tx'))}${petak(Object.entries(tampak(UT)).filter(([k])=>I[k]).map(([k,t])=>['utab',k,I[k],t]))}</div>
  <div class="item">${judulBlok('Alat bantu')}<div class="tbl">${btn('alat','kpr',ik('hitung')+'Simulasi cicilan dan KPR','btn lunak kecil')}${btn('alat','didik',ik('topi')+'Dana pendidikan','btn lunak kecil')}${btn('rtab2','belanja',ik('belanja')+'Daftar belanja','btn lunak kecil')}</div></div>
  <div class="item">${judulBlok('Kalender belanja','<small>Ketuk tanggal untuk mencatat</small>')}${petaBelanja(st.bln)}</div>
  <div class="item">${judulBlok('Perlu perhatian')}${awas.length?awas.map(x=>`<button class="brs" data-a="budget" data-id="${esc(x.id)}"><span class="ik">${ik(kat(x.id,'out').icon)}</span><span class="t"><b>${esc(kat(x.id,'out').name)}</b><small class="${x.p>x.amt?'telat':''}">${x.p>x.amt?'Lewat '+rp(x.p-x.amt):'Tinggal '+rp(x.amt-x.p)}</small>${bar(x.p/x.amt*100,x.p>x.amt?'lebih':'')}</span></button>`).join(''):`<p class="catatan">${a.r.length?'Semua kategori masih aman.':'Belum ada anggaran. Atur dulu supaya kategori yang hampir habis muncul di sini.'}</p>`}</div>`}

/* ---- dompet ---- */
function uDompet(){const a=dompetAktif(),tot=a.reduce((n,w)=>n+saldo(w),0),th=a.reduce((n,w)=>n+Math.min(num(w.tahan),Math.max(0,saldo(w))),0);
  return`<div class="item"><small>Saldo yang bisa dipakai</small><p class="saldo">${rp(tot-th)}</p>${th?`<small>${rp(th)} mengendap tidak ikut dihitung</small>`:''}<div class="tbl">${btn('form','move',ik('pindah')+'Pindah uang','btn kecil')}</div></div>`+
  a.map(w=>`<div class="item"><div class="kep"><div><b class="a">${esc(w.name)}</b><small>${w.own?'Milik '+esc(w.own==='b'?'bersama':nm(w.own)):'Pemilik belum diisi'}${num(w.tahan)?', mengendap '+rp(w.tahan):''}</small></div><b>${rp(saldo(w))}</b></div><div class="tbl">${btn('dom-lihat',w.id,'Lihat transaksi','btn kecil')}${btn('wallet',w.id,'Ubah','btn lunak kecil')}</div></div>`).join('')}

/* ---- transaksi rutin ---- */
const KAPAN={d:'tiap hari',w:'tiap minggu',m:'tiap bulan',y:'tiap tahun'};
function uRutin(){const a=isi('rutin').sort((x,y)=>num(x.at)-num(y.at));if(!a.length)return kosong('Gaji, uang jajan, langganan, setoran tabungan. Isi sekali, lalu tercatat sendiri atau diingatkan sesuai jadwal.','form','rutin','Buat transaksi rutin');const T=kini();
  return a.map(x=>{const n=x.arc?'':jadwalRutin(x,geser(T,-62),geserBln(T,13))[0];return`<div class="item"><div class="kep"><div><b class="a">${esc(x.note||JENIS[x.type]||'Transaksi rutin')}</b><small>${KAPAN[x.rep]||'sekali'}, ${x.auto?'dicatat otomatis':'diingatkan'}</small><small class="${!x.arc&&n&&n<T?'telat':''}">${x.arc?'Dihentikan sementara':n?(n<T?'Belum dicatat, ':'Berikutnya ')+tk(n):'Tidak ada jadwal lagi'}</small></div><b class="${EFEK[x.type]>0?'plusn':''}">${EFEK[x.type]>0?'+':x.type==='move'?'':'-'}${rp(x.amt)}</b></div><div class="tbl">${n&&!x.auto?`<button class="btn kecil" data-a="ag-rutin" data-id="${esc(x.id)}" data-d="${n}">Catat</button>`:''}${btn('rutin-henti',x.id,x.arc?'Lanjutkan':'Hentikan','btn lunak kecil')}${btn('rutin',x.id,'Ubah','btn lunak kecil')}</div></div>`}).join('')}
const isiRutin=(x,d)=>{const t={type:x.type,amt:num(x.amt),note:x.note||'',wallet:x.wallet,date:d,rut:x.id,rper:d};if(x.type==='move')t.to=x.to;if(x.type==='save')t.ref=x.goal;if(/^(in|out)$/.test(x.type))t.cat=x.cat;return t};
FORM.rutin={j:x=>x.id?'Ubah transaksi rutin':'Transaksi rutin baru',f:x=>{const t=x.d.type;return[{n:'type',t:'seg',l:'Jenis',o:()=>[['out','Keluar'],['in','Masuk'],['move','Pindah'],['save','Nabung']]},{n:'amt',t:'uang',l:'Jumlah',gede:1},{n:'note',t:'teks',l:'Keterangan',ph:t==='in'?'Gaji bulanan':'Uang jajan anak'},
    /^(in|out)$/.test(t)&&{n:'cat',t:'chips',l:'Kategori',o:()=>oKat(t,x.d.cat)},{n:'wallet',t:'pilih',l:t==='move'?'Dari dompet':'Dompet',o:()=>withArc(x.d.wallet)},t==='move'&&{n:'to',t:'pilih',l:'Ke dompet',o:()=>withArc(x.d.to)},t==='save'&&{n:'goal',t:'pilih',l:'Untuk target',o:()=>isi('goals').map(g=>[g.id,g.name])},
    {n:'date',t:'tgl',l:'Mulai tanggal'},{n:'rep',t:'pilih',l:'Berulang',o:()=>[['m','Tiap bulan'],['w','Tiap minggu'],['d','Tiap hari'],['y','Tiap tahun']]},{n:'auto',t:'seg',l:'Saat waktunya tiba',o:()=>[['ya','Catat otomatis'],['','Ingatkan saja']]}]},
  awal:()=>({type:'out',date:kini(),rep:'m',auto:'ya',wallet:wAwal(),cat:'lain'}),
  async s(v,x){wajib(v.amt>0,'Isi jumlahnya dulu.');wajib(sahTgl(v.date),'Isi tanggal mulainya.');wajib(v.wallet,'Buat dompet dulu di Keuangan.');if(v.type==='move')wajib(v.to&&v.to!==v.wallet,'Pilih dompet tujuan yang berbeda.');if(v.type==='save')wajib(v.goal,'Buat target tabungan dulu.');if(/^(in|out)$/.test(v.type)&&!v.cat)v.cat=v.type==='in'?'lainin':'lain';
    const d=x.id?D.rutin[x.id]:null;if(!d||d.date!==v.date||d.rep!==v.rep||(d.auto||'')!==v.auto)v.sejak=kini();x.id?await Simpan.ubah('rutin',x.id,v):await Simpan.baru('rutin',{by:st.aku,...v})}};
function gantiRutin(){const v=nilai();form.x.d.type=v.type;delete v.cat;const x=form.x;x.struk=true;buka('rutin',x,v)}
// Catat transaksi rutin yang waktunya sudah tiba. Kuncinya tetap, jadi dua HP tidak mencatat dua kali.
const dicatat=new Set;
function catatRutin(){if(!G||G.contoh||!bisaTulis)return;const T=kini();
  for(const x of isi('rutin')){if(!x.auto||x.arc||!D.wallets[x.wallet])continue;
    for(const d of ulangan(x,x.sejak>x.date?x.sejak:x.date,T)){const doc=d.slice(0,7)+'~r~'+(x.by||'s'),id=`r-${x.id}-${d}`;if(D.tx[doc]?.items?.[id]||dicatat.has(id))continue;dicatat.add(id);
      Simpan.kumpulan('tx',doc,{[id]:{at:tgl(d).getTime(),by:x.by||'s',...isiRutin(x,d)}}).catch(e=>{dicatat.delete(id);console.error(e)})}}}

/* ---- aset ---- */
function uAset(){const n=neraca(),b=(t,v,c='')=>v||c?`<div class="kep"><span>${t}</span><b>${c}${rp(v)}</b></div>`:'';
  return kartuBersih()+`<div class="item neraca">${b('Dompet dan rekening',n.dompet)}${b('Tabungan target',n.tabung)}${b('Aset',n.aset)}${b('Uang di orang',n.piutang)}${n.utang?b('Utang',n.utang,'-'):''}<small>Uang pribadi masing-masing tidak ikut dihitung.</small></div>`+
  (asetAktif().sort((x,y)=>num(y.val)-num(x.val)).map(a=>{const h=Object.entries(a.hist||{}).sort(),aw=num(h[0]?.[1]),s=num(a.val)-aw,j=jenisAset(a.kind);return`<div class="item"><div class="kep"><div><b class="a">${esc(a.name)}</b><small>${esc(j[1])}${a.own?', milik '+esc(a.own==='b'?'bersama':nm(a.own)):''}</small>${s?`<small>${s>0?'Naik':'Turun'} ${rp(Math.abs(s))} sejak ${namaBln(h[0][0])}</small>`:''}</div><b>${rp(a.val)}</b></div><div class="tbl">${btn('aset',a.id,'Perbarui nilai','btn kecil')}${btn('aset-jual',a.id,'Jual','btn lunak kecil')}</div></div>`}).join('')||kosong('Catat rumah, kendaraan, emas atau investasi supaya kekayaan bersih kalian terlihat utuh.','form','aset','Tambah aset'))}
FORM.aset={j:x=>x.id?'Ubah aset':'Aset baru',f:x=>[{n:'name',t:'teks',l:'Nama aset',ph:'Emas Antam 10 gram'},{n:'val',t:'uang',l:x.id?'Nilai sekarang':'Nilai atau harga beli',gede:1},{n:'kind',t:'chips',l:'Jenis',o:()=>JENIS_ASET},{n:'own',t:'seg',l:'Milik',o:oSiapa},!x.id&&{n:'w',t:'pilih',l:'Dibeli dari dompet mana',o:()=>[['','Sudah dimiliki, jangan ubah saldo'],...oDompet()]},{n:'note',t:'area',l:'Catatan',ph:'Lokasi surat, nomor seri'}],awal:()=>({own:'b',kind:'lain'}),
  async s(v,x){wajib(v.name,'Isi nama asetnya.');wajib(v.val>0,'Isi nilainya dulu.');const w=v.w;delete v.w;v.hist={[kini().slice(0,7)]:v.val};if(x.id)return Simpan.ubah('aset',x.id,v);
    const id=await Simpan.baru('aset',{by:st.aku,...v,...(w?{beli:kini()}:{})});if(w)await Simpan.baris('tx','',st.aku,{type:'aset',amt:v.val,wallet:w,date:kini(),note:'Beli '+v.name,ref:id})}};
SESUDAH.aset=async(x,v)=>Simpan.ubah('aset',x.ref,{arc:true,jual:v.date,harga:v.amt});

/* ---- alokasi ---- */
const GOL=[['b','Kebutuhan'],['i','Keinginan'],['t','Tabungan & investasi']];
const alokasi=()=>({p:[50,30,20],...D.config.alokasi});
const golKat=id=>D.config.alokasi?.k?.[id]||(/^(hiburan|pakaian)$/.test(id)?'i':'b');
function uAlok(){const al=alokasi(),ym=st.bln,masuk=jumlah(ym,'in'),dasar=masuk||num(al.dasar),pakai={b:0,i:0,t:0};for(const t of TX()){if(!String(t.date).startsWith(ym))continue;if(t.type==='out')pakai[golKat(t.cat)]+=num(t.amt);if(/^(save|aset)$/.test(t.type))pakai.t+=num(t.amt);if(/^(take|jual)$/.test(t.type))pakai.t-=num(t.amt)}
  return`<div class="item"><small>${masuk?'Pemasukan bulan ini':dasar?'Perkiraan pemasukan':'Belum ada pemasukan bulan ini'}</small><p class="saldo">${rp(dasar)}</p><div class="tbl">${btn('form','alokasi','Ubah pembagian','btn kecil')}</div></div>`+
  GOL.map(([k,t],i)=>{const j=dasar*num(al.p[i])/100,p=pakai[k],lewat=k!=='t'&&p>j;return`<div class="item"><div class="kep"><div><b class="a">${t}</b><small>Jatah ${num(al.p[i])}%, ${rp(j)}</small></div><b>${rp(p)}</b></div>${bar(j?p/j*100:0,lewat&&j?'lebih':'')}<small class="${lewat&&j?'telat':''}">${!j?'Isi pemasukan dulu':k==='t'?(p>=j?'Target tercapai':'Kurang '+rp(j-p)+' lagi'):lewat?'Lewat '+rp(p-j):'Sisa '+rp(j-p)}</small></div>`}).join('')+
  `<div class="item">${judulBlok('Golongan kategori')}<p class="catatan">Ketuk untuk memindahkan antara kebutuhan dan keinginan.</p>${katSemua('out').filter(c=>!c.arc).map(c=>`<button class="brs" data-a="alok-kat" data-id="${esc(c.id)}"><span class="ik">${ik(c.icon)}</span><span class="t"><b>${esc(c.name)}</b></span><span class="n ${golKat(c.id)==='i'?'plusn':''}">${golKat(c.id)==='i'?'Keinginan':'Kebutuhan'}</span></button>`).join('')}</div>`}
FORM.alokasi={j:()=>'Pembagian pemasukan',f:()=>[...GOL.map(([k,t],i)=>({n:'p'+i,t:'angka',l:t+' (%)',ph:'0'})),{n:'dasar',t:'uang',l:'Perkiraan pemasukan per bulan, dipakai saat belum ada yang tercatat'}],awal:()=>{const a=alokasi();return{p0:a.p[0],p1:a.p[1],p2:a.p[2],dasar:a.dasar}},
  async s(v){wajib(v.p0+v.p1+v.p2===100,`Jumlahnya harus 100%. Sekarang ${v.p0+v.p1+v.p2}%.`);await taruh('config','alokasi',{p:[v.p0,v.p1,v.p2],dasar:v.dasar})}};
const taruh=(k,id,d)=>D[k][id]?Simpan.ubah(k,id,d):Simpan.baru(k,d,id);

/* ---- pos dan event ---- */
function uPos(){const a=isi('pos').filter(p=>!p.arc).sort((x,y)=>num(y.at)-num(x.at));if(!a.length)return kosong('Kelompokkan pengeluaran untuk satu keperluan, misalnya mudik, renovasi atau pesta ulang tahun. Pilih posnya saat mencatat.','form','pos','Buat pos');
  return a.map(p=>{const t=TX().filter(t=>t.pos===p.id),k=t.reduce((n,x)=>x.type==='out'?n+num(x.amt):n,0),m=t.reduce((n,x)=>x.type==='in'?n+num(x.amt):n,0),b=num(p.budget);return`<div class="item"><div class="kep"><div><b class="a">${esc(p.name)}</b><small>${p.kind==='event'?'Event':'Pos'}${p.date?', '+namaTgl(p.date):''}, ${t.length} transaksi</small>${m?`<small>Masuk ${rp(m)}</small>`:''}${b?`<small class="${k>b?'telat':''}">${k>b?'Lewat '+rp(k-b):'Sisa '+rp(b-k)} dari ${rp(b)}</small>`:''}</div><b>${rp(k)}</b></div>${b?bar(k/b*100,k>b?'lebih':''):''}<div class="tbl">${btn('pos-catat',p.id,'Catat','btn kecil')}${btn('pos-lihat',p.id,'Lihat transaksi','btn lunak kecil')}${btn('pos',p.id,'Ubah','btn lunak kecil')}</div></div>`}).join('')}
FORM.pos={j:x=>x.id?'Ubah pos':'Pos atau event baru',f:()=>[{n:'name',t:'teks',l:'Nama',ph:'Mudik Lebaran'},{n:'kind',t:'seg',l:'Jenis',o:()=>[['pos','Pos rutin'],['event','Event sekali']]},{n:'budget',t:'uang',l:'Batas biaya (boleh kosong)',gede:1},{n:'date',t:'tgl',l:'Tanggal acara (boleh kosong)'}],awal:()=>({kind:'pos'}),s:dok('pos',v=>wajib(v.name,'Isi namanya.'))};

/* ---- uang pribadi: isinya hanya bisa dibaca pemiliknya, dijaga aturan akses di server ---- */
const idku=()=>G?.contoh?st.aku:meId;
const milikku=x=>String(x._doc||x.id).startsWith(idku()+'~');
const pindahPri=(u=idku())=>TX().filter(t=>t.pri===u);
const asetPri=()=>isi('pribadi').filter(x=>x.j==='a'&&milikku(x));
const saldoPri=()=>semua('pribadi').filter(milikku).reduce((n,t)=>n+(t.type==='in'?1:-1)*num(t.amt),0)+pindahPri().reduce((n,t)=>n+(t.type==='kepri'?1:-1)*num(t.amt),0);
const totalPri=()=>saldoPri()+asetPri().reduce((n,a)=>n+num(a.val),0);
function uPri(){const a=[...semua('pribadi').filter(milikku),...pindahPri().map(t=>({...t,luar:1}))].sort((x,y)=>String(y.date).localeCompare(String(x.date))||num(y.at)-num(x.at)),as=asetPri(),l=isi('totalpri').filter(x=>x.id!==idku()),ps=TX().filter(t=>t.pri&&t.pri!==idku()).slice(0,10);
  return`<div class="item"><small>Uang pribadi ${esc(nm(st.aku))}</small><p class="saldo">${rp(saldoPri())}</p><small>Pasangan hanya melihat totalnya dan tiap pindahan dari atau ke dompet keluarga.</small><div class="tbl">${btn('pri-pindah','kepri','Isi dari dompet','btn kecil')}${btn('pri-pindah','daripri','Kembalikan ke dompet','btn lunak kecil')}</div></div>
  <div class="item">${judulBlok('Aset pribadi',btn('form','priaset','Tambah','tx'))}${as.map(x=>`<button class="brs" data-a="priaset" data-id="${esc(x.id)}"><span class="ik">${ik('koin')}</span><span class="t"><b>${esc(x.name)}</b></span><span class="n">${rp(x.val)}</span></button>`).join('')||'<p class="catatan">Belum ada.</p>'}</div>
  <div class="item">${judulBlok('Catatan pribadi')}${a.slice(0,100).map(t=>`<button class="brs" data-a="${t.luar?'tx':'pritx'}" data-id="${esc(t.id)}"><span class="ik">${ik(t.luar?'pindah':t.type==='in'?'gaji':'kunci')}</span><span class="t"><b>${esc(t.note||(t.luar?JENIS[t.type]:t.type==='in'?'Uang masuk':'Uang keluar'))}</b><small>${tk(t.date)}${t.luar?', terlihat pasangan':''}</small></span><span class="n ${/^(in|kepri)$/.test(t.type)?'plusn':''}">${/^(in|kepri)$/.test(t.type)?'+':'-'}${rp(t.amt)}</span></button>`).join('')||'<p class="catatan">Belum ada catatan.</p>'}</div>`+
  l.map(x=>`<div class="item">${judulBlok('Total pribadi '+esc(nm(x.r)),`<b>${rp(x.n)}</b>`)}${ps.filter(t=>t.pri===x.id).map(t=>`<p class="catatan">${tk(t.date)}: ${JENIS[t.type].toLowerCase()} ${rp(t.amt)}</p>`).join('')}</div>`).join('')+
  '<p class="catatan" style="padding-top:14px">Pemegang akun Supabase aplikasi ini secara teknis tetap bisa membuka seluruh isi database.</p>'}
FORM.pritx={j:x=>x.id?'Ubah catatan pribadi':'Catatan pribadi',f:()=>[{n:'type',t:'seg',l:'Jenis',o:()=>[['out','Uang keluar'],['in','Uang masuk']]},{n:'amt',t:'uang',l:'Jumlah',gede:1},{n:'note',t:'teks',l:'Keterangan'},{n:'date',t:'tgl',l:'Tanggal'}],awal:()=>({type:'out',date:kini()}),
  async s(v,x){wajib(idku(),'Akun belum terbaca. Muat ulang aplikasi.');wajib(v.amt>0,'Isi jumlahnya dulu.');wajib(sahTgl(v.date),'Tanggalnya belum benar.');if(x.id)await Simpan.ubahBaris('pribadi',x.d,v);else await Simpan.baris('pribadi',idku(),st.aku,v)},
  async del(x){const t=x.d;await Simpan.ubahBaris('pribadi',t,{del:Date.now()});toast('Catatan dihapus',()=>Simpan.ubahBaris('pribadi',t,{del:null}))}};
FORM.priaset={j:x=>x.id?'Ubah aset pribadi':'Aset pribadi baru',f:()=>[{n:'name',t:'teks',l:'Nama'},{n:'val',t:'uang',l:'Nilai sekarang',gede:1}],awal:()=>({}),async s(v,x){wajib(idku(),'Akun belum terbaca. Muat ulang aplikasi.');wajib(v.name,'Isi namanya.');wajib(v.val>0,'Isi nilainya dulu.');x.id?await Simpan.ubah('pribadi',x.id,v):await Simpan.baru('pribadi',{j:'a',...v},idku()+'~a~'+uid())}};
// Total yang boleh dilihat pasangan ditulis ulang setiap berubah
function kabarkanPribadi(){if(!G||G.contoh||!meId||!bisaTulis||!st.aku)return;const n=totalPri(),l=D.totalpri[meId];if(l?l.n!==n||l.r!==st.aku:n)taruh('totalpri',meId,{n,r:st.aku}).catch(e=>console.error(e))}

/* ---- tambahan laporan ---- */
function lapTambahan(ym){const j=['in','out','save','take','aset','jual','lend','back','borrow','kepri','daripri'].map(k=>[k,jumlah(ym,k)]).filter(x=>x[1]),NM={in:'Pemasukan',out:'Pengeluaran',...JENIS,save:'Nabung ke target',back:'Piutang dibayar'},s=j.reduce((n,[k,v])=>n+EFEK[k]*v,0);if(!j.length)return'';
  const r=num(D.config.home?.rasio);let bagi='';
  if(r>0&&r<100){const by={s:0,i:0};for(const t of TX())if(t.type==='out'&&String(t.date).startsWith(ym)){const o=D.wallets[t.wallet]?.own;if(o==='b')continue;by[/^[si]$/.test(o)?o:t.by==='i'?'i':'s']+=num(t.amt)}const tot=by.s+by.i,js=Math.round(tot*r/100),k=by.s-js;
    bagi=`<div class="item">${judulBlok('Pembagian biaya bersama')}<small>Rasio ${esc(nm('s'))} ${r}%, ${esc(nm('i'))} ${100-r}%. Pengeluaran dari dompet bersama tidak dihitung.</small>${['s','i'].map(o=>`<div class="kep"><span>${esc(nm(o))} sudah bayar</span><b>${rp(by[o])}</b></div>`).join('')}<p>${!k?'Sudah pas.':`${esc(nm(k>0?'i':'s'))} perlu mengganti ${rp(Math.abs(k))} ke ${esc(nm(k>0?'s':'i'))}.`}</p></div>`}
  return`<div class="lap2"><div class="item neraca">${judulBlok('Arus kas')}${j.map(([k,v])=>`<div class="kep"><span>${NM[k]}</span><b class="${EFEK[k]>0?'plusn':''}">${EFEK[k]>0?'+':'-'}${rp(v)}</b></div>`).join('')}<div class="kep"><span>Perubahan saldo dompet</span><b>${rp(s)}</b></div></div>${bagi}</div>`}

/* ---- alat hitung ---- */
const desimal=s=>{const n=parseFloat(String(s||'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0};
const angsuran=(pokok,persen,bulan)=>{const r=persen/1200;return!bulan?0:r?pokok*r/(1-(1+r)**-bulan):pokok/bulan};
const sisaPokok=(pokok,persen,bulan,lewat)=>{const r=persen/1200;return r?pokok*(1+r)**lewat-angsuran(pokok,persen,bulan)*((1+r)**lewat-1)/r:pokok*(1-lewat/bulan)};
const ALAT={
  kpr:{j:'Simulasi cicilan dan KPR',f:[{n:'harga',t:'uang',l:'Harga barang atau rumah',gede:1},{n:'dp',t:'uang',l:'Uang muka'},{n:'bunga',t:'desimal',l:'Bunga per tahun (%)',ph:'6,5'},{n:'tahun',t:'desimal',l:'Lama cicilan (tahun)',ph:'15'},{n:'cara',t:'seg',l:'Cara hitung',o:()=>[['anu','Anuitas (KPR)'],['flat','Flat (motor, barang)']]},{n:'fix',t:'desimal',l:'Masa bunga tetap (tahun, boleh kosong)',ph:'3'},{n:'bunga2',t:'desimal',l:'Bunga setelah masa tetap (%)',ph:'11'}],awal:{cara:'anu'},
    h(v){const p=v.harga-v.dp,n=Math.round(desimal(v.tahun)*12),b=desimal(v.bunga);if(!(p>0)||!n)return null;const m=jumlah(kini().slice(0,7),'in'),fx=Math.round(desimal(v.fix)*12),b2=desimal(v.bunga2);let a,tot,x=[];
      if(v.cara==='flat'){a=p/n+p*b/1200;tot=a*n}else{a=angsuran(p,b,n);tot=a*n;if(fx>0&&fx<n&&b2){const s=sisaPokok(p,b,n,fx),a2=angsuran(s,b2,n-fx);tot=a*fx+a2*(n-fx);x.push(['Cicilan setelah '+v.fix+' tahun',a2],['Sisa utang saat itu',s])}}
      return{utama:['Cicilan per bulan',a],lain:[['Pinjaman',p],...x,['Total bunga',tot-p],['Total dibayar',tot+v.dp]],ket:m?`Sekitar ${Math.round(a/m*100)}% dari pemasukan bulan ini. Umumnya cicilan dijaga di bawah 30%.`:'Bank bisa menambah biaya admin, provisi dan asuransi.',aksi:['Jadikan tagihan',()=>buka('bill',{d:{name:'Cicilan',amt:Math.round(a),cat:'cicilan',rep:'m'}})]}}},
  didik:{j:'Dana pendidikan',f:[{n:'biaya',t:'uang',l:'Biaya masuk kalau hari ini',gede:1},{n:'lama',t:'desimal',l:'Berapa tahun lagi',ph:'6'},{n:'naik',t:'desimal',l:'Kenaikan biaya per tahun (%)',ph:'10'},{n:'hasil',t:'desimal',l:'Hasil tabungan per tahun (%)',ph:'4'},{n:'ada',t:'uang',l:'Yang sudah terkumpul'}],awal:{naik:'10',hasil:'4'},
    h(v){const t=desimal(v.lama),n=Math.round(t*12);if(!v.biaya||!n)return null;const nanti=v.biaya*(1+desimal(v.naik)/100)**t,r=desimal(v.hasil)/1200,punya=v.ada*(1+r)**n,k=Math.max(0,nanti-punya),b=r?k*r/((1+r)**n-1):k/n;
      return{utama:['Perlu ditabung per bulan',b],lain:[['Perkiraan biaya '+v.lama+' tahun lagi',nanti],['Tabungan sekarang akan menjadi',punya]],ket:'Kenaikan biaya dan hasil tabungan hanya perkiraan. Cek lagi tiap tahun.',aksi:['Jadikan target tabungan',()=>buka('goal',{d:{name:'Dana pendidikan',target:Math.round(nanti),due:geserBln(kini(),n)}})]}}}};
function bukaAlat(k){const a=ALAT[k];form={n:'alat',x:{hitung:k,d:a.awal},fs:a.f,sentuh:new Set};$('lembar').innerHTML=`<form id="f-lembar" novalidate><div class="atas"><h2 id="l-judul">${a.j}</h2><button type="button" class="ib" data-a="tutup" data-id="" aria-label="Tutup">${ik('tutup')}</button></div>${a.f.map(f=>`<div>${F[f.t](f,a.awal[f.n],f.o?.())}</div>`).join('')}<div id="hasil" class="hasil" role="status"></div></form>`;hitungAlat();if(!$('lembar').open)$('lembar').showModal()}
function hitungAlat(){const h=ALAT[form.x.hitung].h(nilai());form.aksi=h?.aksi?.[1];$('hasil').innerHTML=h?`<small>${h.utama[0]}</small><p class="saldo">${rp(h.utama[1])}</p>${h.lain.map(([t,n])=>`<div class="kep"><span>${esc(t)}</span><b>${rp(n)}</b></div>`).join('')}<p class="catatan">${h.ket}</p>${btn('alat-jadi','',h.aksi[0],'btn kecil')}`:'<p class="catatan">Isi angkanya, hasilnya langsung muncul di sini.</p>'}

Object.assign(A,{
  'catat-tgl':d=>buka('tx',{d:{date:d}}),alat:bukaAlat,'alat-jadi':()=>form?.aksi?.(),
  'dom-lihat':id=>{st.ut='tx';st.dom=id;st.pos='';st.batas=60;pergi('uang')},'pos-lihat':id=>{st.ut='tx';st.pos=id;st.dom='';st.batas=60;pergi('uang')},'pos-catat':id=>buka('tx',{d:{pos:id}}),pos:lihatForm('pos'),
  rutin:lihatForm('rutin'),'ag-rutin':(id,b)=>{const x=D.rutin[id];if(!x)return;if(x.auto)return buka('rutin',{id});buka('tx',{d:isiRutin({...x,id},b.dataset.d)})},'rutin-henti':id=>Simpan.ubah('rutin',id,D.rutin[id].arc?{arc:null,sejak:kini()}:{arc:true}),
  aset:lihatForm('aset'),'aset-jual':id=>{const a=D.aset[id];buka('tx',{d:{type:'jual',amt:num(a.val),note:'Jual '+a.name,ref:id},sesudah:'aset',ref:id})},
  'alok-kat':id=>taruh('config','alokasi',{k:{[id]:golKat(id)==='i'?'b':'i'}}),
  pritx:id=>{const d=semua('pribadi').find(t=>t.id===id);if(d)buka('pritx',{id,d})},priaset:lihatForm('priaset'),
  'pri-pindah':t=>buka('tx',{d:{type:t,pri:idku(),note:(t==='kepri'?'Ke':'Dari')+' uang pribadi '+nm(st.aku)}})});
