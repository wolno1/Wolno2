'use strict';

function shuffled(items) {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const stampTracks = document.querySelectorAll('.stamp-track');
const stampToggle = document.querySelector('.stamp-toggle');
for (const track of stampTracks) {
  const row = track.firstElementChild;
  if (row.childElementCount < 2) continue;

  row.replaceChildren(...shuffled(row.children));

  const repeat = row.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  repeat.querySelectorAll('a').forEach(link => link.tabIndex = -1);
  track.append(repeat);
}

stampToggle.addEventListener('click', () => {
  const paused = stampToggle.closest('.decorations').classList.toggle('paused');
  stampToggle.textContent = paused ? '▶' : 'Ⅱ';
  stampToggle.setAttribute('aria-label', paused ? 'Play web goodies' : 'Pause web goodies');
});

const buttonCode = document.getElementById('button-code');
const copyStatus = document.getElementById('copy-status');
buttonCode.addEventListener('click', () => buttonCode.select());
document.getElementById('copy-button-code').addEventListener('click', async () => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(buttonCode.value);
    } else {
      buttonCode.select();
      if (!document.execCommand('copy')) throw new Error('Copy unavailable');
    }
    copyStatus.textContent = 'Code copied!';
  } catch {
    buttonCode.focus();
    buttonCode.select();
    copyStatus.textContent = 'Copy the selected code manually.';
  }
});

const filters = document.querySelectorAll('[data-filter]');
const gallery = document.querySelector('.gallery');
const works = galleryData.portfolioItems().filter(work => work.content === 'safe');
const viewer = document.querySelector('dialog[aria-labelledby="art-title"]');
const fullImage = viewer.querySelector('img');
const title = document.getElementById('art-title');
viewer.addEventListener('close', () => artFavorites.close());

function showRecentWorks(filter) {
  const tag = filter.dataset.filter;
  const recent = works.filter(work => tag === 'all' || work.tags.includes(tag)).slice(0, 6);
  filters.forEach(item => item.setAttribute('aria-pressed', String(item === filter)));
  gallery.replaceChildren();

  for (const work of recent) {
    const button = document.createElement('button');
    button.className = 'art';
    button.type = 'button';
    artFavorites.mark(button, work.src);
    const description = document.createElement('template');
    description.innerHTML = work.descriptionHtml || '';
    const caption = work.title || description.content.textContent.split(', ArtFight')[0].trim()
      || work.displayDate;
    const image = document.createElement('img');
    image.src = work.thumbnailSrc;
    image.alt = '';
    image.onerror = () => {
      image.onerror = null;
      image.src = work.src;
    };
    button.append(image, caption);
    button.addEventListener('click', () => {
      title.textContent = caption;
      fullImage.alt = work.alt;
      fullImage.src = work.src;
      artFavorites.show(viewer.querySelector('.favorite-toggle'), work.src);
      viewer.showModal();
    });
    gallery.append(button);
  }
}

filters.forEach(filter => filter.addEventListener('click', () => showRecentWorks(filter)));
showRecentWorks(document.querySelector('[data-filter][aria-pressed="true"]'));

function showcase(id, makeCard) {
  const section = document.getElementById(id);
  const grid = section.querySelector('.showcase-grid');
  const status = section.querySelector('.showcase-status');
  const pause = section.querySelector('[data-pause]');
  const next = section.querySelector('[data-next]');
  const narrow = matchMedia('(max-width: 640px)');
  const hover = matchMedia('(hover: hover)');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;
  let items = [];
  let queue = [];
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (paused || !visible || next.hidden || document.hidden || viewer.open ||
        (hover.matches && grid.matches(':hover')) || grid.matches(':has(:focus-visible)')) return;
    timer = setTimeout(advance, 7000);
  }

  function advance() {
    const count = Math.min(items.length, narrow.matches ? 1 : 3);
    const batch = queue.splice(0, count);
    if (batch.length < count) {
      // Finish the current pass before starting another, without duplicating a visible card.
      queue = shuffled(items);
      while (batch.length < count) {
        const index = queue.findIndex(item => !batch.includes(item));
        batch.push(queue.splice(index, 1)[0]);
      }
    }
    grid.replaceChildren(...batch.map(makeCard));
    schedule();
  }

  function update(entries, emptyText) {
    items = entries;
    queue = shuffled(items);
    status.textContent = items.length ? '' : emptyText;
    pause.hidden = next.hidden = items.length <= (narrow.matches ? 1 : 3);
    advance();
  }

  pause.textContent = paused ? 'Play' : 'Pause';
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? 'Play' : 'Pause';
    schedule();
  };
  next.onclick = advance;
  narrow.addEventListener('change', () => update(items, status.textContent));
  grid.addEventListener('mouseenter', schedule);
  grid.addEventListener('mouseleave', schedule);
  grid.addEventListener('focusin', schedule);
  grid.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  viewer.addEventListener('close', schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(section);
  return update;
}

function visitorCard(doc) {
  const data = doc.data();
  const key = 'drawing%2F' + doc.id;
  const caption = data.nombre ? 'Art by ' + data.nombre : 'Anonymous drawing';
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'art';
  const canvas = document.createElement('canvas');
  window.wolnoDrawing.paint(canvas, data.dibujo.toUint8Array());
  card.append(canvas, caption);
  artFavorites.mark(card, key);
  card.onclick = () => {
    title.textContent = fullImage.alt = caption;
    fullImage.src = canvas.toDataURL('image/png');
    artFavorites.show(viewer.querySelector('.favorite-toggle'), key);
    viewer.showModal();
  };
  return card;
}

const showVisitors = showcase('visitor-showcase', visitorCard);
window.wolnoVisitors.onApproved(docs => {
  showVisitors(docs?.filter(doc => doc.data().dibujo) || [],
    docs ? 'No approved drawings yet.' : 'Visitor drawings are unavailable right now.');
  const id = artFavorites.drawingId(viewer.querySelector('.favorite-toggle').dataset.favorite);
  if (viewer.open && id && !docs?.some(doc => doc.id === id)) viewer.close();
});

const showNotebook = showcase('notebook-showcase', entry => {
  const card = document.createElement('a');
  card.className = 'art';
  card.href = 'pages/notebook' + (location.protocol === 'file:' ? '.html' : '') + '?drawing=' + encodeURIComponent(entry.id);
  const image = document.createElement('img');
  image.alt = '';
  image.src = galleryData.notebookThumbnail(entry);
  image.onerror = () => {
    image.onerror = null;
    image.src = 'assets/images/notebook/' + encodeURIComponent(entry.image);
  };
  artFavorites.mark(card, 'assets/images/notebook/' + encodeURIComponent(entry.image));
  card.append(image, 'Art by ' + entry.artist);
  return card;
});
showNotebook(galleryData.notebookEntries(), 'No notebook entries yet.');
