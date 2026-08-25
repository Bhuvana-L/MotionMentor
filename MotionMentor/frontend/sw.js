/**
 * sw.js — MotionMentor Service Worker
 *
 * Strategy:
 *  - App shell (HTML, CSS, JS, icons, manifest) → Cache First
 *  - API calls (/api/*) → Network Only (always fresh data)
 *  - Exercise GIFs/images → Cache First with network fallback
 *  - MediaPipe CDN resources → Network Only (too large to cache reliably)
 */

const CACHE_NAME    = "motionmentor-v1";
const MEDIA_CACHE   = "motionmentor-media-v1";

// Core app shell — cached on install
const APP_SHELL = [
  "/index.html",
  "/login.html",
  "/signup.html",
  "/dashboard.html",
  "/exercises.html",
  "/workout.html",
  "/results.html",
  "/progress.html",
  "/profile.html",
  "/manifest.json",
  "/css/style.css",
  "/css/workout.css",
  "/js/api.js",
  "/js/trainer.js",
  "/js/auth.js",
  "/js/dashboard.js",
  "/js/exercises.js",
  "/js/workout.js",
  "/js/face-workout.js",
  "/js/results.js",
  "/js/progress.js",
  "/js/profile.js",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

// ── Install: cache the app shell ──────────────────────────────
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // addAll fails silently for missing files — use individual adds
      return Promise.allSettled(
        APP_SHELL.map(url => cache.add(url).catch(() => {}))
      );
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: clean up old caches ────────────────────────────
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== MEDIA_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: routing strategy ───────────────────────────────────
self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Skip non-GET requests and chrome-extension requests
  if (request.method !== "GET") return;
  if (!url.protocol.startsWith("http")) return;

  // 2. API calls — always go to network, never cache
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request));
    return;
  }

  // 3. MediaPipe CDN — network only (too large)
  if (url.hostname.includes("cdn.jsdelivr.net") ||
      url.hostname.includes("storage.googleapis.com")) {
    event.respondWith(fetch(request));
    return;
  }

  // 4. Exercise images/GIFs — cache first, network fallback
  if (url.pathname.startsWith("/images/")) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(cache =>
        cache.match(request).then(cached => {
          if (cached) return cached;
          return fetch(request).then(response => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          }).catch(() => cached); // return stale if offline
        })
      )
    );
    return;
  }

  // 5. App shell — cache first, network fallback, update in background
  event.respondWith(
    caches.match(request).then(cached => {
      const networkFetch = fetch(request).then(response => {
        if (response.ok) {
          caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
        }
        return response;
      });
      return cached || networkFetch;
    })
  );
});

// ── Message: force update ─────────────────────────────────────
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
