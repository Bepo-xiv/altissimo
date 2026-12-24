// Hors ligne : tout est mis en cache à l'installation. Changer VERSION à chaque publication.
const VERSION = 'alt-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'assets/saxophone.glb', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  ...['main', 'ui', 'music', 'pitch', 'audio', 'sax3d', 'draw', 'store', 'songs', 'lessons', 'lesson', 'player', 'tools'].map(f => `js/${f}.js`),
  'vendor/three.module.js', 'vendor/three.core.js', 'vendor/loaders/GLTFLoader.js', 'vendor/controls/OrbitControls.js', 'vendor/environments/RoomEnvironment.js', 'vendor/utils/BufferGeometryUtils.js', 'vendor/utils/SkeletonUtils.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('alt-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
