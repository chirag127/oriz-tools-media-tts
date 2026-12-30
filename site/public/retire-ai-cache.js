// The former standalone TTS Workbox runtime route owned this exact cache.
// Do not run this migration on a shared origin or a path-mounted application.
self.addEventListener('activate', (event) => {
  if (self.location.origin !== 'https://tts.oriz.in' ||
      self.registration.scope !== 'https://tts.oriz.in/') return;
  event.waitUntil(caches.delete('oz-ai-calls'));
});
