/* Split caches: the shell cache is version-bumped for UI updates, the
   audio cache is stable and never bumped, so updating the app never
   re-downloads the ~32MB of story audio. The page downloads missing
   mp3s one by one (progress moves after each file); install only
   precaches the small shell so it finishes fast. */
const SHELL_CACHE = "bible-stories-shell-v4";
const AUDIO_CACHE = "bible-stories-audio-v1";
const SHELL_FILES = ["./", "index.html", "stories.js", "manifest.webmanifest",
  "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then((c) => c.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  /* Only old SHELL caches are dropped here. Old versioned caches that
     may still hold downloaded audio are left for the page to migrate
     into AUDIO_CACHE (without network) and then delete. */
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith("bible-stories-shell-") && k !== SHELL_CACHE)
            .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* Cache-first across both caches, with background network update.
   Range requests (audio seeking) are answered with a proper 206 slice
   of the cached full file so seeking and tap-a-word work offline. */
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(async (hit) => {
      const range = e.request.headers.get("range");
      if (hit && range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        if (m) {
          const blob = await hit.clone().blob();
          const start = m[1] ? parseInt(m[1], 10) : 0;
          const end = m[2] ? Math.min(parseInt(m[2], 10), blob.size - 1) : blob.size - 1;
          if (start <= end) {
            return new Response(blob.slice(start, end + 1), {
              status: 206,
              headers: {
                "Content-Type": hit.headers.get("Content-Type") || "audio/mpeg",
                "Content-Range": "bytes " + start + "-" + end + "/" + blob.size,
                "Content-Length": String(end - start + 1),
                "Accept-Ranges": "bytes"
              }
            });
          }
        }
      }
      const isAudio = /\/audio\/story-\d+\.mp3$/.test(new URL(e.request.url).pathname);
      const network = fetch(e.request)
        .then((res) => {
          if (res && res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(isAudio ? AUDIO_CACHE : SHELL_CACHE)
              .then((c) => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit || caches.match("index.html"));
      return hit || network;
    })
  );
});
