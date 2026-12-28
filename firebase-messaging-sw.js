/* global firebase, importScripts */
// Handle foreground notifications created by the page. FCM handles background clicks.
self.addEventListener('notificationclick', event => {
  const link = event.notification.data?.wolnoLink;
  if (!link) return;
  const url = new URL(link, self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow(url.href));
});

importScripts(
  'https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js'
);

firebase.initializeApp({
  apiKey: 'AIzaSyCCrqVgcHX27jwdGO_CWDilexxN-4q7Q9Q',
  projectId: 'wolno-ee25d',
  messagingSenderId: '394350721353',
  appId: '1:394350721353:web:210ca6a661671a6ba0c298'
});

// FCM displays the notification and handles its HTTPS link in the background.
firebase.messaging();
