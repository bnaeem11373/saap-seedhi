self.addEventListener("install", () => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  const page = request.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html")
  if (!page) return
  event.respondWith(fetch(request, { cache: "no-store" }).catch(() => caches.match(request)))
})
