// Data rekaan untuk mode contoh. Tidak pernah ditulis ke penyimpanan.
function dataContoh(){
  const T=kini(),b0=T.slice(0,7),d=n=>geser(T,n),M=(k,h)=>geserBln(b0+'-01',k,1).slice(0,8)+p2(h);
  const tx={s:{},i:{}};let n=0;
  const add=(by,date,type,amt,cat,note,wallet='bank',x={})=>{if(date>T)return;n++;tx[by]['c'+n]={type,amt,cat,note,wallet,date,by,at:tgl(date).getTime()+n*6e4,...x}};
  for(let k=-5;k<=0;k++){
    add('s',M(k,1),'in',8500000,'gaji','Gaji bulanan');add('i',M(k,3),'in',2100000+k*-90000,'usaha','Jualan kue');
    add('s',M(k,2),'out',1750000,'cicilan','Cicilan motor');add('i',M(k,4),'out',900000+k*20000,'belanja','Belanja bulanan','bank');
    add('i',M(k,6),'out',412000,'listrik','Token listrik','dompetku');add('s',M(k,7),'out',250000,'transport','Bensin seminggu','tunai');
    add('i',M(k,9),'out',650000,'sekolah','SPP Alya','bank',{ref:'b2',per:M(k,9).slice(0,7)});add('i',M(k,12),'out',385000-k*30000,'makan','Sayur dan lauk','tunai');
    add('s',M(k,15),'save',1000000,null,'Setoran tabungan','bank',{ref:'g1'});add('s',M(k,17),'out',320000,'hiburan','Makan di luar','dompetku');add('i',M(k,20),'out',275000,'makan','Belanja pasar','tunai');add('s',M(k,20),'move',500000,null,'Isi dompet digital','bank',{to:'dompetku'});add('s',M(k,8),'move',900000,null,'Ambil tunai','bank',{to:'tunai'});}
  add('i',d(-1),'out',48500,'makan','Telur dan tempe','tunai');add('s',T,'out',35000,'transport','Parkir dan tol','tunai');
  const jam=(h,j)=>{const x=tgl(d(h));x.setHours(j);return Math.min(x.getTime(),Date.now()-6e4*(24-j))};
  add('s',M(-1,5),'kepri',500000,null,'Ke uang pribadi Raka','bank',{pri:'s'});add('s',M(-1,22),'out',700000,'transport','Uang muka tiket mudik','bank',{pos:'p1'});
  return{config:{home:{s:'Raka',i:'Sinta',wed:geser(geserBln(T,-72),19)}},members:{},
  wallets:{bank:{name:'Bank',start:9200000,at:1},tunai:{name:'Tunai',start:600000,at:2},dompetku:{name:'Dompet digital',start:3150000,at:3}},cats:{},
  budgets:{makan:{amt:1500000},belanja:{amt:1000000},transport:{amt:600000},hiburan:{amt:300000},listrik:{amt:500000}},
  bills:{b1:{name:'Internet rumah',amt:365000,cat:'listrik',date:d(3),rep:'m',at:1},b2:{name:'SPP Alya',amt:650000,cat:'sekolah',date:M(-5,9),rep:'m',at:2},b3:{name:'Pajak motor',amt:285000,cat:'transport',date:d(24),rep:'y',at:3}},
  debts:{u1:{kind:'h',who:'Koperasi',total:3000000,due:d(60),at:1},u2:{kind:'p',who:'Mas Bayu',total:750000,due:d(12),at:2}},
  goals:{g1:{name:'Dana darurat',target:20000000,at:1},g2:{name:'Mudik Lebaran',target:6000000,due:d(75),at:2}},
  events:{e1:{title:'Arisan keluarga',date:d(2),time:'10:00',who:'b',place:'Rumah Ibu',at:1},e2:{title:'Imunisasi anak',date:d(5),time:'08:30',who:'i',place:'Puskesmas',at:2},e3:{title:'Pengajian RT',date:d(-3),time:'19:30',who:'s',rep:'w',at:3},e4:{title:'Ulang tahun Alya',date:geser(geserBln(T,-60),9),who:'b',rep:'y',at:4}},
  topics:{t1:{title:'Renovasi dapur tahun depan',status:'bahas',by:'i',at:1},t2:{title:'Jatah jajan anak',status:'sepakat',decision:'Rp10.000 per hari sekolah, sisanya ditabung.',by:'s',at:2}},
  shop:{s1:{name:'Beras 5 kg',by:'i',at:1},s2:{name:'Minyak goreng 2 liter',by:'i',at:2},s3:{name:'Sabun cuci',by:'s',at:3,done:true}},
  tasks:{k1:{title:'Bayar iuran sampah',who:'s',due:T,rep:'m',at:1},k2:{title:'Fotokopi kartu keluarga',who:'i',due:d(4),at:2},k3:{title:'Ganti lampu teras',who:'s',done:true,at:3}},
  care:{v1:{name:'Motor',last:d(-75),months:3,km:18200,kmEvery:3000,at:1},v2:{name:'AC kamar',last:d(-20),months:4,at:2}},
  memories:{m1:{title:'Pindah ke rumah ini',date:geserBln(T,-26),momen:'Rumah pertama',story:'Malam pertama tidur beralas tikar, lampu baru satu yang menyala.',by:'s',at:1},m2:{title:'Kue pertama laku',date:geserBln(T,-9),story:'Pesanan 40 kotak, selesai jam dua pagi.',by:'i',at:2}},
  notes:{n1:{title:'Nomor meteran listrik',text:'Tertempel di pintu lemari dapur. Token biasanya habis tiap tiga minggu.',by:'i',at:Date.now()-864e5*2},n2:{title:'Ukuran seragam Alya',text:'Baju M, rok 24, sepatu 30. Beli lebih satu nomor untuk tahun ajaran baru.',by:'s',at:Date.now()-864e5*9}},
  aset:{a1:{name:'Rumah',kind:'properti',val:420000000,own:'b',hist:{[M(-5,1).slice(0,7)]:410000000,[b0]:420000000},at:1},a2:{name:'Motor',kind:'kendaraan',val:13500000,own:'s',hist:{[M(-5,1).slice(0,7)]:15000000,[b0]:13500000},at:2},a3:{name:'Emas 10 gram',kind:'emas',val:19800000,own:'i',hist:{[M(-3,1).slice(0,7)]:18200000,[b0]:19800000},at:3}},
  rutin:{r1:{type:'in',amt:8500000,note:'Gaji bulanan',cat:'gaji',wallet:'bank',date:M(1,1),rep:'m',auto:'ya',by:'s',at:1},r2:{type:'out',amt:150000,note:'Uang jajan Alya',cat:'anak',wallet:'tunai',date:d(1),rep:'w',auto:'',by:'i',at:2}},
  pos:{p1:{name:'Mudik Lebaran',kind:'event',budget:6000000,date:d(75),at:1}},
  links:{l1:{title:'Kartu keluarga',url:'https://drive.google.com/',note:'Scan di Google Drive',by:'s',at:1}},
  kartu:{[d(-1)+'~s']:{q:'Apa yang membuatmu merasa rumah ini nyaman?',t:'Suara kalian waktu aku baru pulang.',by:'s',at:jam(-1,21)},[d(-1)+'~i']:{q:'Apa yang membuatmu merasa rumah ini nyaman?',t:'Dapur kecil kita, apalagi kalau pagi.',by:'i',at:jam(-1,22)}},
  refleksi:{[M(-1,1).slice(0,7)+'~i']:{nilai:'4',syukur:'Kita sempat makan malam bersama hampir tiap hari.',harap:'Satu akhir pekan tanpa urusan kerja.',by:'i',at:1}},
  pribadi:{'s~a~1':{j:'a',name:'Jam tangan',val:1200000},'s~contoh':{items:{q1:{type:'out',amt:85000,note:'Kado kejutan',date:d(-2),at:1}}}},totalpri:{i:{n:640000,r:'i'}},
  tx:{'contoh~s':{items:tx.s},'contoh~i':{items:tx.i}},
  chat:{'umum~s':{topic:'umum',items:{a1:{t:'Aku pulang agak malam, ada rapat.',by:'s',at:jam(-1,16)}}},'umum~i':{topic:'umum',items:{a2:{t:'Oke. Tolong sekalian beli minyak goreng ya.',by:'i',at:jam(-1,17)}}},
    't1~i':{topic:'t1',items:{a3:{t:'Tukang bilang sekitar 12 juta untuk meja dan keramik.',by:'i',at:jam(-2,9)},a5:{t:'Kalau mulai Maret, tabungannya cukup?',by:'i',at:jam(-1,20)}}},'t1~s':{topic:'t1',items:{a4:{t:'Kita cicil saja, keramik dulu.',by:'s',at:jam(-2,12)}}}}}}
