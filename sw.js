/* Service Worker: macht das Spiel als App installierbar und startet es auch ohne Netz.
   Google Drive und die Anmeldung laufen immer direkt übers Netz und werden hier nie angefasst. */
const PREFIX='hsd-shell-';
const CACHE=PREFIX+'1';
const FILES=['./','manifest.webmanifest','spiel.jpg','tal-hoch.jpg','tal-quer.jpg','zimmer.jpg',
  'ic/btn_5050.webp',
  'ic/btn_ausschnitt.webp',
  'ic/btn_hilfe.webp',
  'ic/btn_musik.webp',
  'ic/btn_pause.webp',
  'ic/btn_play.webp',
  'ic/btn_plus20.webp',
  'ic/btn_runden.webp',
  'ic/btn_uhr.webp',
  'ic/btn_vorne.webp',
  'ic/n0_00.webp',
  'ic/n0_01.webp',
  'ic/n0_02.webp',
  'ic/n0_03.webp',
  'ic/n0_05.webp',
  'ic/n0_07.webp',
  'ic/n0_08.webp',
  'ic/n0_09.webp',
  'ic/n0_10.webp',
  'ic/n0_11.webp',
  'ic/n0_12.webp',
  'ic/n1_01.webp',
  'ic/n1_02.webp',
  'ic/n1_03.webp',
  'ic/n1_04.webp',
  'ic/n1_05.webp',
  'ic/n1_06.webp',
  'ic/n1_07.webp',
  'ic/n1_08.webp',
  'ic/n1_09.webp',
  'ic/n1_10.webp',
  'ic/n2_11.webp',
  'ic/n3_00.webp',
  'ic/n3_19.webp',
  'ic/n4_01.webp',
  'ic/r4_04.webp',
  'ic/r4_09.webp',
  'ic/r4_11.webp',
  'ic/r4_15.webp',
  'ic/app-192.png'];

self.addEventListener('install',e=>{
  self.skipWaiting();
  // Einzeln laden: Fehlt eine Datei, klappt die Installation trotzdem.
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(FILES.map(f=>c.add(new Request(f,{cache:'no-cache'}))))));
});

self.addEventListener('activate',e=>{
  // Nur eigene alte Caches löschen, andere Seiten derselben github.io-Adresse teilen sich den Speicher.
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});

const save=async(key,res)=>{const c=await caches.open(CACHE);await c.put(key,res)};

/* Seite: immer zuerst die neueste Version aus dem Netz, nach 5 Sekunden oder ohne Netz die gespeicherte. */
function page(e){
  const net=fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}).then(async r=>{
    if(r.ok)await save('./',r.clone()).catch(()=>{});
    return r;
  });
  e.waitUntil(net.catch(()=>{}));
  const saved=()=>caches.open(CACHE).then(c=>c.match('./'));
  const slow=new Promise(res=>setTimeout(res,5000)).then(saved).then(r=>r||net);
  return Promise.race([net,slow]).catch(async()=>await saved()||Response.error());
}

/* Bilder und Schriften: sofort aus dem Speicher, im Hintergrund auffrischen. */
async function asset(e){
  const hit=await (await caches.open(CACHE)).match(e.request);
  const net=fetch(e.request).then(async r=>{
    if(r.status===200)await save(e.request,r.clone()).catch(()=>{});
    return r;
  });
  if(!hit)return net;
  e.waitUntil(net.catch(()=>{}));
  return hit;
}

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url),scope=new URL(self.registration.scope);
  if(r.method!=='GET'||r.headers.has('range'))return;
  const own=u.origin===scope.origin&&u.pathname.startsWith(scope.pathname);
  const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(own&&r.mode==='navigate'){
    if(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html')e.respondWith(page(e));
  }else if(own||font)e.respondWith(asset(e));
});
