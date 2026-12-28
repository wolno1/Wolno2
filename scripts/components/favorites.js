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
  let onGalleryChange;

  function keyFor(source) {
    const url = new URL(source, document.baseURI);
    if (url.origin !== images.origin || !url.pathname.startsWith(images.pathname)) return '';
    const path = decodeURIComponent(url.pathname.slice(images.pathname.length));
    if (!/^(portfolio|notebook|wiki\/gallery)\/.+\.(png|jpe?g|jfif|gif|webp|avif)$/i.test(path)) return '';
    return encodeURIComponent(path);
  }

  function sourceFor(key) {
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

  function show(button, source) {
    delete button.dataset.favorite;
    mark(button, source);
    const key = button.dataset.favorite;
    button.hidden = !key;
    if (!key) {
      close();
      return;
    }
    button.onclick = () => toggle(key, button);
    if (key === currentKey) return;
    close();
    currentKey = key;
    watchCount();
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
    stopCount?.();
    stopCount = null;
    currentKey = '';
    total = null;
  }

  async function toggle(key, button) {
    if (!uid) {
      location.assign(new URL('pages/auth/login', root));
      return;
    }
    if (pending.has(key)) return;
    const owner = uid;
    const favorite = store.doc(db, 'favoritos', owner, 'obras', key);
    const count = store.doc(db, 'conteosFavoritos', key);
    const adding = !saved.has(key);
    const wiki = location.pathname.match(/\/wiki\/characters\/([a-z]+)(?:\.html)?$/)?.[1] || '';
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
    } catch {
      if (uid === owner) {
        const status = document.createElement('span');
        status.className = 'favorite-error';
        status.setAttribute('role', 'alert');
        status.textContent = 'Could not update favorites. Please try again.';
        button.after(status);
        setTimeout(() => status.remove(), 4000);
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
    watchCount();
    auth.onAuthStateChanged(session, user => {
      stopGallery?.();
      saved.clear();
      uid = user?.uid;
      ready = !uid;
      failed = false;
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
      }, () => {
        failed = true;
        refresh();
        onGalleryChange?.(saved, uid, ready, failed);
      });
    });
  }

  function gallery(render) {
    onGalleryChange = render;
    render(saved, uid, ready, failed);
  }

  return { keyFor, sourceFor, mark, show, close, connect, gallery };
})();
