'use strict';

window.artFavorites = (() => {
  const root = new URL('../../', document.currentScript.src);
  const images = new URL('assets/images/', root);
  const saved = new Map();
  const pending = new Set();
  let session, store, db, uid;
  let stopGallery, stopCount;
  let currentKey = '';
  let total = null;
  let ready = false;
  let failed = false;
  let message = '';
  let messageKey = '';
  let messageTimer;
  let onGalleryChange;
  let connected;
  const connection = new Promise(resolve => { connected = resolve; });
  const discussion = document.querySelector('.artwork-page') ? null : document.createElement('section');
  if (discussion) {
    discussion.className = 'window discussion artwork-discussion';
    discussion.dataset.comments = '';
    discussion.hidden = true;
  }
  let commentsButton;

  function keyFor(source) {
    if (drawingId(source)) return source;
    const url = new URL(source, document.baseURI);
    if (url.origin !== images.origin || !url.pathname.startsWith(images.pathname)) return '';
    const path = decodeURIComponent(url.pathname.slice(images.pathname.length));
    if (!/^(portfolio|notebook|wiki\/gallery)\/.+\.(png|jpe?g|jfif|gif|webp|avif)$/i.test(path)) return '';
    return encodeURIComponent(path);
  }

  function drawingId(key) {
    return /^drawing%2F([a-zA-Z0-9]{20})$/.exec(key)?.[1];
  }

  function watchDrawing(key, render) {
    const id = drawingId(key);
    let stopped = false;
    let unsubscribe;
    connection.then(async () => {
      if (!window.wolnoDrawing) await import(new URL('scripts/pages/drawing.js', root));
      if (stopped) return;
      unsubscribe = store.onSnapshot(store.doc(db, 'dibujos', id), snapshot => {
        const data = snapshot.data();
        if (!data?.dibujo) return render(null);
        const canvas = document.createElement('canvas');
        window.wolnoDrawing.paint(canvas, data.dibujo.toUint8Array());
        render({
          url: canvas.toDataURL('image/png'),
          title: data.nombre ? 'Drawing by ' + data.nombre : 'Anonymous drawing'
        });
      }, () => render(null));
    }).catch(() => { if (!stopped) render(null); });
    return () => {
      stopped = true;
      unsubscribe?.();
    };
  }

  function sourceFor(key) {
    if (drawingId(key)) return null;
    let path;
    try {
      path = decodeURIComponent(key);
    } catch {
      return null;
    }
    const url = new URL(path.split('/').map(encodeURIComponent).join('/'), images);
    return keyFor(url) === key ? url.href : null;
  }

  function paint(button) {
    const key = button.dataset.favorite;
    const selected = saved.has(key);
    button.classList.toggle('is-favorite', selected);
    if (!button.classList.contains('favorite-toggle')) return;
    const count = currentKey === key && total !== null ? ' ' + total : '';
    button.textContent = (selected ? '♥' : '♡') + count;
    button.setAttribute('aria-pressed', String(selected));
    const label = !uid ? 'Log in to save favorites' : selected ? 'Remove from favorites' : 'Add to favorites';
    button.title = label;
    button.setAttribute('aria-label', label + (count ? '. ' + total + ' favorites' : ''));
    button.disabled = !ready || failed || pending.has(key);
    const status = button.nextElementSibling;
    if (status?.classList.contains('favorite-status')) {
      status.textContent = failed || messageKey === key ? message : '';
    }
  }

  function refresh() {
    document.querySelectorAll('[data-favorite]').forEach(paint);
  }

  function mark(button, source) {
    const key = keyFor(source);
    if (!key) return;
    button.dataset.favorite = key;
    paint(button);
  }

  function bind(button, source) {
    if (!button.nextElementSibling?.classList.contains('favorite-status')) {
      const status = document.createElement('span');
      status.className = 'favorite-status';
      status.setAttribute('role', 'status');
      button.after(status);
    }
    delete button.dataset.favorite;
    mark(button, source);
    const key = button.dataset.favorite;
    button.hidden = !key;
    if (key) button.onclick = () => toggle(key);
    return key;
  }

  function show(button, source) {
    const key = bind(button, source);
    if (!key) {
      close();
      return;
    }
    const viewer = button.closest('dialog, .portfolio-lightbox, .notebook-lightbox');
    if (viewer) {
      if (!commentsButton) {
        commentsButton = document.createElement('button');
        commentsButton.type = 'button';
        commentsButton.className = 'aero-button artwork-comments-toggle';
        commentsButton.textContent = 'Comments';
        commentsButton.setAttribute('aria-expanded', 'false');
        commentsButton.onclick = () => setCommentsOpen(discussion.hidden);
        const controls = document.createElement('div');
        controls.className = 'artwork-controls';
        button.before(controls);
        controls.append(commentsButton, button, button.nextElementSibling);
        viewer.append(discussion);
      }
      if (!discussion.hidden) discussion.dataset.comments = 'art:' + key;
    }
    if (key === currentKey) return;
    stopCount?.();
    total = null;
    currentKey = key;
    watchCount();
  }

  function setCommentsOpen(open) {
    if (!commentsButton) return;
    discussion.hidden = !open;
    discussion.dataset.comments = open ? 'art:' + currentKey : '';
    commentsButton.setAttribute('aria-expanded', String(open));
    commentsButton.closest('dialog, .portfolio-lightbox, .notebook-lightbox').classList.toggle('with-comments', open);
    if (open) discussion.querySelector('.window-head')?.focus();
    else commentsButton.focus();
  }

  function watchCount() {
    if (!store || !currentKey) return;
    const key = currentKey;
    stopCount = store.onSnapshot(store.doc(db, 'conteosFavoritos', key), snapshot => {
      if (key !== currentKey) return;
      total = snapshot.data()?.total ?? 0;
      refresh();
    }, () => {
      total = null;
      refresh();
    });
  }

  function close() {
    if (discussion && !discussion.hidden) setCommentsOpen(false);
    stopCount?.();
    stopCount = null;
    currentKey = '';
    total = null;
  }

  async function toggle(key) {
    if (!uid) {
      const login = new URL('pages/auth/login', root);
      if (drawingId(key)) login.searchParams.set('from', '/pages/artwork?work=' + encodeURIComponent(key));
      location.assign(login);
      return;
    }
    if (pending.has(key)) return;
    const owner = uid;
    const favorite = store.doc(db, 'favoritos', owner, 'obras', key);
    const count = store.doc(db, 'conteosFavoritos', key);
    const adding = !saved.has(key);
    const wiki = location.pathname.match(/\/wiki\/characters\/([a-z]+)(?:\.html)?$/)?.[1] || '';
    clearTimeout(messageTimer);
    messageKey = key;
    message = 'Saving…';
    pending.add(key);
    refresh();
    try {
      await store.runTransaction(db, async tx => {
        const [item, tally] = await Promise.all([tx.get(favorite), tx.get(count)]);
        if (item.exists() === adding) return;
        const value = tally.data()?.total ?? 0;
        if (adding) tx.set(favorite, { fecha: store.serverTimestamp(), wiki });
        else tx.delete(favorite);
        tx.set(count, { total: value + (adding ? 1 : -1) });
      });
      if (uid === owner && messageKey === key) {
        message = adding ? 'Saved to My Favorites.' : 'Removed from My Favorites.';
        messageTimer = setTimeout(() => {
          message = '';
          refresh();
        }, 3000);
      }
    } catch (error) {
      if (uid === owner && messageKey === key) {
        message = error.code === 'permission-denied'
          ? 'Firestore denied the save. Check the favorites rules and your account status.'
          : 'Could not save this favorite. Check your connection and try again.';
        if (error.code === 'permission-denied') {
          const account = await store.getDoc(store.doc(db, 'user', owner)).catch(() => null);
          if (uid !== owner || messageKey !== key) return;
          if (account && !account.exists()) message = 'Your account record is missing. Finish setting up your profile.';
          else if (account?.data()?.baneado) message = 'This account is suspended.';
        }
      }
    } finally {
      pending.delete(key);
      refresh();
    }
  }

  function connect(auth, currentSession, firestore, database) {
    session = currentSession;
    store = firestore;
    db = database;
    connected();
    watchCount();
    auth.onAuthStateChanged(session, user => {
      stopGallery?.();
      saved.clear();
      uid = user?.uid;
      ready = !uid;
      failed = false;
      clearTimeout(messageTimer);
      message = '';
      messageKey = '';
      refresh();
      onGalleryChange?.(saved, uid, ready, failed);
      if (!uid) return;
      const collection = store.collection(db, 'favoritos', uid, 'obras');
      stopGallery = store.onSnapshot(collection, snapshot => {
        saved.clear();
        for (const doc of snapshot.docs) saved.set(doc.id, doc.data());
        ready = true;
        refresh();
        onGalleryChange?.(saved, uid, ready, failed);
      }, error => {
        failed = true;
        message = error.code === 'permission-denied'
          ? 'Firestore denied access to your favorites. Check the favorites rules.'
          : 'Could not load your favorites. Reload the page to retry.';
        refresh();
        onGalleryChange?.(saved, uid, ready, failed);
      });
    });
  }

  function gallery(render) {
    onGalleryChange = render;
    render(saved, uid, ready, failed);
  }

  return { keyFor, sourceFor, drawingId, watchDrawing, mark, bind, show, close, connect, gallery, discussion, setCommentsOpen };
})();
