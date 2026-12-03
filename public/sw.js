/* Oremitech service worker: Web Push + notification click-through.
   No secrets here. VAPID keys live only in edge function env. */

self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

// Receive a push event from the dispatch-push edge function.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (_) {
    data = { title: 'Oremitech', body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'Oremitech'
  const options = {
    body: data.body || '',
    icon: data.icon || '/logo.svg?v=5',
    badge: '/logo.svg?v=5',
    tag: data.tag || ('oremitech-' + (data.id || Date.now())),
    renotify: false,
    requireInteraction: (data.priority === 'critical' || data.priority === 'high'),
    data: {
      id: data.id || null,
      href: data.href || '/admin',
      url: data.href || '/admin',
    },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && (event.notification.data.href || event.notification.data.url)) || '/admin'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(target)
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
      return null
    }),
  )
})