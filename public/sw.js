// Retired service worker. An earlier version of this site registered a service worker at this
// path that served the old site from its cache. Browsers that still have it fetch this file to
// check for an update. This version has no fetch handler: it deletes every cache of the origin
// and unregisters itself, so the next visit loads the current site straight from the server.
// It deliberately does not call skipWaiting: it activates once the old tabs are closed, so no
// open page is reloaded or interrupted. Keep this file in place, visitors may return after a
// long time.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister()),
  );
});
