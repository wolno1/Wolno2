'use strict';

(function () {
  const root = new URL('../../', document.currentScript.src);
  const account = document.querySelector('[data-account]');
  const discussion = document.querySelector('[data-comments]:not(.artwork-discussion)');
  const artworkDiscussion = window.artFavorites?.discussion;
  const emoteFiles = [
    'AbigailJustSmile.png', 'AbigailUgh.gif', 'ChloeHahaha.gif', 'ChloeHohohoh.gif',
    'ChloeHUH.png', 'ChloeOohohoh.png', 'ChloeSad.png', 'InuApple.png',
    'InuBlush.png', 'InuBreakItDown.gif', 'InuBurger.png', 'InuCookie.png',
    'InuCringe.png', 'InuEh.png', 'InuEyes.png', 'InuFried.png',
    'InuHuh.png', 'InuJumpscare.png', 'InuLoveLoveLove.png', 'InuPat.png',
    'InuPawn.png', 'InuPlush.png', 'InuPocket.png', 'InuSad.png',
    'LaikaBlush.png', 'LaikaBoom.gif', 'LaikaBoom_1.gif', 'LaikaDoog.png',
    'LaikaHappy.png', 'LaikaHide.png', 'LaikaLurk.gif', 'LaikaNERD.png',
    'LaikaPet.gif', 'LaikaSUS.png', 'MiloBlehBleh.gif', 'MiloCry.png',
    'MiloEe.png', 'MiloEmbarrassed.png', 'MiloFox.png', 'MiloHaha.png',
    'MiloJam.gif', 'MiloMato.png', 'MiloPeek.png', 'MiloPet.gif',
    'MiloQuestion.png', 'MiloShy.png', 'MiloSkirt.png', 'MiloSmug.png',
    'MiloSob.png', 'MiloStare.png', 'MiloSUS.png', 'OliviaCheer.gif',
    'RoxANGER.png', 'RoxAngier.png', 'RoxAngy.png', 'RoxNoLike.png',
    'RoxPeak.png', 'RoxPissed.png', 'RoxStare.png', 'RoxWahWah.png',
    'SkyeAirFryer.png', 'SkyeSnek.png', 'SkyeSweat.png', 'SkyeWah.png',
  ];
  const emotes = new Map(emoteFiles.map(file => [file.split('.')[0].toLowerCase(), file]));
  const navigation = document.querySelector('.nav-session');
  const collections = { Inu: 6, Milo: 2, Abigail: 4, Chloe: 6, Laika: 7, Roxanne: 4, Skye: 3 };
  const portraits = Object.entries(collections).flatMap(([character, count]) =>
    Array.from({ length: count }, (_, index) => character.toLowerCase() + (index ? index + 1 : ''))
  );
  const sdk = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const config = {
    apiKey: 'AIzaSyCCrqVgcHX27jwdGO_CWDilexxN-4q7Q9Q',
    authDomain: 'wolno-ee25d.firebaseapp.com',
    projectId: 'wolno-ee25d',
    messagingSenderId: '394350721353',
    appId: '1:394350721353:web:210ca6a661671a6ba0c298'
  };

  function portrait(id) {
    if (id === 'aws' || id === 'aws.jpg') return new URL('assets/images/portraits/aws.jpg', root);
    if (id === 'aws.png') return new URL('assets/images/site/aws.png', root);
    return portraits.includes(id) ? new URL('assets/images/portraits/' + id + '.png', root) : null;
  }

  function setAvatar(image, id) {
    const url = portrait(id);
    if (url) image.src = url;
    else image.removeAttribute('src');
    image.hidden = !url;
  }

  function displayName(element, name) {
    element.textContent = name;
    element.classList.toggle('webmaster-name', name.toLowerCase() === 'wolno');
  }

  function setupPortraitPicker(form, selected) {
    const picker = form.querySelector('.portrait-picker');
    const preview = form.querySelector('.avatar');
    const tabs = document.createElement('div');
    tabs.className = 'portrait-tabs';
    const choices = document.createElement('div');
    choices.className = 'portrait-grid';
    const title = document.createElement('p');
    title.setAttribute('aria-live', 'polite');
    picker.replaceChildren(picker.querySelector('legend'), tabs, choices, title);
    const groups = Object.keys(collections);
    const current = groups.find(character => selected?.startsWith(character.toLowerCase())) || groups[0];
    function select(id) {
      selected = id;
      title.textContent = id ? 'Selected: ' + id : 'Select a portrait to continue.';
      if (preview) setAvatar(preview, id);
    }
    function showGroup(character) {
      for (const tab of tabs.children) {
        tab.setAttribute('aria-pressed', String(tab.textContent === character));
      }
      for (const label of choices.children) {
        label.hidden = label.dataset.character !== character;
      }
    }
    for (const character of groups) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'aero-button';
      tab.textContent = character;
      tab.onclick = () => showGroup(character);
      tabs.append(tab);
      for (let n = 1; n <= collections[character]; n++) {
        const id = character.toLowerCase() + (n === 1 ? '' : n);
        const label = document.createElement('label');
        label.dataset.character = character;
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'portrait';
        radio.value = id;
        radio.checked = id === selected;
        radio.onchange = () => select(id);
        const image = document.createElement('img');
        image.src = portrait(id);
        image.alt = character + ' ' + n;
        label.append(radio, image);
        choices.append(label);
      }
    }
    select(portrait(selected) ? selected : '');
    showGroup(current);
  }

  function accountUrl(page, section) {
    const url = new URL('pages/auth/' + page, root);
    const from = section?.startsWith('art:') ? '/pages/artwork?work=' + encodeURIComponent(section.slice(4)) + '#comments'
      : discussion ? location.pathname + location.search + '#comments'
      : new URLSearchParams(location.search).get('from');
    if (from) url.searchParams.set('from', from);
    return url;
  }

  function returnToDiscussion() {
    const from = new URLSearchParams(location.search).get('from');
    if (!from?.startsWith('/pages/')) return false;
    const url = new URL(from, root);
    if (url.origin !== location.origin || !/^\/pages\/(artwork|reader|wiki\/(characters|comics)\/[a-z-]+)$/.test(url.pathname)) {
      return false;
    }
    location.replace(url);
    return true;
  }

  function errorMessage(error) {
    const messages = {
      'auth/email-already-in-use': 'This email already has an account. Try logging in.',
      'auth/invalid-credential': 'Check your email and password.',
      'auth/weak-password': 'Choose a stronger password.',
      'auth/too-many-requests': 'Too many attempts. Please try again later.',
      'name-taken': 'This display name is already taken. Choose another one.',
      'permission-denied': 'You do not have permission to do that. Check your account status.'
    };
    return messages[error.code] || 'Could not complete the request. Please try again.';
  }

  async function start() {
    if (location.protocol === 'file:') throw new Error('HTTP required');
    const [app, auth, store] = await Promise.all([
      import(sdk + 'firebase-app.js'), import(sdk + 'firebase-auth.js'), import(sdk + 'firebase-firestore.js')
    ]);
    const firebase = app.initializeApp(config);
    const session = auth.getAuth(firebase);
    const db = store.getFirestore(firebase);
    window.wolnoVisitors?.connect(auth, session, store, db);
    window.artFavorites?.connect(auth, session, store, db);
    const profile = uid => store.doc(db, 'perfiles', uid);
    const user = uid => store.doc(db, 'user', uid);
    const preferences = uid => store.doc(db, 'preferencias', uid);
    const claim = name => store.doc(db, 'nombres', name.toLowerCase());

    async function saveProfile(uid, name, photo, emailReplies) {
      await store.runTransaction(db, async tx => {
        const [privateData, current, requested] = await Promise.all([
          tx.get(user(uid)), tx.get(profile(uid)), tx.get(claim(name))
        ]);
        if (requested.exists() && requested.data().uid !== uid) throw { code: 'name-taken' };
        const previous = current.data()?.nombreUsuario;
        if (previous && previous.toLowerCase() !== name.toLowerCase()) {
          const old = await tx.get(claim(previous));
          if (old.data()?.uid === uid) tx.delete(claim(previous));
        }
        if (!privateData.exists()) {
          tx.set(user(uid), {
            userId: uid, creado: store.serverTimestamp(), baneado: false, motivoBaneo: ''
          });
        }
        if (!requested.exists()) tx.set(claim(name), { uid });
        tx.set(profile(uid), { nombreUsuario: name, foto: photo });
        if (emailReplies === false) tx.set(preferences(uid), { emailRespuestas: false });
      });
    }

    const devices = deviceNotifications(firebase, auth, session, store, db);
    devices.listen();
    setupNavigation(auth, session, store, db, profile, devices);
    if (account) {
      if (account.dataset.account === 'profile') {
        setupEmailSettings(auth, session, store, preferences);
        devices.setup();
      }
      setupAccount(auth, session, store, profile, user, saveProfile, claim);
    }
    if (discussion) setupDiscussion(auth, session, store, db, profile, user, discussion);
    if (artworkDiscussion) setupDiscussion(auth, session, store, db, profile, user, artworkDiscussion);
  }

  function setupNavigation(auth, session, store, db, profile, devices) {
    const panels = [...document.querySelectorAll('.signed-in')];
    const notifications = panels.map(panel => panel.querySelector('.notifications'));
    const login = navigation.querySelector('.nav-login');
    let stopNotifications;
    let stopProfile;
    if (discussion) login.href = accountUrl('login');

    function showIdentity(info) {
      for (const panel of panels) {
        displayName(panel.querySelector('strong'), info?.nombreUsuario || 'My profile');
        setAvatar(panel.querySelector('.avatar'), info?.foto);
      }
    }

    auth.onAuthStateChanged(session, current => {
      stopNotifications?.();
      stopProfile?.();
      login.hidden = !!current || account?.dataset.account === 'home';
      navigation.hidden = !current && login.hidden;
      for (const panel of panels) panel.hidden = !current;
      for (const details of notifications) {
        details.open = false;
        details.querySelector('span').textContent = '';
        details.querySelector('.notification-list').replaceChildren();
      }
      showIdentity();
      if (!current) return;
      stopProfile = store.onSnapshot(profile(current.uid), snapshot => {
        showIdentity(snapshot.data());
      }, () => showIdentity());
      stopNotifications = watchReplies(store, db, profile, current.uid, notifications);
    });
    for (const button of document.querySelectorAll('.logout')) {
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await devices.disable(session.currentUser);
          await auth.signOut(session);
        } catch {
          button.textContent = 'Retry logout';
        } finally {
          button.disabled = false;
        }
      });
    }
  }

  function deviceNotifications(firebase, auth, session, store, db) {
    const key = uid => 'wolno:push:' + uid;
    const device = (uid, fid) => store.doc(db, 'user', uid, 'dispositivos', fid);
    const loadMessaging = () => import(sdk + 'firebase-messaging.js');

    function registeredId(uid) {
      try {
        return localStorage.getItem(key(uid));
      } catch {
        return null;
      }
    }

    let stopMessages;

    async function listen(current) {
      stopMessages?.();
      if (!current || !registeredId(current.uid) || window.Notification?.permission !== 'granted') return;
      try {
        const api = await loadMessaging();
        if (!(await api.isSupported()) || session.currentUser !== current) return;
        const messaging = api.getMessaging(firebase);
        stopMessages = api.onMessage(messaging, async payload => {
          if (session.currentUser !== current || !registeredId(current.uid) || !payload.notification) return;
          const { title, body } = payload.notification;
          const link = payload.data?.link || payload.fcmOptions?.link || root.href;
          const tag = payload.data?.tag || payload.messageId;
          const workers = await navigator.serviceWorker.getRegistrations();
          const worker = workers.find(item => item.active?.scriptURL === new URL('firebase-messaging-sw.js', root).href);
          if (!worker || session.currentUser !== current) return;
          await worker.showNotification(title, {
            body, tag, icon: new URL('assets/images/site/icon.jpg', root).href,
            data: { wolnoLink: link }
          });
        });
      } catch {
        console.warn('Could not start foreground notifications.');
      }
    }

    async function disable(current) {
      if (!current) return;
      const fid = registeredId(current.uid);
      if (!fid) return;
      await store.deleteDoc(device(current.uid, fid));
      localStorage.removeItem(key(current.uid));
      stopMessages?.();
      // The server no longer targets this device, even if an expired registration cannot be removed.
      try {
        const api = await loadMessaging();
        await api.unregister(api.getMessaging(firebase));
      } catch {
        console.warn('The browser could not remove its local push registration.');
      }
    }

    async function registerDevice(api, vapidKey) {
      if (typeof api.register !== 'function' || typeof api.onRegistered !== 'function') {
        throw new Error('messaging-sdk-unavailable');
      }
      const messaging = api.getMessaging(firebase);
      let stop;
      let timer;
      try {
        const registered = new Promise(resolve => {
          stop = api.onRegistered(messaging, resolve);
        });
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('registration-timeout')), 20000);
        });
        const registration = api.register(messaging, { vapidKey }).then(() => registered);
        const fid = await Promise.race([registration, timeout]);
        if (typeof fid !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(fid)) {
          throw new Error('invalid-installation-id');
        }
        return fid;
      } finally {
        clearTimeout(timer);
        stop?.();
      }
    }

    async function enable(current, vapidKey, status) {
      // Permission must be requested directly from the user's click, especially on iOS.
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted' || session.currentUser !== current) return false;
      status.textContent = 'Registering this browser with Firebase Cloud Messaging…';
      const api = await loadMessaging();
      const fid = await registerDevice(api, vapidKey);
      if (session.currentUser !== current) return false;
      status.textContent = 'Saving this device in Firestore…';
      const previous = registeredId(current.uid);
      const batch = store.writeBatch(db);
      if (previous && previous !== fid) batch.delete(device(current.uid, previous));
      batch.set(device(current.uid, fid), { activado: store.serverTimestamp() });
      await batch.commit();
      try {
        localStorage.setItem(key(current.uid), fid);
      } catch (error) {
        await store.deleteDoc(device(current.uid, fid));
        throw error;
      }
      listen(current);
      return true;
    }

    function notificationError(error, step) {
      const code = error.code || error.name || 'unknown';
      if (error.message === 'messaging-sdk-unavailable') {
        return 'The Firebase SDK does not support device registration. Reload the page and try again.';
      }
      if (error.message === 'invalid-installation-id') {
        return 'Firebase returned an invalid installation ID. Reload this page and try again.';
      }
      if (error.code === 'messaging/fid-registration-idb-schema-unavailable' ||
          error.code === 'messaging/indexed-db-unsupported' || error.name === 'VersionError') {
        return 'Firebase could not open browser storage. Close other wolno.art tabs and try again in a regular window.';
      }
      if (error.name === 'QuotaExceededError' || error.name === 'SecurityError') {
        return 'The browser blocked storage for wolno.art. Allow site data and try again.';
      }
      if (error.code === 'messaging/invalid-vapid-key' || error.name === 'InvalidAccessError') {
        return 'The Web Push key is invalid. Check the public key in Firebase Cloud Messaging.';
      }
      if (error.code === 'permission-denied') {
        return 'The browser allowed notifications, but Firestore could not save this device. Check the device access rules.';
      }
      if (error.code === 'messaging/failed-service-worker-registration' || error.name === 'InvalidStateError') {
        return 'The notification service could not start. Reload the page and try again.';
      }
      if (error.code === 'messaging/fid-registration-failed' || error.code?.startsWith('installations/')) {
        return 'Firebase could not register this browser. Check the FCM Registration API and the Web Push key.';
      }
      if (error.name === 'NotAllowedError' || error.code === 'messaging/permission-blocked') {
        return 'Allow notifications for wolno.art in your browser settings, then try again.';
      }
      if (error.message === 'registration-timeout') return 'Device registration timed out. Try again.';
      if (error.name === 'AbortError' || error.name === 'NetworkError') {
        return 'The browser could not connect to its push service. Check your connection and browser settings. (' + code + ')';
      }
      return step + ' failed (' + code + '). Reload and try again.';
    }

    function setup() {
      const settings = account.querySelector('.push-settings');
      const button = settings.querySelector('button');
      const status = settings.querySelector('.push-status');
      let vapidKey;
      let enabled = false;

      function showState() {
        button.textContent = enabled ? 'Disable notifications on this device' : 'Enable notifications on this device';
        button.disabled = !enabled && (!vapidKey || Notification.permission === 'denied');
        status.textContent = Notification.permission === 'denied'
          ? 'Notifications are blocked. Allow them in your browser settings to receive replies.'
          : enabled ? 'This browser is registered for notifications on this account.'
            : 'This browser is not registered. Enable notifications here, even if your browser already allows them.';
      }

      auth.onAuthStateChanged(session, async current => {
        settings.hidden = !current;
        if (!current) return;
        button.disabled = true;
        status.textContent = 'Checking this device…';
        try {
          const api = await loadMessaging();
          if (!(await api.isSupported())) {
            status.textContent = 'This browser cannot receive notifications. On iPhone or iPad, add wolno.art to your Home Screen and open it there.';
            return;
          }
          const config = await store.getDoc(store.doc(db, 'configuracion', 'notificaciones'));
          if (session.currentUser !== current) return;
          vapidKey = config.data()?.vapidKey;
          const fid = registeredId(current.uid);
          enabled = !!fid && (await store.getDocFromServer(device(current.uid, fid))).exists();
          if (session.currentUser !== current) return;
          if (!enabled && !/^[A-Za-z0-9_-]{87}$/.test(vapidKey)) {
            status.textContent = 'Browser notifications are not configured yet.';
            return;
          }
          showState();
        } catch {
          status.textContent = 'Could not verify this device in Firestore. Check your connection and reload.';
        }
      });

      button.addEventListener('click', async () => {
        const current = session.currentUser;
        if (!current || button.disabled) return;
        button.disabled = true;
        status.textContent = 'Updating notifications…';
        try {
          if (enabled) {
            await disable(current);
            enabled = false;
          } else {
            enabled = await enable(current, vapidKey, status);
          }
          showState();
        } catch (error) {
          button.disabled = false;
          const step = enabled ? 'Removing this device'
            : status.textContent.startsWith('Saving') ? 'Firestore registration' : 'Push registration';
          status.textContent = notificationError(error, step);
        }
      });
    }

    return { setup, disable, listen: () => auth.onAuthStateChanged(session, listen) };
  }

  function setupEmailSettings(auth, session, store, preferences) {
    const settings = account.querySelector('.email-settings');
    const checkbox = settings.querySelector('input');
    const verify = settings.querySelector('.verify-email');
    const status = settings.querySelector('.email-status');

    function showStatus(current) {
      verify.hidden = !checkbox.checked || current.emailVerified;
      status.textContent = !checkbox.checked ? 'Reply emails are off.'
        : current.emailVerified ? 'Reply emails are on.'
        : 'Verify your email to start receiving replies.';
    }

    let refreshing = false;
    async function refreshVerification() {
      const current = session.currentUser;
      if (!current || current.emailVerified || !checkbox.checked || checkbox.disabled || refreshing) return;
      refreshing = true;
      try {
        await auth.reload(current);
        if (session.currentUser === current) showStatus(current);
      } catch {
        if (session.currentUser === current) status.textContent = 'Could not check verification. Reload to try again.';
      } finally {
        refreshing = false;
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshVerification();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) refreshVerification();
    });

    auth.onAuthStateChanged(session, async current => {
      settings.hidden = !current;
      if (!current) return;
      checkbox.disabled = true;
      verify.hidden = true;
      status.textContent = 'Loading email settings…';
      try {
        const snapshot = await store.getDoc(preferences(current.uid));
        if (session.currentUser !== current) return;
        checkbox.checked = snapshot.data()?.emailRespuestas !== false;
        checkbox.disabled = false;
        showStatus(current);
        refreshVerification();
      } catch {
        if (session.currentUser === current) status.textContent = 'Could not refresh email settings. Reload to retry.';
      }
    });

    checkbox.addEventListener('change', async () => {
      const current = session.currentUser;
      if (!current) return;
      checkbox.disabled = true;
      verify.hidden = true;
      status.textContent = 'Saving…';
      try {
        await store.setDoc(preferences(current.uid), { emailRespuestas: checkbox.checked });
        if (session.currentUser === current) showStatus(current);
      } catch {
        if (session.currentUser !== current) return;
        checkbox.checked = !checkbox.checked;
        showStatus(current);
        status.textContent = 'Could not save this change. Try again.';
      } finally {
        if (session.currentUser === current) checkbox.disabled = false;
      }
    });

    verify.addEventListener('click', async () => {
      const current = session.currentUser;
      if (!current) return;
      verify.disabled = true;
      try {
        await auth.sendEmailVerification(current);
        if (session.currentUser === current) status.textContent = 'Check your inbox, then return to this page.';
      } catch (error) {
        if (session.currentUser === current) status.textContent = errorMessage(error);
      } finally {
        verify.disabled = false;
      }
    });
  }

  function setupAccount(auth, session, store, profile, user, saveProfile, claim) {
    const page = account.dataset.account;
    const form = account.querySelector('form');
    const status = account.querySelector('.window-body > [role="status"]');
    const submit = form.querySelector('button[type="submit"]');
    let busy = false;
    let currentPhoto;
    for (const link of account.querySelectorAll('.guest a[href], .window-body > a[href]')) {
      link.href = accountUrl(link.getAttribute('href'));
    }

    async function showProfile(current) {
      account.querySelector('.logout').hidden = !current;
      account.querySelector('.profile-favorites').hidden = !current;
      account.querySelector('.profile-inbox').hidden = true;
      account.querySelector('.guest').hidden = !!current;
      form.hidden = true;
      if (!current) return;
      const [publicData, privateData] = await Promise.all([
        store.getDoc(profile(current.uid)), store.getDoc(user(current.uid))
      ]);
      if (session.currentUser !== current) return;
      const details = publicData.data();
      currentPhoto = details?.foto;
      const banned = privateData.data()?.baneado;
      account.querySelector('.profile-inbox').hidden = privateData.data()?.foto !== 'Portraits/Aws.jpg';
      account.querySelector('.account-email').textContent = current.email;
      form.elements.username.value = details?.nombreUsuario || '';
      setupPortraitPicker(form, details?.foto);
      const change = form.querySelector('.change-portrait');
      change.open = !portrait(currentPhoto);
      form.hidden = false;
      submit.disabled = !!banned;
      status.textContent = banned ? 'This account is suspended.' : change.open ? 'Choose a profile picture.' : '';
      if (!banned && new URLSearchParams(location.search).has('taken')) {
        status.textContent = 'That name was just taken. Choose another one to finish your profile.';
      }
    }

    auth.onAuthStateChanged(session, current => {
      if (page === 'home') {
        account.querySelector('.window-head').textContent = current ? 'MY PROFILE' : 'LOG IN';
        form.hidden = !!current;
        submit.disabled = false;
        status.textContent = '';
        return;
      }
      if (busy) return;
      status.textContent = '';
      if (page === 'profile') {
        showProfile(current).catch(error => { status.textContent = errorMessage(error); });
      } else if (current && page !== 'password-reset') {
        location.replace(accountUrl('profile'));
      } else {
        submit.disabled = false;
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy || submit.disabled) return;
      const fields = new FormData(form);
      const name = fields.get('username')?.trim().replace(/\s+/g, ' ');
      if (fields.has('username') && !name) {
        status.textContent = 'Enter a display name.';
        return;
      }
      if (name && (name.includes('/') || name === '.' || name === '..' || /^__.*__$/.test(name))) {
        status.textContent = 'Choose a name without slashes or reserved characters.';
        return;
      }
      const email = fields.get('email')?.trim();
      const password = fields.get('password');
      const photo = fields.get('portrait') || (page === 'profile' ? currentPhoto : null);
      if (form.querySelector('.portrait-picker') && !portrait(photo)) {
        status.textContent = 'Choose a profile picture first.';
        form.querySelector('.portrait-picker button').focus();
        return;
      }
      busy = submit.disabled = true;
      status.textContent = 'Please wait…';
      try {
        if (page === 'password-reset') {
          await auth.sendPasswordResetEmail(session, email);
          status.textContent = 'If this address has an account, a reset link will be sent.';
        } else if (page === 'profile') {
          await saveProfile(session.currentUser.uid, name, photo);
          currentPhoto = photo;
          status.textContent = 'Profile saved!';
          returnToDiscussion();
        } else {
          if (page === 'register') {
            if (name.toLowerCase() === 'wolno' || (await store.getDoc(claim(name))).exists()) {
              throw { code: 'name-taken' };
            }
            const result = await auth.createUserWithEmailAndPassword(session, email, password);
            const emailReplies = fields.has('emailReplies');
            await saveProfile(result.user.uid, name, photo, emailReplies);
            if (emailReplies && !result.user.emailVerified) {
              try {
                await auth.sendEmailVerification(result.user);
              } catch {
                // The profile page lets the user retry verification.
                location.replace(accountUrl('profile'));
                return;
              }
            }
          } else {
            await auth.signInWithEmailAndPassword(session, email, password);
          }
          if (page === 'home') {
            form.reset();
            status.textContent = '';
          } else if (!returnToDiscussion()) location.replace(accountUrl('profile'));
        }
      } catch (error) {
        if (page === 'register' && session.currentUser) {
          const url = accountUrl('profile');
          if (error.code === 'name-taken') url.searchParams.set('taken', '1');
          location.replace(url);
        } else {
          status.textContent = errorMessage(error);
        }
      } finally {
        busy = submit.disabled = false;
      }
    });
  }

  function replyUrl(reply) {
    const [type, group, id] = reply.seccionId.split(':');
    const url = new URL('pages/reader', root);
    if (type === 'art') {
      url.pathname = new URL('pages/artwork', root).pathname;
      url.searchParams.set('work', group);
    } else if (type === 'wiki') {
      url.pathname = new URL('pages/wiki/' + (group === 'personaje' ? 'characters' : 'comics') + '/' + id, root).pathname;
    } else {
      url.searchParams.set('comic', group);
      url.searchParams.set('display', id === 'all' ? 'all' : 'chapter');
      if (id !== 'all') url.searchParams.set('chapter', id);
    }
    url.hash = 'comment-' + reply.id;
    return url;
  }

  function watchReplies(store, db, profile, uid, notifications) {
    const lists = notifications.map(details => details.querySelector('.notification-list'));
    const comments = store.collection(db, 'comentario');
    const key = 'wolno:replies:' + uid;
    const readState = store.doc(db, 'lecturas', uid);
    let previousRead = 0;
    try { previousRead = Number(localStorage.getItem(key)) || 0; } catch { /* Storage may be blocked. */ }
    let seen = null;
    let saving = false;
    let stopped = false;
    let replies = [];
    let listeners = [];
    let generation = 0;
    const authors = new Map();
    for (const list of lists) list.textContent = 'Loading…';

    function authorName(id) {
      if (!authors.has(id)) {
        authors.set(id, store.getDoc(profile(id))
          .then(snapshot => snapshot.data()?.nombreUsuario || 'Someone')
          .catch(() => 'Someone'));
      }
      return authors.get(id);
    }

    function showReplies() {
      for (const list of lists) {
        list.replaceChildren();
        for (const reply of replies) {
          const link = document.createElement('a');
          link.href = replyUrl(reply);
          const name = document.createElement('strong');
          name.textContent = 'Someone';
          authorName(reply.userId).then(author => displayName(name, author));
          const date = document.createElement('time');
          const timestamp = new Date(reply.fecha.toMillis());
          date.dateTime = timestamp.toISOString();
          date.textContent = timestamp.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
          link.append(name, ' replied to your comment', date);
          list.append(link);
        }
        if (!replies.length) list.textContent = 'No replies yet.';
      }
    }

    async function saveReadTime(timestamp) {
      if (saving || stopped) return;
      saving = true;
      try {
        await store.runTransaction(db, async tx => {
          const current = await tx.get(readState);
          const lastRead = current.data()?.vistoHasta;
          if (lastRead && (!timestamp || lastRead.toMillis() >= timestamp.toMillis())) return;
          tx.set(readState, { vistoHasta: timestamp || store.serverTimestamp() });
        });
      } catch {
        for (const list of lists) list.textContent = 'Could not sync read notifications. Reload to retry.';
      } finally {
        saving = false;
      }
    }

    function updateBadge() {
      if (seen !== null && notifications.some(details => details.open) && replies.length) {
        const latest = replies[0].fecha;
        if (latest.toMillis() > seen && !saving) {
          seen = latest.toMillis();
          saveReadTime(latest);
        }
      }
      const count = seen === null ? 0 : replies.filter(reply => reply.fecha.toMillis() > seen).length;
      for (const details of notifications) {
        details.querySelector('span').textContent = count ? String(count) : '';
      }
    }
    for (const details of notifications) details.ontoggle = updateBadge;

    function failed() {
      for (const list of lists) list.textContent = 'Unable to load notifications.';
    }
    const stopReadState = store.onSnapshot(readState, snapshot => {
      const timestamp = snapshot.data()?.vistoHasta;
      if (timestamp) {
        seen = Math.max(seen || 0, timestamp.toMillis());
        try { localStorage.removeItem(key); } catch { /* Storage may be blocked. */ }
        updateBadge();
      } else if (!snapshot.exists()) {
        // Import the old browser marker once. Without one, start at the server's current time.
        saveReadTime(previousRead > 0 && previousRead <= Date.now() ? store.Timestamp.fromMillis(previousRead) : null);
      }
    }, failed);
    const own = store.query(comments, store.where('userId', '==', uid));
    const stop = store.onSnapshot(own, snapshot => {
      const current = ++generation;
      listeners.forEach(unsubscribe => unsubscribe());
      listeners = [];
      const ids = snapshot.docs.filter(doc => doc.data().seccionId).map(doc => doc.id);
      const batches = new Map();
      if (!ids.length) {
        for (const list of lists) list.textContent = 'No replies yet.';
        replies = [];
        updateBadge();
      }
      // Firestore accepts up to 30 values per "in" query.
      for (let start = 0; start < ids.length; start += 30) {
        const query = store.query(comments, store.where('respuesta', 'in', ids.slice(start, start + 30)));
        listeners.push(store.onSnapshot(query, results => {
          if (generation !== current) return;
          batches.set(start, results.docs.map(doc => ({ ...doc.data(), id: doc.id }))
            .filter(reply => reply.userId !== uid && reply.seccionId && reply.fecha));
          replies = [...batches.values()].flat().sort((a, b) => b.fecha.toMillis() - a.fecha.toMillis());
          showReplies();
          updateBadge();
        }, failed));
      }
    }, failed);
    return () => {
      stopped = true;
      stopReadState();
      generation++;
      stop();
      listeners.forEach(unsubscribe => unsubscribe());
      for (const details of notifications) details.ontoggle = null;
    };
  }

  function orderedThread(comments) {
    const byId = new Map(comments.map(comment => [comment.id, comment]));
    const children = new Map();
    const roots = [];
    for (const comment of comments) {
      const parent = byId.get(comment.respuesta);
      if (!parent || parent === comment) {
        roots.push(comment);
        continue;
      }
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(comment);
    }

    const ordered = [];
    const visited = new Set();
    // A missing parent or a cycle in legacy data must never hide a comment.
    for (const root of [...roots, ...comments]) {
      if (visited.has(root)) continue;
      const pending = [{ comment: root, depth: 0 }];
      while (pending.length) {
        const item = pending.pop();
        if (visited.has(item.comment)) continue;
        visited.add(item.comment);
        ordered.push(item);
        const replies = children.get(item.comment) || [];
        for (let i = replies.length - 1; i >= 0; i--) {
          pending.push({ comment: replies[i], depth: item.depth + 1, parent: item.comment });
        }
      }
    }
    return ordered;
  }

  function emoteImage(file) {
    const image = document.createElement('img');
    image.src = new URL('assets/images/emoji/' + file, root);
    image.alt = ':' + file.split('.')[0] + ':';
    image.title = image.alt;
    image.className = 'comment-emote';
    return image;
  }

  function renderMessage(container, raw) {
    const text = raw.replace(/<img\b[^>]*>/gi, '[emoji]');
    let offset = 0;
    for (const match of text.matchAll(/:([a-z0-9_]+):/gi)) {
      const file = emotes.get(match[1].toLowerCase());
      if (!file) continue;
      container.append(text.slice(offset, match.index), emoteImage(file));
      offset = match.index + match[0].length;
    }
    container.append(text.slice(offset));
  }

  function setupEmotes(form, text) {
    const toggle = form.querySelector('.emote-toggle');
    const picker = form.querySelector('.emote-picker');
    const search = picker.querySelector('input');
    const grid = picker.querySelector('.emote-grid');
    const hint = picker.querySelector('[role="status"]');

    function close() {
      picker.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }

    function insert(code) {
      const start = text.selectionStart;
      const end = text.selectionEnd;
      if (text.value.length - (end - start) + code.length > text.maxLength) {
        hint.textContent = 'This emote would exceed the comment limit.';
        return;
      }
      text.setRangeText(code, start, end, 'end');
      close();
      text.focus();
    }

    toggle.addEventListener('click', () => {
      if (!picker.hidden) {
        close();
        return;
      }
      if (!grid.children.length) {
        for (const file of emoteFiles) {
          const image = emoteImage(file);
          const button = document.createElement('button');
          button.type = 'button';
          button.title = image.alt;
          button.append(image);
          button.onclick = () => insert(image.alt);
          grid.append(button);
        }
      }
      picker.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      search.value = '';
      hint.textContent = '';
      for (const button of grid.children) button.hidden = false;
      search.focus();
    });
    search.addEventListener('input', () => {
      const term = search.value.trim().toLowerCase();
      for (const button of grid.children) button.hidden = !button.title.toLowerCase().includes(term);
      hint.textContent = grid.querySelector('button:not([hidden])') ? '' : 'No matching emotes.';
    });
    picker.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target === search) event.preventDefault();
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        text.focus();
      }
    });
    return close;
  }

  function setupDiscussion(auth, session, store, db, profile, user, discussion) {
    const list = discussion.querySelector('.comment-list');
    const status = discussion.querySelector('[role="status"]');
    const form = discussion.querySelector('form');
    const text = form.querySelector('textarea');
    const submit = form.querySelector('[type="submit"]');
    const cancel = form.querySelector('.comment-cancel');
    const closeEmotes = setupEmotes(form, text);
    const guest = discussion.querySelector('.guest');
    const profiles = new Map();
    const profileListeners = new Map();
    const failedProfiles = new Set();
    let section = '';
    let unsubscribe;
    let thread = [];
    let comments = [];
    let target;
    let editing = false;
    let canPost = false;

    function showGuestLinks() {
      guest.replaceChildren();
      const login = document.createElement('a');
      login.href = accountUrl('login', section);
      login.textContent = 'Log in';
      const register = document.createElement('a');
      register.href = accountUrl('register', section);
      register.textContent = 'create an account';
      guest.append(login, ' or ', register, ' to comment.');
    }

    function resetForm() {
      closeEmotes();
      target = null;
      editing = false;
      form.reset();
      form.querySelector('label span').textContent = 'Leave a comment';
      submit.textContent = 'Post comment';
      cancel.hidden = true;
    }
    cancel.addEventListener('click', resetForm);

    function action(label, comment, edit) {
      const button = document.createElement('button');
      button.className = 'aero-button';
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        closeEmotes();
        target = comment;
        editing = edit;
        text.value = edit ? comment.comentario : '';
        form.querySelector('label span').textContent = edit ? 'Edit comment' : 'Reply to ' + author(comment);
        submit.textContent = edit ? 'Save changes' : 'Post reply';
        cancel.hidden = false;
        text.focus();
      });
      return button;
    }

    function author(comment) {
      if (failedProfiles.has(comment.userId)) return 'Profile unavailable';
      if (!profiles.has(comment.userId)) return 'Loading profile…';
      return profiles.get(comment.userId)?.nombreUsuario || 'Unknown user';
    }

    function render() {
      list.replaceChildren();
      for (const { comment, parent, depth } of thread) {
        const article = document.createElement('article');
        article.className = 'comment';
        article.id = 'comment-' + comment.id;
        article.style.setProperty('--depth', Math.min(depth, 5));
        article.classList.toggle('reply', depth > 0);
        const image = document.createElement('img');
        image.className = 'avatar';
        setAvatar(image, profiles.get(comment.userId)?.foto);
        article.classList.toggle('no-avatar', image.hidden);
        image.alt = '';
        const body = document.createElement('div');
        const name = document.createElement('strong');
        displayName(name, author(comment));
        const date = document.createElement('time');
        date.textContent = comment.fecha?.toDate().toLocaleString('en') || '';
        if (comment.editado) date.textContent += ' · Edited';
        body.append(name, date);
        if (parent) {
          const link = document.createElement('a');
          link.className = 'reply-to';
          link.href = '#comment-' + parent.id;
          link.textContent = '↪ Reply to ' + author(parent);
          body.append(link);
        }
        const message = document.createElement('p');
        message.className = 'message';
        // Legacy image tags are text, never executable HTML.
        renderMessage(message, comment.comentario);
        body.append(message);
        if (canPost) {
          const actions = document.createElement('div');
          actions.className = 'comment-actions';
          actions.append(action('Reply', comment, false));
          if (comment.userId === session.currentUser?.uid) actions.append(action('Edit', comment, true));
          body.append(actions);
        }
        article.append(image, body);
        list.append(article);
      }
    }

    function watchAuthors() {
      const ids = new Set(comments.map(comment => comment.userId));
      for (const [uid, stop] of profileListeners) {
        if (ids.has(uid)) continue;
        stop();
        profileListeners.delete(uid);
        failedProfiles.delete(uid);
        profiles.delete(uid);
      }
      for (const uid of ids) {
        if (profileListeners.has(uid)) continue;
        const stop = store.onSnapshot(profile(uid), snapshot => {
          profiles.set(uid, snapshot.data());
          failedProfiles.delete(uid);
          render();
        }, () => {
          failedProfiles.add(uid);
          profiles.delete(uid);
          render();
        });
        profileListeners.set(uid, stop);
      }
    }

    function loadSection() {
      const next = discussion.dataset.comments;
      if (next === section) return;
      section = next;
      unsubscribe?.();
      resetForm();
      comments = [];
      thread = [];
      watchAuthors();
      list.replaceChildren();
      if (!section) return;
      if (!session.currentUser) showGuestLinks();
      status.textContent = 'Loading comments…';
      const query = store.query(store.collection(db, 'comentario'), store.where('seccionId', '==', section));
      unsubscribe = store.onSnapshot(query, snapshot => {
        if (section !== next) return;
        comments = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        comments.sort((a, b) => (a.fecha?.toMillis() || 0) - (b.fecha?.toMillis() || 0));
        thread = orderedThread(comments);
        watchAuthors();
        status.textContent = comments.length ? '' : 'No comments yet.';
        render();
        if (location.hash.startsWith('#comment-')) {
          document.getElementById(location.hash.slice(1))?.scrollIntoView();
        }
      }, error => { status.textContent = errorMessage(error); });
    }
    new MutationObserver(loadSection).observe(discussion, { attributeFilter: ['data-comments'] });
    loadSection();

    auth.onAuthStateChanged(session, async current => {
      canPost = false;
      form.hidden = true;
      resetForm();
      guest.hidden = !!current;
      render();
      if (!current) {
        showGuestLinks();
        return;
      }
      try {
        const [privateData, publicData] = await Promise.all([
          store.getDoc(user(current.uid)), store.getDoc(profile(current.uid))
        ]);
        if (session.currentUser !== current) return;
        canPost = privateData.data()?.baneado === false && publicData.exists();
        form.hidden = !canPost;
        guest.hidden = canPost;
        guest.textContent = privateData.data()?.baneado ? 'This account is suspended.' : '';
        if (!canPost && !privateData.data()?.baneado) {
          const link = document.createElement('a');
          link.href = accountUrl('profile', section);
          link.textContent = 'Finish setting up your profile';
          guest.append(link);
        }
        render();
      } catch (error) {
        status.textContent = errorMessage(error);
      }
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const message = text.value.trim();
      if (!message || !canPost || submit.disabled) return;
      submit.disabled = true;
      const postedSection = section;
      try {
        if (editing) {
          await store.updateDoc(store.doc(db, 'comentario', target.id), {
            comentario: message, editado: store.serverTimestamp()
          });
        } else {
          await store.addDoc(store.collection(db, 'comentario'), {
            userId: session.currentUser.uid, seccionId: section, comentario: message,
            fecha: store.serverTimestamp(), respuesta: target?.id || ''
          });
        }
        if (section === postedSection) resetForm();
      } catch (error) {
        status.textContent = error.code === 'permission-denied'
          ? 'Check your comment for blocked words or check your account status.'
          : errorMessage(error);
      } finally {
        submit.disabled = false;
      }
    });
  }

  if (account) {
    const privacy = document.createElement('details');
    privacy.className = 'account-privacy';
    privacy.innerHTML = `
      <summary>How I store your information</summary>
      <p>When you sign up or log in, your browser sends your email and password to Firebase Authentication over HTTPS. Firebase stores a password hash, a one-way representation it uses to verify your password.</p>
      <p>I’m Wolno, the site owner. I can see your email in Firebase, but I can’t read or recover your password. If you forget it, Firebase can email you a link to set a new one.</p>
      <p>Your display name, portrait and comments are public. Firestore stores them with your account ID. Its access rules restrict profile and comment edits to their owners. I can also moderate accounts and comments.</p>
      <p>Guestbook entries are public. Only I can read messages and drawings sent from the homepage. Anonymous submissions leave out your name and account ID.</p>
      <p>Reply emails are on by default. I use your verified email address to send you a link when someone replies to your comment. You can turn these emails off under My Profile.</p>
      <p>If you enable browser notifications, I store a Firebase installation ID for that browser to send reply alerts. You can disable them in My Profile or log out on that device.</p>
      <p>Your browser keeps you signed in. Firestore saves when you last read your replies so your notification count stays in sync across devices. Log out when you’re done on a shared device.</p>`;
    account.querySelector('.window-body').append(privacy);
  }
  if (account?.dataset.account === 'register') setupPortraitPicker(account.querySelector('form'));
  for (const panel of [discussion, artworkDiscussion]) {
    if (!panel) continue;
    panel.innerHTML = `
      <h2 class="window-head" tabindex="-1">Comments</h2>
      <div class="window-body">
        ${panel === artworkDiscussion || panel.dataset.comments.startsWith('art:') ? '<p class="artwork-privacy">Comments on this artwork are public.</p>' : ''}
        <p role="status">Connecting…</p>
        <div class="comment-list"></div>
        <p class="guest" hidden></p>
        <form hidden>
          <label><span>Leave a comment</span><textarea required rows="3" maxlength="2000"></textarea></label>
          <div class="comment-actions">
            <button type="submit" class="cta">Post comment</button>
            <button type="button" class="aero-button emote-toggle" aria-expanded="false">Emotes</button>
            <button type="button" class="aero-button comment-cancel" hidden>Cancel</button>
          </div>
          <div class="emote-picker" hidden>
            <input type="search" placeholder="Search emotes" aria-label="Search emotes" autocomplete="off">
            <div class="emote-grid"></div>
            <p role="status"></p>
          </div>
        </form>
      </div>`;
  }
  start().catch(() => {
    window.wolnoVisitors?.unavailable();
    const panel = account || discussion || artworkDiscussion;
    if (!panel) return;
    panel.querySelector('.window-body > [role="status"]').textContent = location.protocol === 'file:'
      ? 'Open the site over HTTP or HTTPS to use accounts and comments.'
      : 'Unable to connect. Please reload the page.';
    const submit = panel.querySelector('[type="submit"]');
    submit.disabled = true;
  });
})();
