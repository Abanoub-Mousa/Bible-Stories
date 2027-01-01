const CACHE = "bible-stories-v1";
const FILES = ["./", "index.html", "stories.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "audio/story-1.mp3", "audio/story-2.mp3", "audio/story-3.mp3", "audio/story-4.mp3", "audio/story-5.mp3", "audio/story-6.mp3", "audio/story-7.mp3", "audio/story-8.mp3", "audio/story-9.mp3", "audio/story-10.mp3", "audio/story-11.mp3", "audio/story-12.mp3", "audio/story-13.mp3", "audio/story-14.mp3", "audio/story-15.mp3", "audio/story-16.mp3", "audio/story-17.mp3", "audio/story-18.mp3", "audio/story-19.mp3", "audio/story-20.mp3", "audio/story-21.mp3", "audio/story-22.mp3", "audio/story-23.mp3", "audio/story-24.mp3", "audio/story-25.mp3", "audio/story-26.mp3", "audio/story-27.mp3", "audio/story-28.mp3"];

/* Fully offline by Bebo's choice: precache EVERYTHING (shell, stories,
   icons and all 28 audio files) on install. */
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Cache-first with network update: opens instantly and plays audio
   offline; fresh copies fetched in background when online. Range
   requests (audio seeking) are served from the cached full file. */
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const network = fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit || caches.match("index.html"));
      return hit || network;
    })
  );
});
