'use strict';

window.wolnoVisitors = (() => {
  const history = document.querySelector('[data-visitor-list]');
  const collection = history?.dataset.visitorList;
  const preview = !!document.querySelector('.guestbook-preview');
  const moderation = document.querySelector('.moderation');
  const drawing = document.querySelector('[data-send]');
  const viewer = document.querySelector('.drawing-viewer');
  if (viewer) {
    viewer.querySelector('.lightbox-close').onclick = () => viewer.close();
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('close', () => artFavorites.close());
  }
  let sendDrawing;
  let showApproved;

  async function setupFilter(store, db) {
    const form = moderation.querySelector('form');
    const notice = form.querySelector('[role="status"]');
    const submit = form.querySelector('button');
    const config = store.doc(db, 'moderacion', 'palabras');
    submit.disabled = true;
    try {
      const saved = await store.getDocFromServer(config);
      form.elements.words.value = (saved.data()?.lista ?? 'fuck|shit|bitch').split('|').join('\n');
      submit.disabled = false;
    } catch {
      notice.textContent = 'Could not load the banned words.';
    }
    form.onsubmit = async event => {
      event.preventDefault();
      const words = form.elements.words.value.toLowerCase().split(/\s+/).filter(Boolean);
      if (words.some(word => !/^[a-z0-9áéíóúüñ]+$/.test(word))) {
        notice.textContent = 'Use letters and numbers only, one word per line.';
        return;
      }
      submit.disabled = true;
      try {
        await store.setDoc(config, { lista: [...new Set(words)].join('|') });
        notice.textContent = 'Banned words saved.';
      } catch {
        notice.textContent = 'Could not save the list.';
      } finally {
        submit.disabled = false;
      }
    };
  }

  function showHistory(store, db, admin) {
    const entries = history.querySelector('.visitor-entries');
    const notice = history.querySelector('[role="status"]');
    const older = history.querySelector('.load-older');
    const gallery = collection === 'dibujos';
    let stop;
    let limit = preview ? 3 : 25;
    entries.replaceChildren();
    if (older) older.hidden = true;
    if (collection === 'buzon' && !admin) {
      notice.textContent = 'This inbox is private.';
      return;
    }

    function render(doc) {
      const data = doc.data();
      const card = document.createElement('article');
      const header = document.createElement('header');
      const author = document.createElement('strong');
      author.textContent = data.nombre || 'Anonymous';
      author.className = data.uid || (data.dibujo && data.nombre) ? 'signed-name' : 'guest-author';
      const date = document.createElement('time');
      const timestamp = gallery ? data.publicado : data.fecha;
      date.textContent = timestamp?.toDate().toLocaleString('en', preview ? { dateStyle: 'medium' } : {}) || 'Sending…';
      header.append(author, date);
      card.append(header);
      if (data.dibujo) {
        const canvas = document.createElement('canvas');
        window.wolnoDrawing.paint(canvas, data.dibujo.toUint8Array());
        card.append(canvas);
        const download = document.createElement('button');
        download.type = 'button';
        download.className = 'aero-button';
        download.textContent = 'Download PNG';
        download.onclick = () => window.wolnoDrawing.savePNG(canvas, `wolno-art-${doc.id}.png`);
        card.append(download);
        if (gallery) {
          card.id = 'drawing-' + doc.id;
          const key = 'drawing%2F' + doc.id;
          const heart = document.createElement('button');
          heart.type = 'button';
          heart.className = 'aero-button favorite-toggle';
          const comments = document.createElement('button');
          comments.type = 'button';
          comments.className = 'aero-button';
          comments.textContent = 'Comments';
          comments.onclick = () => {
            const image = viewer.querySelector('img');
            image.src = canvas.toDataURL('image/png');
            image.alt = author.textContent;
            viewer.querySelector('figcaption').textContent = author.textContent;
            artFavorites.show(viewer.querySelector('.favorite-toggle'), key);
            viewer.showModal();
            artFavorites.setCommentsOpen(true);
          };
          card.append(comments, heart);
          artFavorites.bind(heart, key);
          if (admin) {
            const copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'aero-button';
            copy.textContent = 'Copy ID';
            copy.onclick = async () => {
              try {
                await navigator.clipboard.writeText(doc.id);
                copy.textContent = 'Copied!';
              } catch {
                notice.textContent = 'Drawing ID: ' + doc.id;
              }
            };
            card.append(copy);
          }
        }
        if (admin) {
          const move = document.createElement('button');
          move.type = 'button';
          move.className = 'cta';
          move.textContent = gallery ? 'Return to inbox' : 'Approve & publish';
          move.onclick = async () => {
            if (!confirm(gallery ? 'Remove this drawing from the gallery?' : 'Publish this drawing in the visitor gallery?')) return;
            move.disabled = true;
            const target = store.doc(db, gallery ? 'buzon' : 'dibujos', doc.id);
            const artwork = { dibujo: data.dibujo, fecha: data.fecha };
            if (data.nombre) artwork.nombre = data.nombre;
            if (!gallery) artwork.publicado = store.serverTimestamp();
            const batch = store.writeBatch(db);
            batch.set(target, artwork);
            batch.delete(doc.ref);
            try {
              await batch.commit();
            } catch {
              move.disabled = false;
              notice.textContent = 'Could not move the drawing. Please try again.';
            }
          };
          card.append(move);
        }
      } else {
        const message = document.createElement('p');
        const excerpt = preview ? Array.from(data.mensaje).slice(0, 120).join('') : data.mensaje;
        message.textContent = excerpt.length < data.mensaje.length ? excerpt + '…' : excerpt;
        card.append(message);
      }
      if (admin && !gallery && !preview) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'aero-button';
        remove.textContent = 'Delete';
        remove.onclick = async () => {
          if (!confirm('Delete this entry permanently?')) return;
          try {
            await store.deleteDoc(doc.ref);
          } catch {
            notice.textContent = 'Could not delete this entry.';
          }
        };
        card.append(remove);
      }
      return card;
    }

    function listen() {
      stop?.();
      const query = store.query(store.collection(db, collection),
        store.orderBy(gallery ? 'publicado' : 'fecha', 'desc'), store.limit(limit + (older ? 1 : 0)));
      stop = store.onSnapshot(query, snapshot => {
        if (viewer?.open) {
          const key = viewer.querySelector('.favorite-toggle').dataset.favorite;
          if (!snapshot.docs.some(doc => doc.id === artFavorites.drawingId(key))) viewer.close();
        }
        entries.replaceChildren(...snapshot.docs.slice(0, limit).map(render));
        if (gallery && location.hash.startsWith('#drawing-')) {
          document.getElementById(location.hash.slice(1))?.scrollIntoView();
        }
        notice.textContent = snapshot.empty ? 'No entries yet.' : '';
        if (older) older.hidden = snapshot.docs.length <= limit;
      }, () => {
        entries.replaceChildren();
        notice.textContent = 'Unable to load entries. Please try again.';
      });
    }
    if (older) older.onclick = () => {
      limit += 25;
      listen();
    };
    listen();
    return () => stop?.();
  }

  function setupForm(form, auth, session, store, db) {
    const guestbook = form.id === 'guestbook-form';
    const status = form.querySelector('[role="status"]');
    const submit = form.querySelector('button[type="submit"]');
    let profile;
    let stopProfile;
    let sending = false;
    function updateIdentity(current) {
      if (guestbook) {
        const input = form.elements.name;
        input.closest('label').hidden = !!current;
        input.required = !current;
        const label = form.querySelector('.signed-name');
        label.hidden = !current;
        label.textContent = profile?.nombreUsuario || 'Loading your profile…';
        submit.disabled = sending || (!!current && !profile);
      } else {
        form.querySelector('.visitor-identity').hidden = !current;
        submit.textContent = current ? 'Send' : 'Send anonymously';
        submit.disabled = sending;
      }
    }

    auth.onAuthStateChanged(session, current => {
      stopProfile?.();
      profile = null;
      if (!guestbook) form.elements.anonymous.checked = true;
      status.textContent = '';
      updateIdentity(current);
      if (!current) return;
      stopProfile = store.onSnapshot(store.doc(db, 'perfiles', current.uid), snapshot => {
        profile = snapshot.data();
        updateIdentity(current);
        if (guestbook && !profile) status.textContent = 'Complete your profile to sign the guestbook.';
      }, () => { status.textContent = 'Could not load your profile.'; });
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending || submit.disabled) return;
      const current = session.currentUser;
      const signed = !!current && (guestbook || !form.elements.anonymous.checked);
      if (signed && !profile?.nombreUsuario) {
        status.textContent = 'Your profile is unavailable. Try again or send anonymously.';
        return;
      }
      const nombre = signed ? profile?.nombreUsuario : guestbook ? form.elements.name.value.trim() : '';
      const mensaje = form.elements.message.value.trim();
      if (!mensaje || (guestbook && !nombre)) {
        status.textContent = 'Please fill in all required fields.';
        return;
      }
      sending = submit.disabled = true;
      status.textContent = 'Sending…';
      try {
        await store.addDoc(store.collection(db, guestbook ? 'guestbook' : 'buzon'), {
          nombre, mensaje, uid: signed ? current.uid : '', fecha: store.serverTimestamp()
        });
        form.reset();
        status.textContent = guestbook ? 'Thanks for signing!' : 'Message sent!';
      } catch (error) {
        status.textContent = guestbook && error.code === 'permission-denied'
          ? 'Check your name and message for blocked words, or check your account status.'
          : 'Could not send your message. Please try again.';
      } finally {
        sending = false;
        updateIdentity(session.currentUser);
      }
    });
  }

  function connect(auth, session, store, db) {
    if (showApproved) {
      store.onSnapshot(store.collection(db, 'dibujos'), snapshot => {
        showApproved(snapshot.docs);
      }, () => showApproved(null));
    }
    for (const form of document.querySelectorAll('#guestbook-form, #message-form')) {
      setupForm(form, auth, session, store, db);
    }
    if (drawing) {
      const identity = drawing.parentElement.querySelector('.drawing-identity');
      const anonymous = identity.querySelector('[name="anonymous"]');
      auth.onAuthStateChanged(session, current => {
        anonymous.checked = true;
        identity.hidden = !current;
        drawing.textContent = current ? 'Send' : 'Send anonymously';
        drawing.disabled = false;
      });
      sendDrawing = async pixels => {
        const current = session.currentUser;
        const entry = { dibujo: store.Bytes.fromUint8Array(pixels), fecha: store.serverTimestamp() };
        if (current && !anonymous.checked) {
          const profile = await store.getDoc(store.doc(db, 'perfiles', current.uid));
          if (session.currentUser !== current || !profile.data()?.nombreUsuario) {
            throw new Error('profile-unavailable');
          }
          entry.nombre = profile.data().nombreUsuario;
        }
        await store.addDoc(store.collection(db, 'buzon'), entry);
        anonymous.checked = true;
      };
    }
    if (!history) return;
    let stopHistory;
    auth.onAuthStateChanged(session, async current => {
      stopHistory?.();
      if (moderation) moderation.hidden = true;
      stopHistory = showHistory(store, db, false);
      if (!current || preview) return;
      try {
        const user = await store.getDoc(store.doc(db, 'user', current.uid));
        if (session.currentUser !== current || user.data()?.foto !== 'Portraits/Aws.jpg') return;
        stopHistory?.();
        stopHistory = showHistory(store, db, true);
        if (moderation) {
          moderation.hidden = false;
          setupFilter(store, db);
        }
      } catch {
        history.querySelector('[role="status"]').textContent = 'Could not check your account.';
      }
    });
  }

  function unavailable() {
    showApproved?.(null);
    const message = location.protocol === 'file:'
      ? 'Open the site over HTTP or HTTPS to send and read entries.'
      : 'Unable to connect. Please reload the page.';
    for (const status of document.querySelectorAll('.visitor-form [role="status"]')) status.textContent = message;
    if (history) history.querySelector('[role="status"]').textContent = message;
    if (drawing) drawing.closest('.drawing-editor').querySelector('[role="status"]').textContent = message;
  }

  return {
    connect, unavailable, sendDrawing: pixels => sendDrawing(pixels),
    onApproved: render => { showApproved = render; }
  };
})();
