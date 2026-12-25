/* Sambungan ke Supabase: login Google, data, dan foto.
   Bentuknya sama dengan layanan yang dipakai app.js (db, user, assets, downloads). */
const awan=(()=>{
  const sb=supabase.createClient(SUPABASE.url,SUPABASE.kunci,{auth:{flowType:'pkce'}});
  const alamat=()=>location.origin+location.pathname;
  const BUCKET='foto',UMUR=12*3600;
  let orang=null;
  const w={keadaan:'muat',pesan:'',email:'',utama:false,izin:[]};
  // Galat jaringan dibiarkan tanpa kode supaya aplikasi menyarankan cek sinyal
  const cek=({data,error})=>{if(!error)return data;const e=new Error(error.message);
    if(error.code==='42501'||error.code==='23514'||/row-level security|permission denied/i.test(error.message))e.code='invalid_argument';
    if(error.code==='PGRST301'||error.code==='PGRST303')e.code='revoked';throw e};

  w.mulai=async()=>{
    const q=new URLSearchParams(location.search),galat=q.get('error_description')||q.get('error');
    if(galat){console.error(galat);w.pesan='Login Google belum berhasil. Coba lagi.';history.replaceState(null,'',alamat()+location.hash)}
    const{data:{session}}=await sb.auth.getSession().catch(()=>({data:{session:null}}));
    if(!session){w.keadaan='keluar';return}
    orang=session.user;w.email=orang.email||'';
    try{const s=cek(await sb.rpc('saya'));w.utama=s.utama;w.keadaan=s.boleh?'masuk':'ditolak'}
    catch(e){console.error(e);w.keadaan=e.code==='revoked'?'keluar':'putus'}
    sb.auth.onAuthStateChange(j=>{if(j==='SIGNED_OUT')location.reload()});
  };
  w.login=async()=>{cek(await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:alamat(),queryParams:{prompt:'select_account'}}}))};
  // Lupa PIN: sesi di HP ini dihapus walau sedang tanpa sinyal
  w.lupakan=async()=>{await sb.auth.signOut({scope:'local'}).catch(()=>{});for(const k of Object.keys(localStorage))if(/^sb-/.test(k))localStorage.removeItem(k)};
  w.keluar=async()=>{await sb.auth.signOut({scope:'local'});location.reload()};

  /* ---- data ---- */
  const isi={},versi={},dengar={};let puncak=0,siap=null,tersambung=false;
  const potret=k=>({docs:Object.entries(isi[k]||{}).map(([id,d])=>({id,data:()=>d})),metadata:{fromCache:false}});
  function terima(baris){const kena=new Set;
    for(const b of baris){const p=b.koleksi+'/'+b.id;if(!(b.versi>(versi[p]||0)))continue;versi[p]=b.versi;puncak=Math.max(puncak,b.versi);
      const k=isi[b.koleksi]={...isi[b.koleksi]};if(b.data)k[b.id]=b.data;else delete k[b.id];kena.add(b.koleksi)}
    for(const k of kena)dengar[k]?.cb(potret(k))}
  // Mundur sedikit dari versi terakhir: tulisan yang hampir bersamaan bisa tiba tidak berurutan
  async function ambil(){const dari=puncak-50;let akhir=dari,r;
    do{r=cek(await sb.from('dok').select('koleksi,id,data,versi').gt('versi',akhir).order('versi').limit(500));terima(r);if(r.length)akhir=r[r.length-1].versi}while(r.length)}
  const susul=()=>siap&&siap.then(ambil).catch(e=>console.error(e));
  function sambung(){
    sb.channel('rumah').on('postgres_changes',{event:'*',schema:'public',table:'dok'},p=>{const b=p.new;b&&b.data!==undefined&&b.koleksi?terima([b]):susul()})
      .subscribe(s=>{tersambung=s==='SUBSCRIBED';if(tersambung)susul()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)susul()});addEventListener('online',susul);
    setInterval(()=>{if(!tersambung&&!document.hidden)susul()},20000)}
  async function muat(){for(let n=0;;n++)try{await ambil();sambung();return}catch(e){if(e.code)throw e;console.error(e);await new Promise(r=>setTimeout(r,Math.min(15000,1500*2**n)))}}
  const kirim=async(fn,p,d)=>{const i=p.indexOf('/'),a={p_koleksi:p.slice(0,i),p_id:p.slice(i+1)};if(d)a.p_data=d;const r=cek(await sb.rpc(fn,a));terima(r);return r};
  const db={
    collection:k=>({onSnapshot(cb,err){const saya=dengar[k]={cb};(siap??=muat()).then(()=>dengar[k]===saya&&cb(potret(k)),e=>{siap=null;err?.(e)});return()=>{if(dengar[k]===saya)delete dengar[k]}}}),
    doc:p=>{const i=p.indexOf('/'),k=p.slice(0,i),id=p.slice(i+1);return{
      get:async()=>({exists:!!isi[k]?.[id],data:()=>isi[k]?.[id]}),
      set:d=>kirim('dok_tulis',p,d),
      update:async d=>{if(!(await kirim('dok_ubah',p,d)).length)throw{code:'invalid_argument'}},
      delete:()=>kirim('dok_hapus',p)}}};

  /* ---- foto: tautan sementara, dibuat saat diperlukan ---- */
  const KOSONG='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',tautan={};let minta=new Set;
  async function buatTautan(){const ids=[...minta];minta=new Set;
    try{const r=cek(await sb.storage.from(BUCKET).createSignedUrls(ids,UMUR));
      for(const x of r){if(!x.signedUrl){delete tautan[x.path];continue}tautan[x.path]={u:x.signedUrl,t:Date.now()};for(const im of document.querySelectorAll(`[data-foto="${x.path}"]`))im.src=x.signedUrl}}
    catch(e){console.error(e);for(const i of ids)delete tautan[i]}}
  w.foto=id=>{const c=tautan[id];if(c?.u&&Date.now()-c.t<(UMUR-3600)*1000)return c.u;
    if(!c||c.u){tautan[id]={};if(!minta.size)setTimeout(buatTautan,30);minta.add(id)}return KOSONG};
  const assets={async upload(b){const id=crypto.randomUUID();cek(await sb.storage.from(BUCKET).upload(id,b,{contentType:(b.type||'image/jpeg').split(';')[0],cacheControl:'31536000'}));return{id}}};

  /* ---- anggota ---- */
  w.muatIzin=async()=>{w.izin=cek(await sb.from('izin').select('email,utama').order('dibuat'))};
  w.undang=async email=>{const{error}=await sb.from('izin').insert({email});if(error&&error.code!=='23505')cek({error});await w.muatIzin()};
  w.cabut=async email=>{cek(await sb.from('izin').delete().eq('email',email));await w.muatIzin()};

  /* ---- notifikasi HP: langganan perangkat ini, dikirim oleh fungsi "kabar" ---- */
  const fungsi=async b=>{const{data,error}=await sb.functions.invoke('kabar',{body:b});if(error)throw error;return data};
  w.kabari=b=>w.keadaan==="masuk"?fungsi({aksi:'kirim',...b}).catch(e=>console.warn('kabar',e?.message)):null;
  w.tele=(aksi,b)=>fungsi({aksi:'tele-'+aksi,...b});
  w.kunciKabar=async()=>(await fungsi({aksi:'kunci'})).kunci;
  w.simpanLangganan=async s=>{const j=s.toJSON();cek(await sb.rpc('langgan',{p_endpoint:j.endpoint,p_kunci:j.keys}))};
  w.hapusLangganan=async e=>cek(await sb.from('langganan').delete().eq('endpoint',e));
  w.susul=()=>susul();

  const downloads={async save({filename,data,type='text/csv'}){const u=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
  const layanan={db,assets,downloads,user:{id:async()=>orang.id,can:async()=>true}};
  w.use=async n=>n==='downloads'||w.keadaan==='masuk'?layanan[n]||null:null;
  return w})();
