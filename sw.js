// Hanya untuk notifikasi. Tidak menyimpan halaman, jadi aplikasi selalu memakai versi terbaru.
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('push',e=>{let p={};try{p=e.data.json()}catch{}
  e.waitUntil((async()=>{const buka=await clients.matchAll({type:'window'});
    // Obrolan yang sedang dilihat tidak perlu dibunyikan
    await registration.showNotification(p.judul||'Rumah Kita',{body:p.isi||'',icon:'logo-192.png',lang:'id',tag:p.tujuan||'rumah',renotify:true,silent:buka.some(c=>c.focused),data:{tujuan:p.tujuan||''}})})())});
addEventListener('notificationclick',e=>{e.notification.close();const u=registration.scope+'#'+(e.notification.data?.tujuan||'beranda');
  e.waitUntil((async()=>{const a=await clients.matchAll({type:'window',includeUncontrolled:true}),c=a.find(x=>x.url.startsWith(registration.scope));if(c){await c.focus();return c.navigate(u).catch(()=>{})}return clients.openWindow(u)})())});
