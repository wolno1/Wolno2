'use strict';

(function () {
  const grid = document.querySelector('.favorites-grid');
  const status = document.getElementById('favorites-status');
  const login = document.getElementById('favorites-login');
  const viewer = document.querySelector('.wiki-lightbox');
  const image = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption p');
  const source = viewer.querySelector('.favorite-source');
  const toggle = viewer.querySelector('.favorite-toggle');
  const local = location.protocol === 'file:';
  const catalog = new Map();

  for (const work of galleryData.portfolioItems()) {
    const description = document.createElement('template');
    description.innerHTML = work.descriptionHtml || '';
    catalog.set(artFavorites.keyFor(work.src), {
      title: work.title || description.content.textContent.trim() || work.displayDate,
      thumbnail: work.thumbnailSrc,
      label: 'Portfolio',
      page: 'portfolio',
      query: work.content === 'safe' ? '?art=' + encodeURIComponent(work.file) : ''
    });
  }
  for (const entry of galleryData.notebookEntries()) {
    const original = new URL('../assets/images/notebook/' + entry.image, location.href);
    catalog.set(artFavorites.keyFor(original), {
      title: 'Art by ' + entry.artist,
      thumbnail: galleryData.notebookThumbnail(entry),
      label: 'The Notebook',
      page: 'notebook',
      query: '?drawing=' + encodeURIComponent(entry.id)
    });
  }

  function open(url, work) {
    image.src = url;
    image.alt = work.title;
    caption.textContent = work.title;
    source.hidden = !work.page;
    if (work.page) {
      source.href = work.page + (local ? '.html' : '') + work.query;
      source.textContent = 'View in ' + work.label + ' »';
    }
    artFavorites.show(toggle, url);
    viewer.showModal();
  }

  viewer.querySelector('.lightbox-close').onclick = () => viewer.close();
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  viewer.addEventListener('close', artFavorites.close);

  artFavorites.gallery((saved, uid, ready, failed) => {
    grid.replaceChildren();
    login.hidden = !ready || !!uid;
    if (viewer.open && !saved.has(toggle.dataset.favorite)) viewer.close();
    if (failed) {
      status.textContent = 'Could not load your favorites. Please reload.';
      return;
    }
    if (!ready) {
      status.textContent = local ? 'Open the site over HTTPS to see your favorites.' : 'Loading favorites…';
      return;
    }
    if (!uid) {
      status.textContent = '';
      return;
    }
    const entries = [...saved].sort((a, b) => (b[1].fecha?.toMillis() || 0) - (a[1].fecha?.toMillis() || 0));
    for (const [key, favorite] of entries) {
      const url = artFavorites.sourceFor(key);
      if (!url) continue;
      const wiki = favorite.wiki;
      const work = catalog.get(key) || {
        title: wiki ? wiki[0].toUpperCase() + wiki.slice(1) + ' artwork' : 'Artwork',
        thumbnail: url.replace('/wiki/gallery/', '/wiki/thumbnails/').replace(/\.[^.]+$/, '.jpg'),
        label: 'Character Wiki',
        page: wiki ? 'wiki/characters/' + wiki : '',
        query: '#gallery'
      };
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'favorite-card';
      const thumbnail = document.createElement('img');
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.src = work.thumbnail;
      thumbnail.onerror = () => {
        thumbnail.onerror = null;
        thumbnail.src = url;
      };
      const label = document.createElement('span');
      label.textContent = work.title;
      card.append(thumbnail, label);
      card.onclick = () => open(url, work);
      grid.append(card);
    }
    status.textContent = grid.childElementCount
      ? grid.childElementCount + (grid.childElementCount === 1 ? ' favorite' : ' favorites')
      : 'Save artwork with the heart in Portfolio, The Notebook or a character wiki.';
  });
})();
